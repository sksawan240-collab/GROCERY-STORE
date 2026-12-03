import crypto from 'crypto';
import { Router, type Response } from 'express';
import { z } from 'zod';
import { isValidObjectId, logAudit, requireAuth, requireRole, type AuthRequest } from '../middleware/auth';
import { Cart, Coupon, InventoryLog, Order, Product, Review, StoreSettings, User } from '../models/index';
import { calculateOrderTotals } from '../utils/businessLogic';
import { eventBus } from '../utils/eventBus';

const router = Router();

async function getPopulatedCart(userId: string) {
  let cart = await Cart.findOne({ user: userId }).populate({
    path: 'items.product',
    populate: { path: 'category', select: 'name slug color' },
  });

  if (!cart) {
    cart = await Cart.create({ user: userId, items: [] });
  }

  // Filter out deleted products cleanly
  const validItems = cart.items.filter((item: any) => Boolean(item.product));
  if (validItems.length !== cart.items.length) {
    cart.items = validItems;
    await cart.save();
  }

  const settings = (await StoreSettings.findOne({ key: 'singleton' })) || {
    taxRate: 5,
    shippingFee: 3.99,
    freeShippingThreshold: 35,
  };

  let couponDoc = null;
  if (cart.couponCode) {
    const found = await Coupon.findOne({ code: cart.couponCode, isActive: true });
    if (found && (!found.expiresAt || found.expiresAt.getTime() > Date.now()) && found.usedCount < found.usageLimit) {
      couponDoc = found;
    }
  }

  const totals = calculateOrderTotals({
    items: validItems.map((i: any) => ({
      price: i.product.price,
      discount: i.product.discount || 0,
      quantity: i.quantity,
      carbonSavedKg: i.product.carbonSavedKg || 0.45,
    })),
    coupon: couponDoc
      ? {
          discountType: couponDoc.discountType,
          discountValue: couponDoc.discountValue,
          minOrderAmount: couponDoc.minOrderAmount,
          maxDiscount: couponDoc.maxDiscount,
        }
      : null,
    taxRatePercent: settings.taxRate,
    shippingFee: settings.shippingFee,
    freeShippingThreshold: settings.freeShippingThreshold,
  });

  return { cart, totals, coupon: couponDoc };
}

// ===== CART =====
router.get('/cart', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const data = await getPopulatedCart(String(req.user!._id));
    res.json(data);
  } catch {
    res.status(500).json({ error: 'Failed to load cart.' });
  }
});

router.post('/cart', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const schema = z.object({
      productId: z.string().min(1),
      quantity: z.coerce.number().int().min(1).max(99).default(1),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success || !isValidObjectId(parsed.data.productId)) {
      res.status(400).json({ error: 'Invalid product or quantity.' });
      return;
    }

    const product = await Product.findById(parsed.data.productId);
    if (!product || !product.isActive) {
      res.status(404).json({ error: 'Product is not available.' });
      return;
    }
    if (product.stock < parsed.data.quantity) {
      res.status(400).json({ error: `Only ${product.stock} left in stock.` });
      return;
    }

    let cart = await Cart.findOne({ user: req.user!._id });
    if (!cart) {
      cart = await Cart.create({ user: req.user!._id, items: [] });
    }

    const existingIndex = cart.items.findIndex((i: any) => String(i.product) === parsed.data.productId);
    if (existingIndex >= 0) {
      const nextQty = Math.min(product.stock, cart.items[existingIndex].quantity + parsed.data.quantity);
      cart.items[existingIndex].quantity = nextQty;
    } else {
      cart.items.push({ product: product._id, quantity: parsed.data.quantity });
    }
    await cart.save();

    const data = await getPopulatedCart(String(req.user!._id));
    res.json({ message: `${product.name} added to cart.`, ...data });
  } catch {
    res.status(500).json({ error: 'Failed to update cart.' });
  }
});

