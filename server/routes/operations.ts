import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { Router, type Response } from 'express';
import { z } from 'zod';
import { isValidObjectId, logAudit, requireAuth, requireRole, type AuthRequest } from '../middleware/auth';
import {
  AuditLog,
  Category,
  InventoryLog,
  Newsletter,
  Order,
  Product,
  StoreSettings,
  Ticket,
  User,
} from '../models/index';
import { eventBus } from '../utils/eventBus';

const router = Router();

// ===== USERS (ADMIN ONLY) =====
router.get('/users', requireAuth, requireRole('admin'), async (req: AuthRequest, res: Response) => {
  try {
    const query: Record<string, any> = {};
    if (typeof req.query.role === 'string' && ['admin', 'store_manager', 'customer'].includes(req.query.role)) {
      query.role = req.query.role;
    }
    const users = await User.find(query).sort({ createdAt: -1 }).lean();
    res.json({ users });
  } catch {
    res.status(500).json({ error: 'Failed to load users.' });
  }
});

router.put('/users/:id/block', requireAuth, requireRole('admin'), async (req: AuthRequest, res: Response) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      res.status(400).json({ error: 'Invalid user ID.' });
      return;
    }
    if (String(req.user!._id) === req.params.id) {
      res.status(400).json({ error: 'You cannot block your own admin account.' });
      return;
    }
    const target = await User.findById(req.params.id);
    if (!target) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    target.isBlocked = Boolean(req.body?.isBlocked);
    await target.save();
    await logAudit(
      req.user!,
      target.isBlocked ? 'BLOCK_USER' : 'UNBLOCK_USER',
      'User',
      `${target.isBlocked ? 'Blocked' : 'Unblocked'} user ${target.email}`,
      String(target._id)
    );
    res.json({ message: target.isBlocked ? 'User blocked.' : 'User unblocked.', user: target });
  } catch {
    res.status(500).json({ error: 'Failed to update user status.' });
  }
});

router.delete('/users/:id', requireAuth, requireRole('admin'), async (req: AuthRequest, res: Response) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      res.status(400).json({ error: 'Invalid user ID.' });
      return;
    }
    if (String(req.user!._id) === req.params.id) {
      res.status(400).json({ error: 'You cannot delete your own admin account.' });
      return;
    }
    const deleted = await User.findByIdAndDelete(req.params.id);
    if (!deleted) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    await logAudit(req.user!, 'DELETE_USER', 'User', `Deleted user ${deleted.email}`, String(deleted._id));
    res.json({ message: 'User deleted.' });
  } catch {
    res.status(500).json({ error: 'Failed to delete user.' });
  }
});

// ===== STORE MANAGERS (ADMIN ONLY) =====
router.get('/managers', requireAuth, requireRole('admin'), async (_req, res: Response) => {
  try {
    const managers = await User.find({ role: 'store_manager' }).sort({ createdAt: -1 }).lean();
    res.json({ managers });
  } catch {
    res.status(500).json({ error: 'Failed to load store managers.' });
  }
});

