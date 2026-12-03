import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { Router, type Response } from 'express';
import multer from 'multer';
import { z } from 'zod';
import {
  isValidObjectId,
  logAudit,
  optionalAuth,
  requireAuth,
  requireRole,
  type AuthRequest,
} from '../middleware/auth';
import { Category, Product, Review } from '../models/index';
import {
  filterManagerProductUpdate,
  isSafeMediaUrl,
  parseProductsCsv,
} from '../utils/businessLogic';
import { eventBus } from '../utils/eventBus';

const router = Router();

const UPLOADS_DIR = path.resolve(process.cwd(), 'uploads');
if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

const ALLOWED_MIME_EXT: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, UPLOADS_DIR),
    filename: (_req, file, cb) => {
      const ext = ALLOWED_MIME_EXT[file.mimetype] || '.jpg';
      cb(null, `prod_${crypto.randomUUID()}${ext}`);
    },
  }),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_MIME_EXT[file.mimetype]) {
      cb(null, true);
    } else {
      cb(new Error('Only JPEG, PNG, and WebP images are allowed.'));
    }
  },
});

const createProductSchema = z.object({
  name: z.string().trim().min(2, 'Product name is required').max(120),
  description: z.string().trim().min(4, 'Description is required').max(1500),
  category: z.string().min(1, 'Category is required'),
  price: z.coerce.number().min(0.01, 'Price must be positive'),
  discount: z.coerce.number().min(0).max(90).optional().default(0),
  unit: z.string().trim().min(1).max(30).optional().default('kg'),
  stock: z.coerce.number().int().min(0).default(0),
  lowStockThreshold: z.coerce.number().int().min(0).optional().default(10),
  images: z.array(z.string()).optional().default([]),
  ecoBadges: z.array(z.string()).optional().default(['Plastic-free packaging']),
  carbonSavedKg: z.coerce.number().min(0).max(50).optional().default(0.45),
  expiryDate: z.string().optional().nullable(),
  tags: z.array(z.string()).optional().default([]),
  isFeatured: z.boolean().optional().default(false),
  isDealOfTheDay: z.boolean().optional().default(false),
  dealEndsAt: z.string().optional().nullable(),
  isActive: z.boolean().optional().default(true),
});

function makeSlug(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
  return `${base}-${crypto.randomBytes(2).toString('hex')}`;
}

// Upload product image (ADMIN ONLY)
router.post(
  '/upload',
  requireAuth,
  requireRole('admin'),
  upload.single('image'),
  (req: AuthRequest, res: Response) => {
    if (!req.file) {
      res.status(400).json({ error: 'Please select an image file to upload.' });
      return;
    }
    res.status(201).json({
      url: `/uploads/${req.file.filename}`,
      filename: req.file.filename,
    });
  }
);

// Export CSV (Admin + Store Manager)
router.get(
  '/export/csv',
  requireAuth,
  requireRole('store_manager'),
  async (_req: AuthRequest, res: Response) => {
    try {
      const products = await Product.find().populate('category', 'name').sort({ createdAt: -1 });
      const escapeCsv = (val: unknown) => `"${String(val ?? '').replace(/"/g, '""')}"`;
      const header = 'name,description,category,price,discount,unit,stock,ecoBadges,tags,isActive';
      const rows = products.map((p: any) =>
        [
          escapeCsv(p.name),
          escapeCsv(p.description),
          escapeCsv(p.category?.name || ''),
          p.price,
          p.discount,
          escapeCsv(p.unit),
          p.stock,
          escapeCsv((p.ecoBadges || []).join('|')),
          escapeCsv((p.tags || []).join('|')),
          p.isActive,
        ].join(',')
      );
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="greencart-products.csv"');
      res.send([header, ...rows].join('\n'));
    } catch {
      res.status(500).json({ error: 'Failed to export products CSV.' });
    }
  }
);

// Bulk import products via CSV (ADMIN ONLY)
router.post(
  '/bulk-import',
  requireAuth,
  requireRole('admin'),
  async (req: AuthRequest, res: Response) => {
    try {
      const csvText = typeof req.body?.csv === 'string' ? req.body.csv : '';
      const parsedRows = parseProductsCsv(csvText);
      if (parsedRows.length === 0) {
        res.status(400).json({ error: 'No valid product rows found in CSV.' });
        return;
      }

      const categories = await Category.find();
      const catByName = new Map(categories.map((c: any) => [c.name.toLowerCase(), c._id]));
      const fallbackCat = categories[0]?._id;
      if (!fallbackCat) {
        res.status(400).json({ error: 'Create at least one category before importing products.' });
        return;
      }

      const created = [];
      for (const row of parsedRows.slice(0, 100)) {
        const categoryId = catByName.get(row.categoryName.toLowerCase()) || fallbackCat;
        const product = await Product.create({
          name: row.name,
          slug: makeSlug(row.name),
          description: row.description,
          category: categoryId,
          price: row.price,
          discount: row.discount,
          unit: row.unit,
          stock: row.stock,
          images: row.imageUrl ? [row.imageUrl] : [],
          ecoBadges: row.ecoBadges.length ? row.ecoBadges : ['Plastic-free packaging'],
          tags: row.tags,
          createdBy: req.user!._id,
        });
        created.push(product);
      }

      await logAudit(req.user!, 'BULK_IMPORT', 'Product', `Imported ${created.length} products via CSV`);
      eventBus.broadcast('product_created', { count: created.length });
      res.status(201).json({ message: `Imported ${created.length} products.`, count: created.length });
    } catch {
      res.status(500).json({ error: 'Bulk CSV import failed.' });
    }
  }
);