router.put('/cart/:productId', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const qty = Number(req.body?.quantity);
    if (!isValidObjectId(req.params.productId) || !Number.isInteger(qty) || qty < 0) {
      res.status(400).json({ error: 'Invalid quantity.' });
      return;
    }

    const cart = await Cart.findOne({ user: req.user!._id });
    if (!cart) {
      res.status(404).json({ error: 'Cart not found.' });
      return;
    }

    if (qty === 0) {
      cart.items = cart.items.filter((i: any) => String(i.product) !== req.params.productId);
    } else {
      const product = await Product.findById(req.params.productId);
      if (!product) {
        res.status(404).json({ error: 'Product not found.' });
        return;
      }
      if (qty > product.stock) {
        res.status(400).json({ error: `Only ${product.stock} available in stock.` });
        return;
      }
      const item = cart.items.find((i: any) => String(i.product) === req.params.productId);
      if (item) {
        item.quantity = qty;
      }
    }
    await cart.save();

    const data = await getPopulatedCart(String(req.user!._id));
    res.json(data);
  } catch {
    res.status(500).json({ error: 'Failed to update cart item.' });
  }
});

router.post('/cart/coupon', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const code = typeof req.body?.code === 'string' ? req.body.code.trim().toUpperCase() : '';
    let cart = await Cart.findOne({ user: req.user!._id });
    if (!cart) cart = await Cart.create({ user: req.user!._id, items: [] });

    if (!code) {
      cart.couponCode = undefined;
      await cart.save();
      const data = await getPopulatedCart(String(req.user!._id));
      res.json({ message: 'Coupon removed.', ...data });
      return;
    }

    const coupon = await Coupon.findOne({ code, isActive: true });
    if (!coupon) {
      res.status(404).json({ error: 'Coupon code is invalid or inactive.' });
      return;
    }
    if (coupon.expiresAt && coupon.expiresAt.getTime() < Date.now()) {
      res.status(400).json({ error: 'This coupon has expired.' });
      return;
    }
    if (coupon.usedCount >= coupon.usageLimit) {
      res.status(400).json({ error: 'This coupon has reached its usage limit.' });
      return;
    }

    cart.couponCode = coupon.code;
    await cart.save();
    const data = await getPopulatedCart(String(req.user!._id));
    if (data.totals.subtotal < coupon.minOrderAmount) {
      res.status(400).json({ error: `Minimum order of $${coupon.minOrderAmount.toFixed(2)} required for ${coupon.code}.` });
      return;
    }
    res.json({ message: `Coupon ${coupon.code} applied.`, ...data });
  } catch {
    res.status(500).json({ error: 'Failed to apply coupon.' });
  }
});

router.delete('/cart', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    await Cart.findOneAndUpdate({ user: req.user!._id }, { items: [], couponCode: undefined });
    const data = await getPopulatedCart(String(req.user!._id));
    res.json(data);
  } catch {
    res.status(500).json({ error: 'Failed to clear cart.' });
  }
});