router.post('/managers', requireAuth, requireRole('admin'), async (req: AuthRequest, res: Response) => {
  try {
    const schema = z.object({
      name: z.string().trim().min(2).max(100),
      email: z.string().trim().email().toLowerCase(),
      phone: z.string().trim().max(25).optional().default(''),
      password: z.string().min(6, 'Password must be at least 6 characters').max(128),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid manager details.' });
      return;
    }

    const exists = await User.findOne({ email: parsed.data.email });
    if (exists) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }

    const passwordHash = await bcrypt.hash(parsed.data.password, 10);
    const manager = await User.create({
      name: parsed.data.name,
      email: parsed.data.email,
      phone: parsed.data.phone,
      passwordHash,
      role: 'store_manager',
      isActive: true,
      isBlocked: false,
      referralCode: `GC-MGR-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
    });

    await logAudit(req.user!, 'CREATE_MANAGER', 'User', `Created Store Manager ${manager.email}`, String(manager._id));
    res.status(201).json({
      message: 'Store manager account created.',
      manager: {
        _id: manager._id,
        name: manager.name,
        email: manager.email,
        phone: manager.phone,
        role: manager.role,
        isActive: manager.isActive,
        createdAt: manager.createdAt,
      },
    });
  } catch {
    res.status(500).json({ error: 'Failed to create store manager.' });
  }
});

router.put('/managers/:id', requireAuth, requireRole('admin'), async (req: AuthRequest, res: Response) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      res.status(400).json({ error: 'Invalid manager ID.' });
      return;
    }
    const schema = z.object({
      name: z.string().trim().min(2).max(100).optional(),
      phone: z.string().trim().max(25).optional(),
      isActive: z.boolean().optional(),
      password: z.string().min(6).max(128).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid manager update.' });
      return;
    }

    const manager = await User.findOne({ _id: req.params.id, role: 'store_manager' });
    if (!manager) {
      res.status(404).json({ error: 'Store manager not found.' });
      return;
    }
    if (parsed.data.name) manager.name = parsed.data.name;
    if (parsed.data.phone !== undefined) manager.phone = parsed.data.phone;
    if (parsed.data.isActive !== undefined) manager.isActive = parsed.data.isActive;
    if (parsed.data.password) manager.passwordHash = await bcrypt.hash(parsed.data.password, 10);
    await manager.save();

    await logAudit(req.user!, 'UPDATE_MANAGER', 'User', `Updated Store Manager ${manager.email}`, String(manager._id));
    res.json({ message: 'Store manager updated.', manager });
  } catch {
    res.status(500).json({ error: 'Failed to update store manager.' });
  }
});

// ===== INVENTORY =====
router.get('/inventory', requireAuth, requireRole('store_manager'), async (_req, res: Response) => {
  try {
    const soonDate = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000);
    const [logs, lowStockProducts, expiringProducts] = await Promise.all([
      InventoryLog.find().populate('product', 'name unit stock').sort({ createdAt: -1 }).limit(100).lean(),
      Product.find({ $expr: { $lte: ['$stock', '$lowStockThreshold'] } })
        .populate('category', 'name')
        .sort({ stock: 1 })
        .lean(),
      Product.find({ expiryDate: { $lte: soonDate, $ne: null } })
        .populate('category', 'name')
        .sort({ expiryDate: 1 })
        .lean(),
    ]);
    res.json({ logs, lowStockProducts, expiringProducts });
  } catch {
    res.status(500).json({ error: 'Failed to load inventory data.' });
  }
});

router.post('/inventory', requireAuth, requireRole('store_manager'), async (req: AuthRequest, res: Response) => {
  try {
    const schema = z.object({
      productId: z.string().min(1),
      type: z.enum(['stock_in', 'stock_out', 'wastage', 'restock_request']),
      quantity: z.coerce.number().int().min(1).max(10000),
      reason: z.string().trim().max(300).optional().default(''),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success || !isValidObjectId(parsed.data.productId)) {
      res.status(400).json({ error: 'Provide a valid product, movement type, and positive quantity.' });
      return;
    }

    const product = await Product.findById(parsed.data.productId);
    if (!product) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }

    const { type, quantity, reason } = parsed.data;
    if (type === 'stock_in') {
      product.stock += quantity;
      await product.save();
    } else if (type === 'stock_out' || type === 'wastage') {
      product.stock = Math.max(0, product.stock - quantity);
      await product.save();
    }

    const log = await InventoryLog.create({
      product: product._id,
      type,
      quantity,
      reason: reason || type.replace('_', ' '),
      status: type === 'restock_request' ? 'pending' : 'completed',
      performedBy: req.user!._id,
      performedByName: req.user!.name,
    });

    await logAudit(
      req.user!,
      `INVENTORY_${type.toUpperCase()}`,
      'Inventory',
      `${type} (${quantity} ${product.unit}) for ${product.name}`,
      String(product._id)
    );
    eventBus.broadcast('inventory_changed', { productId: String(product._id) });
    eventBus.broadcast('product_updated', { productId: String(product._id) });

    res.status(201).json({ message: 'Inventory record saved.', log, newStock: product.stock });
  } catch {
    res.status(500).json({ error: 'Failed to record inventory entry.' });
  }
});

router.put('/inventory/:id/approve', requireAuth, requireRole('admin'), async (req: AuthRequest, res: Response) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      res.status(400).json({ error: 'Invalid log ID.' });
      return;
    }
    const log = await InventoryLog.findById(req.params.id);
    if (!log || log.type !== 'restock_request' || log.status !== 'pending') {
      res.status(400).json({ error: 'Restock request is not pending.' });
      return;
    }
    log.status = 'approved';
    await log.save();
    await Product.findByIdAndUpdate(log.product, { $inc: { stock: log.quantity } });
    await logAudit(req.user!, 'APPROVE_RESTOCK', 'Inventory', `Approved restock of ${log.quantity} units`, String(log.product));
    eventBus.broadcast('inventory_changed', { productId: String(log.product) });
    eventBus.broadcast('product_updated', { productId: String(log.product) });
    res.json({ message: 'Restock request approved and stock updated.', log });
  } catch {
    res.status(500).json({ error: 'Failed to approve restock request.' });
  }
});

// ===== ANALYTICS =====
// Public live eco-impact counters aggregated directly from MongoDB
router.get('/analytics/public', async (_req, res: Response) => {
  try {
    const [orderStats, activeProducts, totalCustomers, categoriesCount] = await Promise.all([
      Order.aggregate([
        { $match: { status: { $ne: 'Cancelled' } } },
        {
          $group: {
            _id: null,
            totalOrders: { $sum: 1 },
            totalCarbonSavedKg: { $sum: '$carbonSavedKg' },
            totalItems: { $sum: { $size: '$items' } },
          },
        },
      ]),
      Product.countDocuments({ isActive: true }),
      User.countDocuments({ role: 'customer' }),
      Category.countDocuments({ isActive: true }),
    ]);

    const totalOrders = orderStats[0]?.totalOrders || 0;
    const totalCarbonSavedKg = Number((orderStats[0]?.totalCarbonSavedKg || 0).toFixed(1));
    const totalItems = orderStats[0]?.totalItems || 0;
    const treesPlanted = Math.floor(totalOrders / 10);
    const plasticSavedKg = Number((totalItems * 0.18).toFixed(1));

    res.json({
      totalOrders,
      treesPlanted,
      plasticSavedKg,
      co2ReducedKg: totalCarbonSavedKg,
      activeProducts,
      totalCustomers,
      categoriesCount,
    });
  } catch {
    res.status(500).json({ error: 'Failed to load public impact metrics.' });
  }
});

// Dashboard analytics (Admin + Store Manager)
router.get('/analytics/dashboard', requireAuth, requireRole('store_manager'), async (req: AuthRequest, res: Response) => {
  try {
    const days = Math.min(365, Math.max(7, Number(req.query.days) || 30));
    const startDate = req.query.startDate
      ? new Date(String(req.query.startDate))
      : new Date(Date.now() - days * 24 * 60 * 60 * 1000);
    const endDate = req.query.endDate ? new Date(String(req.query.endDate) + 'T23:59:59.999Z') : new Date();
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);

    const [
      orders,
      recentCustomers,
      totalCustomers,
      totalManagers,
      totalProducts,
      lowStockProducts,
      topProducts,
      categoryBreakdown,
      recentOrders,
      recentAudit,
      newsletterCount,
      openTickets,
    ] = await Promise.all([
      Order.find({ createdAt: { $gte: startDate, $lte: endDate } }).sort({ createdAt: 1 }).lean(),
      User.find({ role: 'customer', createdAt: { $gte: startDate, $lte: endDate } })
        .select('createdAt')
        .sort({ createdAt: 1 })
        .lean(),
      User.countDocuments({ role: 'customer' }),
      User.countDocuments({ role: 'store_manager' }),
      Product.countDocuments(),
      Product.find({ $expr: { $lte: ['$stock', '$lowStockThreshold'] } })
        .populate('category', 'name')
        .sort({ stock: 1 })
        .limit(10)
        .lean(),
      Product.find().sort({ soldCount: -1, ratingAvg: -1 }).limit(6).populate('category', 'name').lean(),
      Product.aggregate([
        { $lookup: { from: 'categories', localField: 'category', foreignField: '_id', as: 'cat' } },
        { $unwind: { path: '$cat', preserveNullAndEmptyArrays: true } },
        {
          $group: {
            _id: '$cat.name',
            color: { $first: '$cat.color' },
            products: { $sum: 1 },
            totalStock: { $sum: '$stock' },
            sold: { $sum: '$soldCount' },
          },
        },
        { $sort: { products: -1 } },
      ]),
      Order.find().populate('user', 'name email').sort({ createdAt: -1 }).limit(8).lean(),
      AuditLog.find().sort({ createdAt: -1 }).limit(12).lean(),
      Newsletter.countDocuments(),
      Ticket.countDocuments({ status: { $ne: 'Resolved' } }),
    ]);

    const activeOrders = orders.filter((o: any) => o.status !== 'Cancelled');
    const totalRevenue = Number(activeOrders.reduce((sum: number, o: any) => sum + (o.totalAmount || 0), 0).toFixed(2));
    const totalCarbonSavedKg = Number(
      activeOrders.reduce((sum: number, o: any) => sum + (o.carbonSavedKg || 0), 0).toFixed(2)
    );
    const totalItemsDelivered = activeOrders.reduce((sum: number, o: any) => sum + (o.items?.length || 0), 0);
    const plasticSavedKg = Number((totalItemsDelivered * 0.18).toFixed(2));
    const todaysOrders = orders.filter((o: any) => new Date(o.createdAt) >= todayStart).length;
    const pendingOrders = orders.filter((o: any) => o.status === 'Placed' || o.status === 'Packed').length;

    // Daily sales & eco chart series
    const dailyMap = new Map<string, { date: string; revenue: number; orders: number; carbonSavedKg: number }>();
    for (const o of activeOrders as any[]) {
      const key = new Date(o.createdAt).toISOString().slice(0, 10);
      const curr = dailyMap.get(key) || { date: key, revenue: 0, orders: 0, carbonSavedKg: 0 };
      curr.revenue = Number((curr.revenue + (o.totalAmount || 0)).toFixed(2));
      curr.orders += 1;
      curr.carbonSavedKg = Number((curr.carbonSavedKg + (o.carbonSavedKg || 0)).toFixed(2));
      dailyMap.set(key, curr);
    }

    // Customer growth series
    const growthMap = new Map<string, { date: string; newCustomers: number }>();
    for (const c of recentCustomers as any[]) {
      const key = new Date(c.createdAt).toISOString().slice(0, 10);
      const curr = growthMap.get(key) || { date: key, newCustomers: 0 };
      curr.newCustomers += 1;
      growthMap.set(key, curr);
    }

    res.json({
      kpis: {
        totalRevenue,
        totalOrders: orders.length,
        todaysOrders,
        pendingOrders,
        totalCustomers,
        totalManagers,
        totalProducts,
        lowStockCount: lowStockProducts.length,
        totalCarbonSavedKg,
        plasticSavedKg,
        treesPlanted: Math.floor(activeOrders.length / 10),
        newsletterCount,
        openTickets,
      },
      salesSeries: Array.from(dailyMap.values()),
      customerGrowth: Array.from(growthMap.values()),
      categoryBreakdown: categoryBreakdown.map((c: any) => ({
        name: c._id || 'Uncategorized',
        color: c.color || '#16A34A',
        products: c.products,
        totalStock: c.totalStock,
        sold: c.sold,
      })),
      topProducts,
      lowStockProducts,
      recentOrders,
      recentAudit,
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to load dashboard analytics.' });
  }
});

// ===== NEWSLETTER =====
router.post('/newsletter', async (req, res: Response) => {
  try {
    const schema = z.object({ email: z.string().trim().email('Please enter a valid email address').toLowerCase() });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid email.' });
      return;
    }

    const exists = await Newsletter.findOne({ email: parsed.data.email });
    if (exists) {
      res.json({ message: 'You are already subscribed to GreenCart eco updates.' });
      return;
    }

    await Newsletter.create({ email: parsed.data.email });
    res.status(201).json({ message: 'Subscribed! Thank you for joining GreenCart updates.' });
  } catch {
    res.status(500).json({ error: 'Unable to subscribe right now.' });
  }
});

router.get('/newsletter', requireAuth, requireRole('admin'), async (_req, res: Response) => {
  try {
    const subscribers = await Newsletter.find().sort({ subscribedAt: -1 }).lean();
    res.json({ subscribers });
  } catch {
    res.status(500).json({ error: 'Failed to load newsletter subscribers.' });
  }
});

// ===== SUPPORT TICKETS =====
router.post('/tickets', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const schema = z.object({
      subject: z.string().trim().min(3, 'Subject is required').max(140),
      category: z.string().trim().default('Order Issue'),
      message: z.string().trim().min(5, 'Describe your question or issue').max(2000),
      priority: z.enum(['Low', 'Medium', 'High']).optional().default('Medium'),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid support ticket.' });
      return;
    }

    const ticket = await Ticket.create({
      ticketNumber: `TK-${crypto.randomInt(10000, 99999)}`,
      user: req.user!._id,
      userName: req.user!.name,
      userEmail: req.user!.email,
      ...parsed.data,
    });
    res.status(201).json({ message: 'Support ticket submitted.', ticket });
  } catch {
    res.status(500).json({ error: 'Failed to submit ticket.' });
  }
});

router.get('/tickets/my', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const tickets = await Ticket.find({ user: req.user!._id }).sort({ createdAt: -1 }).lean();
    res.json({ tickets });
  } catch {
    res.status(500).json({ error: 'Failed to load tickets.' });
  }
});

router.get('/tickets', requireAuth, requireRole('store_manager'), async (_req, res: Response) => {
  try {
    const tickets = await Ticket.find().sort({ createdAt: -1 }).lean();
    res.json({ tickets });
  } catch {
    res.status(500).json({ error: 'Failed to load support tickets.' });
  }
});

router.post('/tickets/:id/reply', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      res.status(400).json({ error: 'Invalid ticket ID.' });
      return;
    }
    const message = typeof req.body?.message === 'string' ? req.body.message.trim() : '';
    if (!message) {
      res.status(400).json({ error: 'Reply message is required.' });
      return;
    }
    const ticket = await Ticket.findById(req.params.id);
    if (!ticket) {
      res.status(404).json({ error: 'Ticket not found.' });
      return;
    }
    if (req.user!.role === 'customer' && String(ticket.user) !== String(req.user!._id)) {
      res.status(403).json({ error: 'Access denied.' });
      return;
    }

    ticket.replies.push({
      senderName: req.user!.name,
      senderRole: req.user!.role,
      message,
      createdAt: new Date(),
    });
    if (req.user!.role !== 'customer' && ticket.status === 'Open') {
      ticket.status = 'In Progress';
    }
    await ticket.save();
    res.json({ message: 'Reply added.', ticket });
  } catch {
    res.status(500).json({ error: 'Failed to reply to ticket.' });
  }
});

router.put('/tickets/:id/status', requireAuth, requireRole('store_manager'), async (req: AuthRequest, res: Response) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      res.status(400).json({ error: 'Invalid ticket ID.' });
      return;
    }
    const status = req.body?.status;
    if (!['Open', 'In Progress', 'Resolved'].includes(status)) {
      res.status(400).json({ error: 'Invalid status.' });
      return;
    }
    const ticket = await Ticket.findByIdAndUpdate(req.params.id, { status }, { new: true });
    if (!ticket) {
      res.status(404).json({ error: 'Ticket not found.' });
      return;
    }
    res.json({ message: 'Ticket status updated.', ticket });
  } catch {
    res.status(500).json({ error: 'Failed to update ticket status.' });
  }
});

// ===== SETTINGS & AUDIT LOGS =====
router.get('/settings', async (_req, res: Response) => {
  try {
    let settings = await StoreSettings.findOne({ key: 'singleton' }).lean();
    if (!settings) {
      settings = (await StoreSettings.create({ key: 'singleton' })).toObject();
    }
    res.json({ settings });
  } catch {
    res.status(500).json({ error: 'Failed to load store settings.' });
  }
});

router.put('/settings', requireAuth, requireRole('admin'), async (req: AuthRequest, res: Response) => {
  try {
    const allowedFields = [
      'storeName',
      'tagline',
      'contactEmail',
      'contactPhone',
      'address',
      'taxRate',
      'shippingFee',
      'freeShippingThreshold',
      'deliverySlots',
      'deliveryZones',
      'heroBannerHeadline',
      'heroBannerSubtext',
      'dealHeadline',
      'paymentMethods',
    ];
    const patch: Record<string, unknown> = {};
    for (const key of allowedFields) {
      if (req.body?.[key] !== undefined) {
        patch[key] = req.body[key];
      }
    }
    const settings = await StoreSettings.findOneAndUpdate({ key: 'singleton' }, patch, {
      new: true,
      upsert: true,
    });
    await logAudit(req.user!, 'UPDATE_SETTINGS', 'StoreSettings', 'Updated store profile and delivery settings');
    eventBus.broadcast('settings_changed', {});
    res.json({ message: 'Store settings saved.', settings });
  } catch {
    res.status(500).json({ error: 'Failed to save settings.' });
  }
});

router.get('/audit-logs', requireAuth, requireRole('admin'), async (_req, res: Response) => {
  try {
    const logs = await AuditLog.find().sort({ createdAt: -1 }).limit(150).lean();
    res.json({ logs });
  } catch {
    res.status(500).json({ error: 'Failed to load audit logs.' });
  }
});

export default router;