// Public product listing with search, filters, and sort
router.get('/', optionalAuth, async (req: AuthRequest, res: Response) => {
  try {
    const query: Record<string, any> = {};
    const canSeeInactive =
      req.user && (req.user.role === 'admin' || req.user.role === 'store_manager') && req.query.includeInactive === 'true';

    if (!canSeeInactive) {
      query.isActive = true;
    }

    if (typeof req.query.search === 'string' && req.query.search.trim()) {
      const escaped = req.query.search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      query.$or = [
        { name: { $regex: escaped, $options: 'i' } },
        { description: { $regex: escaped, $options: 'i' } },
        { tags: { $regex: escaped, $options: 'i' } },
      ];
    }

    if (typeof req.query.category === 'string' && req.query.category.trim() && req.query.category !== 'all') {
      const catParam = req.query.category.trim();
      if (isValidObjectId(catParam)) {
        query.category = catParam;
      } else {
        const catDoc = await Category.findOne({ slug: catParam.toLowerCase() });
        if (catDoc) {
          query.category = catDoc._id;
        } else {
          res.json({ products: [], total: 0 });
          return;
        }
      }
    }

    const minPrice = Number(req.query.minPrice);
    const maxPrice = Number(req.query.maxPrice);
    if (Number.isFinite(minPrice) || Number.isFinite(maxPrice)) {
      query.price = {};
      if (Number.isFinite(minPrice) && minPrice >= 0) query.price.$gte = minPrice;
      if (Number.isFinite(maxPrice) && maxPrice > 0) query.price.$lte = maxPrice;
    }

    if (req.query.organic === 'true') {
      query.ecoBadges = { $in: ['Organic'] };
    }
    if (req.query.inStock === 'true') {
      query.stock = { $gt: 0 };
    }
    if (req.query.featured === 'true') {
      query.isFeatured = true;
    }
    if (req.query.dealOfTheDay === 'true') {
      query.isDealOfTheDay = true;
    }
    if (Number.isFinite(Number(req.query.minRating)) && Number(req.query.minRating) > 0) {
      query.ratingAvg = { $gte: Number(req.query.minRating) };
    }

    let sortObj: Record<string, 1 | -1> = { createdAt: -1 };
    switch (req.query.sort) {
      case 'price_asc':
        sortObj = { price: 1 };
        break;
      case 'price_desc':
        sortObj = { price: -1 };
        break;
      case 'rating':
        sortObj = { ratingAvg: -1, createdAt: -1 };
        break;
      case 'popular':
        sortObj = { soldCount: -1, createdAt: -1 };
        break;
      default:
        sortObj = { createdAt: -1 };
    }

    const products = await Product.find(query)
      .populate('category', 'name slug icon color')
      .sort(sortObj)
      .lean();

    res.json({ products, total: products.length });
  } catch (err) {
    res.status(500).json({ error: 'Failed to load products.' });
  }
});

// Single product details + reviews
router.get('/:id', async (req, res: Response) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      res.status(400).json({ error: 'Invalid product ID.' });
      return;
    }
    const product = await Product.findById(req.params.id).populate('category', 'name slug icon color').lean();
    if (!product) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }
    const reviews = await Review.find({ product: product._id, isApproved: true }).sort({ createdAt: -1 }).lean();
    res.json({ product, reviews });
  } catch {
    res.status(500).json({ error: 'Failed to load product.' });
  }
});