// ===== ORDERS =====
router.post('/orders', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const schema = z.object({
      deliveryAddress: z.object({
        label: z.string().trim().default('Home'),
        street: z.string().trim().min(3, 'Street address is required'),
        city: z.string().trim().min(2, 'City is required'),
        state: z.string().trim().optional().default(''),
        postalCode: z.string().trim().min(3, 'Postal code is required'),
        phone: z.string().trim().min(7, 'Phone number is required'),
      }),
      deliverySlot: z.string().trim().min(3).default('Tomorrow 8:00 AM - 11:00 AM'),
      deliveryZone: z.string().trim().optional().default('Central Eco Zone'),
      paymentMethod: z.enum(['COD', 'STRIPE_TEST', 'RAZORPAY_TEST', 'WALLET']).default('COD'),
      couponCode: z.string().trim().optional(),
    });

    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Complete delivery details are required.' });
      return;
    }

    const cart = await Cart.findOne({ user: req.user!._id }).populate('items.product');
    if (!cart || cart.items.length === 0) {
      res.status(400).json({ error: 'Your cart is empty.' });
      return;
    }

    const orderItems = [];
    for (const item of cart.items as any[]) {
      if (!item.product || !item.product.isActive) {
        res.status(400).json({ error: 'One of the items in your cart is no longer available.' });
        return;
      }
      if (item.product.stock < item.quantity) {
        res.status(400).json({ error: `Insufficient stock for ${item.product.name} (${item.product.stock} left).` });
        return;
      }
      orderItems.push({
        product: item.product._id,
        name: item.product.name,
        price: item.product.price,
        discount: item.product.discount || 0,
        unit: item.product.unit,
        quantity: item.quantity,
        image: item.product.images?.[0] || '',
        carbonSavedKg: item.product.carbonSavedKg || 0.45,
      });
    }

    const settings = (await StoreSettings.findOne({ key: 'singleton' })) || {
      taxRate: 5,
      shippingFee: 3.99,
      freeShippingThreshold: 35,
    };

    const activeCode = (parsed.data.couponCode || cart.couponCode || '').trim().toUpperCase();
    let couponDoc = null;
    if (activeCode) {
      const found = await Coupon.findOne({ code: activeCode, isActive: true });
      if (found && (!found.expiresAt || found.expiresAt.getTime() > Date.now()) && found.usedCount < found.usageLimit) {
        couponDoc = found;
      }
    }

    const totals = calculateOrderTotals({
      items: orderItems,
      coupon: couponDoc
        ? {
            discountType: couponDoc.discountType,
            discountValue: couponDoc.discountValue,
            minOrderAmount: couponDoc.minOrderAmount,
            maxDiscount: couponDoc.maxDiscount,
          }
        : null,
      taxRatePercent: settings.taxRate,
      shippingFee: settings.shippingFee,
      freeShippingThreshold: settings.freeShippingThreshold,
    });

    const user = await User.findById(req.user!._id);
    if (!user) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }

    if (parsed.data.paymentMethod === 'WALLET') {
      if ((user.walletBalance || 0) < totals.totalAmount) {
        res.status(400).json({ error: 'Insufficient GreenCart wallet balance.' });
        return;
      }
      user.walletBalance = Number((user.walletBalance - totals.totalAmount).toFixed(2));
    }

    const orderNumber = `GC-${Date.now().toString().slice(-6)}-${crypto.randomInt(10, 99)}`;
    const paymentStatus = parsed.data.paymentMethod === 'COD' ? 'Pending' : 'Paid';

    const order = await Order.create({
      orderNumber,
      user: req.user!._id,
      items: orderItems,
      subtotal: totals.subtotal,
      discountAmount: totals.discountAmount,
      couponCode: couponDoc ? couponDoc.code : undefined,
      taxAmount: totals.taxAmount,
      shippingFee: totals.shippingFee,
      totalAmount: totals.totalAmount,
      carbonSavedKg: totals.carbonSavedKg,
      greenPointsEarned: totals.greenPointsEarned,
      deliveryAddress: parsed.data.deliveryAddress,
      deliverySlot: parsed.data.deliverySlot,
      deliveryZone: parsed.data.deliveryZone,
      paymentMethod: parsed.data.paymentMethod,
      paymentStatus,
      status: 'Placed',
      statusHistory: [
        {
          status: 'Placed',
          note: `Order placed via ${parsed.data.paymentMethod}.`,
          timestamp: new Date(),
          updatedBy: req.user!._id,
        },
      ],
    });

    // Deduct stock & record inventory logs
    for (const item of orderItems) {
      await Product.findByIdAndUpdate(item.product, {
        $inc: { stock: -item.quantity, soldCount: item.quantity },
      });
      await InventoryLog.create({
        product: item.product,
        type: 'order_deduct',
        quantity: item.quantity,
        reason: `Order ${orderNumber}`,
        status: 'completed',
        performedBy: req.user!._id,
        performedByName: req.user!.name,
      });
    }

    if (couponDoc) {
      await Coupon.findByIdAndUpdate(couponDoc._id, { $inc: { usedCount: 1 } });
    }

    user.greenPoints = (user.greenPoints || 0) + totals.greenPointsEarned;
    user.carbonSavedKg = Number(((user.carbonSavedKg || 0) + totals.carbonSavedKg).toFixed(2));
    user.notifications.push({
      title: `Order ${orderNumber} Confirmed`,
      message: `Your plastic-free order totaling $${totals.totalAmount.toFixed(2)} is confirmed. You saved ${totals.carbonSavedKg} kg CO2.`,
      read: false,
      createdAt: new Date(),
    });
    await user.save();

    cart.items = [];
    cart.couponCode = undefined;
    await cart.save();

    eventBus.broadcast('order_changed', { orderId: String(order._id), orderNumber });
    eventBus.broadcast('product_updated', { reason: 'stock_deducted' });

    res.status(201).json({
      message: `Order ${orderNumber} placed successfully!`,
      order,
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to place order.' });
  }
});

// My orders (Customer)
router.get('/orders/my', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const orders = await Order.find({ user: req.user!._id }).sort({ createdAt: -1 }).lean();
    res.json({ orders });
  } catch {
    res.status(500).json({ error: 'Failed to load your orders.' });
  }
});

// All orders (Store Manager + Admin)
router.get('/orders', requireAuth, requireRole('store_manager'), async (req: AuthRequest, res: Response) => {
  try {
    const query: Record<string, any> = {};
    if (typeof req.query.status === 'string' && req.query.status && req.query.status !== 'all') {
      query.status = req.query.status;
    }
    const orders = await Order.find(query)
      .populate('user', 'name email phone')
      .sort({ createdAt: -1 })
      .lean();
    res.json({ orders });
  } catch {
    res.status(500).json({ error: 'Failed to load orders.' });
  }
});

// Update order status / staff assignment / refund (Store Manager + Admin)
router.put('/orders/:id/status', requireAuth, requireRole('store_manager'), async (req: AuthRequest, res: Response) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      res.status(400).json({ error: 'Invalid order ID.' });
      return;
    }
    const schema = z.object({
      status: z.enum(['Placed', 'Packed', 'Out for Delivery', 'Delivered', 'Cancelled']).optional(),
      assignedStaff: z.string().trim().max(80).optional(),
      deliveryZone: z.string().trim().max(80).optional(),
      paymentStatus: z.enum(['Pending', 'Paid', 'Refunded']).optional(),
      note: z.string().trim().max(300).optional(),
      refundReason: z.string().trim().max(300).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid order status update.' });
      return;
    }

    const order = await Order.findById(req.params.id);
    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }

    if (parsed.data.status && parsed.data.status !== order.status) {
      const wasCancelled = order.status === 'Cancelled';
      order.status = parsed.data.status;
      order.statusHistory.push({
        status: parsed.data.status,
        note: parsed.data.note || `Updated to ${parsed.data.status} by ${req.user!.name}`,
        timestamp: new Date(),
        updatedBy: req.user!._id,
      });

      if (parsed.data.status === 'Delivered' && order.paymentStatus === 'Pending') {
        order.paymentStatus = 'Paid';
      }

      if (parsed.data.status === 'Cancelled' && !wasCancelled) {
        for (const item of order.items) {
          await Product.findByIdAndUpdate(item.product, { $inc: { stock: item.quantity } });
        }
      }

      await User.findByIdAndUpdate(order.user, {
        $push: {
          notifications: {
            title: `Order ${order.orderNumber}: ${parsed.data.status}`,
            message: parsed.data.note || `Your order status is now ${parsed.data.status}.`,
            read: false,
            createdAt: new Date(),
          },
        },
      });
    }

    if (parsed.data.assignedStaff !== undefined) order.assignedStaff = parsed.data.assignedStaff;
    if (parsed.data.deliveryZone !== undefined) order.deliveryZone = parsed.data.deliveryZone;
    if (parsed.data.paymentStatus) order.paymentStatus = parsed.data.paymentStatus;
    if (parsed.data.refundReason) order.refundReason = parsed.data.refundReason;

    await order.save();
    await logAudit(
      req.user!,
      'UPDATE_ORDER',
      'Order',
      `Order ${order.orderNumber} set to ${order.status}`,
      String(order._id)
    );
    eventBus.broadcast('order_changed', { orderId: String(order._id), status: order.status });
    res.json({ message: 'Order updated.', order });
  } catch {
    res.status(500).json({ error: 'Failed to update order.' });
  }
});

// Customer cancel own Placed order
router.post('/orders/:id/cancel', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      res.status(400).json({ error: 'Invalid order ID.' });
      return;
    }
    const order = await Order.findById(req.params.id);
    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    if (String(order.user) !== String(req.user!._id) && req.user!.role === 'customer') {
      res.status(403).json({ error: 'You can only cancel your own orders.' });
      return;
    }
    if (order.status !== 'Placed') {
      res.status(400).json({ error: 'Only newly placed orders can be cancelled.' });
      return;
    }

    order.status = 'Cancelled';
    order.statusHistory.push({
      status: 'Cancelled',
      note: 'Cancelled by customer',
      timestamp: new Date(),
      updatedBy: req.user!._id,
    });
    if (order.paymentStatus === 'Paid') {
      order.paymentStatus = 'Refunded';
      await User.findByIdAndUpdate(order.user, { $inc: { walletBalance: order.totalAmount } });
    }
    await order.save();

    for (const item of order.items) {
      await Product.findByIdAndUpdate(item.product, { $inc: { stock: item.quantity } });
    }

    eventBus.broadcast('order_changed', { orderId: String(order._id), status: 'Cancelled' });
    res.json({ message: 'Order cancelled and stock restored.', order });
  } catch {
    res.status(500).json({ error: 'Failed to cancel order.' });
  }
});