// Create grocery product — ADMIN ONLY (Store Managers and Customers get 403)
router.post('/', requireAuth, requireRole('admin'), async (req: AuthRequest, res: Response) => {
  try {
    const parsed = createProductSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid product details.' });
      return;
    }

    const data = parsed.data;
    if (!isValidObjectId(data.category)) {
      res.status(400).json({ error: 'Please select a valid category.' });
      return;
    }

    const catExists = await Category.findById(data.category);
    if (!catExists) {
      res.status(404).json({ error: 'Selected category does not exist.' });
      return;
    }

    const safeImages = (data.images || []).filter((img) => isSafeMediaUrl(img));

    if (data.isDealOfTheDay) {
      await Product.updateMany({ isDealOfTheDay: true }, { $set: { isDealOfTheDay: false } });
    }

    const product = await Product.create({
      name: data.name,
      slug: makeSlug(data.name),
      description: data.description,
      category: data.category,
      price: Number(data.price.toFixed(2)),
      discount: data.discount,
      unit: data.unit,
      stock: data.stock,
      lowStockThreshold: data.lowStockThreshold,
      images: safeImages,
      ecoBadges: data.ecoBadges.length ? data.ecoBadges : ['Plastic-free packaging'],
      carbonSavedKg: data.carbonSavedKg,
      expiryDate: data.expiryDate ? new Date(data.expiryDate) : undefined,
      tags: data.tags,
      isFeatured: data.isFeatured,
      isDealOfTheDay: data.isDealOfTheDay,
      dealEndsAt: data.dealEndsAt
        ? new Date(data.dealEndsAt)
        : data.isDealOfTheDay
          ? new Date(Date.now() + 24 * 60 * 60 * 1000)
          : undefined,
      isActive: data.isActive,
      createdBy: req.user!._id,
    });

    const populated = await Product.findById(product._id).populate('category', 'name slug icon color').lean();

    await logAudit(req.user!, 'CREATE', 'Product', `Created grocery product "${product.name}"`, String(product._id));
    eventBus.broadcast('product_created', { productId: String(product._id), name: product.name });

    res.status(201).json({ message: 'Grocery product created and published live.', product: populated });
  } catch (err) {
    res.status(500).json({ error: 'Failed to create grocery product.' });
  }
});

// Update product — ADMIN (full edit) or STORE_MANAGER (stock/price/discount/status ONLY)
router.put('/:id', requireAuth, requireRole('store_manager'), async (req: AuthRequest, res: Response) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      res.status(400).json({ error: 'Invalid product ID.' });
      return;
    }

    const existing = await Product.findById(req.params.id);
    if (!existing) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }

    if (req.user!.role === 'store_manager') {
      const managerPatch = filterManagerProductUpdate(req.body || {});
      if (Object.keys(managerPatch).length === 0) {
        res.status(400).json({ error: 'Store managers can only update price, discount, stock, or active status.' });
        return;
      }
      Object.assign(existing, managerPatch);
      await existing.save();
      await logAudit(
        req.user!,
        'MANAGER_UPDATE',
        'Product',
        `Updated stock/price/status on "${existing.name}"`,
        String(existing._id)
      );
    } else {
      // Admin full update
      const partialSchema = createProductSchema.partial();
      const parsed = partialSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid update fields.' });
        return;
      }
      const data = parsed.data;
      if (data.category && !isValidObjectId(data.category)) {
        res.status(400).json({ error: 'Invalid category.' });
        return;
      }
      if (data.images) {
        data.images = data.images.filter((img) => isSafeMediaUrl(img));
      }
      if (data.isDealOfTheDay) {
        await Product.updateMany({ _id: { $ne: existing._id }, isDealOfTheDay: true }, { $set: { isDealOfTheDay: false } });
      }
      Object.assign(existing, {
        ...data,
        expiryDate: data.expiryDate === null ? undefined : data.expiryDate ? new Date(data.expiryDate) : existing.expiryDate,
        dealEndsAt:
          data.dealEndsAt === null
            ? undefined
            : data.dealEndsAt
              ? new Date(data.dealEndsAt)
              : data.isDealOfTheDay && !existing.dealEndsAt
                ? new Date(Date.now() + 24 * 60 * 60 * 1000)
                : existing.dealEndsAt,
      });
      await existing.save();
      await logAudit(req.user!, 'UPDATE', 'Product', `Updated product "${existing.name}"`, String(existing._id));
    }

    const populated = await Product.findById(existing._id).populate('category', 'name slug icon color').lean();
    eventBus.broadcast('product_updated', { productId: String(existing._id) });
    res.json({ message: 'Product updated.', product: populated });
  } catch {
    res.status(500).json({ error: 'Failed to update product.' });
  }
});

// Delete product — ADMIN ONLY
router.delete('/:id', requireAuth, requireRole('admin'), async (req: AuthRequest, res: Response) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      res.status(400).json({ error: 'Invalid product ID.' });
      return;
    }
    const deleted = await Product.findByIdAndDelete(req.params.id);
    if (!deleted) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }
    await logAudit(req.user!, 'DELETE', 'Product', `Deleted product "${deleted.name}"`, String(deleted._id));
    eventBus.broadcast('product_deleted', { productId: String(deleted._id) });
    res.json({ message: 'Product deleted.' });
  } catch {
    res.status(500).json({ error: 'Failed to delete product.' });
  }
});

export default router;