// Customer reorder
router.post('/orders/:id/reorder', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      res.status(400).json({ error: 'Invalid order ID.' });
      return;
    }
    const order = await Order.findById(req.params.id);
    if (!order || String(order.user) !== String(req.user!._id)) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }

    let cart = await Cart.findOne({ user: req.user!._id });
    if (!cart) cart = await Cart.create({ user: req.user!._id, items: [] });

    let added = 0;
    for (const item of order.items) {
      const prod = await Product.findById(item.product);
      if (prod && prod.isActive && prod.stock > 0) {
        const qty = Math.min(prod.stock, item.quantity);
        const existing = cart.items.find((i: any) => String(i.product) === String(prod._id));
        if (existing) {
          existing.quantity = Math.min(prod.stock, existing.quantity + qty);
        } else {
          cart.items.push({ product: prod._id, quantity: qty });
        }
        added++;
      }
    }
    await cart.save();
    const data = await getPopulatedCart(String(req.user!._id));
    res.json({ message: `Added ${added} available item(s) to cart.`, ...data });
  } catch {
    res.status(500).json({ error: 'Failed to reorder items.' });
  }
});

// ===== WISHLIST =====
router.get('/wishlist', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const user = await User.findById(req.user!._id).populate({
      path: 'wishlist',
      populate: { path: 'category', select: 'name slug color' },
    });
    res.json({ wishlist: user?.wishlist || [] });
  } catch {
    res.status(500).json({ error: 'Failed to load wishlist.' });
  }
});

router.post('/wishlist/:productId', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    if (!isValidObjectId(req.params.productId)) {
      res.status(400).json({ error: 'Invalid product ID.' });
      return;
    }
    const user = await User.findById(req.user!._id);
    if (!user) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    const exists = user.wishlist.some((id: any) => String(id) === req.params.productId);
    if (exists) {
      user.wishlist = user.wishlist.filter((id: any) => String(id) !== req.params.productId);
    } else {
      user.wishlist.push(req.params.productId as any);
    }
    await user.save();
    res.json({
      wishlisted: !exists,
      wishlistIds: user.wishlist.map((id: any) => String(id)),
    });
  } catch {
    res.status(500).json({ error: 'Failed to update wishlist.' });
  }
});

// ===== REVIEWS =====
router.get('/reviews', async (req, res: Response) => {
  try {
    const query: Record<string, any> = {};
    if (typeof req.query.productId === 'string' && isValidObjectId(req.query.productId)) {
      query.product = req.query.productId;
    }
    if (req.query.all !== 'true') {
      query.isApproved = true;
    }
    const reviews = await Review.find(query)
      .populate('product', 'name images')
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();
    res.json({ reviews });
  } catch {
    res.status(500).json({ error: 'Failed to load reviews.' });
  }
});

router.post('/reviews', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const schema = z.object({
      productId: z.string().min(1),
      rating: z.coerce.number().int().min(1).max(5),
      comment: z.string().trim().min(3, 'Please write a short review').max(1000),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success || !isValidObjectId(parsed.data.productId)) {
      res.status(400).json({ error: parsed.success ? 'Invalid product.' : parsed.error.issues[0]?.message });
      return;
    }

    const product = await Product.findById(parsed.data.productId);
    if (!product) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }

    const review = await Review.create({
      product: product._id,
      user: req.user!._id,
      userName: req.user!.name,
      rating: parsed.data.rating,
      comment: parsed.data.comment,
      isApproved: true,
    });

    const stats = await Review.aggregate([
      { $match: { product: product._id, isApproved: true } },
      { $group: { _id: '$product', avg: { $avg: '$rating' }, count: { $sum: 1 } } },
    ]);
    product.ratingAvg = Number((stats[0]?.avg || parsed.data.rating).toFixed(1));
    product.ratingCount = stats[0]?.count || 1;
    await product.save();

    eventBus.broadcast('product_updated', { productId: String(product._id) });
    res.status(201).json({ message: 'Thank you for your review!', review });
  } catch {
    res.status(500).json({ error: 'Failed to submit review.' });
  }
});

router.put('/reviews/:id/reply', requireAuth, requireRole('store_manager'), async (req: AuthRequest, res: Response) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      res.status(400).json({ error: 'Invalid review ID.' });
      return;
    }
    const text = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
    if (!text) {
      res.status(400).json({ error: 'Reply text is required.' });
      return;
    }
    const review = await Review.findByIdAndUpdate(
      req.params.id,
      { reply: { text, repliedBy: req.user!.name, repliedAt: new Date() } },
      { new: true }
    );
    if (!review) {
      res.status(404).json({ error: 'Review not found.' });
      return;
    }
    res.json({ message: 'Reply posted.', review });
  } catch {
    res.status(500).json({ error: 'Failed to reply to review.' });
  }
});

router.delete('/reviews/:id', requireAuth, requireRole('admin'), async (req: AuthRequest, res: Response) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      res.status(400).json({ error: 'Invalid review ID.' });
      return;
    }
    const review = await Review.findByIdAndDelete(req.params.id);
    if (!review) {
      res.status(404).json({ error: 'Review not found.' });
      return;
    }
    res.json({ message: 'Review removed.' });
  } catch {
    res.status(500).json({ error: 'Failed to remove review.' });
  }
});

// ===== COUPONS =====
router.get('/coupons/active', async (_req, res: Response) => {
  try {
    const now = new Date();
    const coupons = await Coupon.find({
      isActive: true,
      $or: [{ expiresAt: { $exists: false } }, { expiresAt: null }, { expiresAt: { $gt: now } }],
    })
      .sort({ createdAt: -1 })
      .lean();
    res.json({ coupons });
  } catch {
    res.status(500).json({ error: 'Failed to load active offers.' });
  }
});

router.get('/coupons', requireAuth, requireRole('store_manager'), async (_req, res: Response) => {
  try {
    const coupons = await Coupon.find().sort({ createdAt: -1 }).lean();
    res.json({ coupons });
  } catch {
    res.status(500).json({ error: 'Failed to load coupons.' });
  }
});

router.post('/coupons', requireAuth, requireRole('admin'), async (req: AuthRequest, res: Response) => {
  try {
    const schema = z.object({
      code: z.string().trim().min(3).max(24).toUpperCase(),
      description: z.string().trim().max(200).optional().default(''),
      discountType: z.enum(['percentage', 'fixed']).default('percentage'),
      discountValue: z.coerce.number().min(1),
      minOrderAmount: z.coerce.number().min(0).optional().default(0),
      maxDiscount: z.coerce.number().min(0).optional(),
      expiresAt: z.string().optional().nullable(),
      usageLimit: z.coerce.number().int().min(1).optional().default(500),
      isActive: z.boolean().optional().default(true),
      isFlashSale: z.boolean().optional().default(false),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid coupon data.' });
      return;
    }
    const existing = await Coupon.findOne({ code: parsed.data.code });
    if (existing) {
      res.status(409).json({ error: 'Coupon code already exists.' });
      return;
    }
    const coupon = await Coupon.create({
      ...parsed.data,
      expiresAt: parsed.data.expiresAt ? new Date(parsed.data.expiresAt) : undefined,
    });
    await logAudit(req.user!, 'CREATE', 'Coupon', `Created coupon ${coupon.code}`, String(coupon._id));
    res.status(201).json({ message: 'Coupon created.', coupon });
  } catch {
    res.status(500).json({ error: 'Failed to create coupon.' });
  }
});

router.put('/coupons/:id', requireAuth, requireRole('admin'), async (req: AuthRequest, res: Response) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      res.status(400).json({ error: 'Invalid coupon ID.' });
      return;
    }
    const coupon = await Coupon.findByIdAndUpdate(req.params.id, req.body, { new: true });
    if (!coupon) {
      res.status(404).json({ error: 'Coupon not found.' });
      return;
    }
    res.json({ message: 'Coupon updated.', coupon });
  } catch {
    res.status(500).json({ error: 'Failed to update coupon.' });
  }
});

router.delete('/coupons/:id', requireAuth, requireRole('admin'), async (req: AuthRequest, res: Response) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      res.status(400).json({ error: 'Invalid coupon ID.' });
      return;
    }
    await Coupon.findByIdAndDelete(req.params.id);
    res.json({ message: 'Coupon deleted.' });
  } catch {
    res.status(500).json({ error: 'Failed to delete coupon.' });
  }
});

export default router;
