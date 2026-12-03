import { Router, type Response } from 'express';
import { z } from 'zod';
import { isValidObjectId, logAudit, requireAuth, requireRole, type AuthRequest } from '../middleware/auth';
import { Category, Product } from '../models/index';
import { eventBus } from '../utils/eventBus';

const router = Router();

const categorySchema = z.object({
  name: z.string().trim().min(2, 'Category name must be at least 2 characters').max(60),
  description: z.string().trim().max(240).optional().default(''),
  icon: z.string().trim().max(40).optional().default('Leaf'),
  color: z.string().trim().regex(/^#[0-9A-Fa-f]{6}$/, 'Use a valid hex color').optional().default('#16A34A'),
  isActive: z.boolean().optional().default(true),
});

function toSlug(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

// Public categories with live active product count
router.get('/', async (_req, res: Response) => {
  try {
    const [categories, counts] = await Promise.all([
      Category.find().sort({ name: 1 }).lean(),
      Product.aggregate([
        { $match: { isActive: true } },
        { $group: { _id: '$category', count: { $sum: 1 } } },
      ]),
    ]);

    const countMap = new Map(counts.map((c: any) => [String(c._id), c.count]));
    const enriched = categories.map((cat: any) => ({
      ...cat,
      productCount: countMap.get(String(cat._id)) || 0,
    }));

    res.json({ categories: enriched });
  } catch {
    res.status(500).json({ error: 'Failed to load categories.' });
  }
});

// Create category — ADMIN ONLY
router.post('/', requireAuth, requireRole('admin'), async (req: AuthRequest, res: Response) => {
  try {
    const parsed = categorySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid category data.' });
      return;
    }

    const slug = toSlug(parsed.data.name);
    const exists = await Category.findOne({ $or: [{ slug }, { name: parsed.data.name }] });
    if (exists) {
      res.status(409).json({ error: 'A category with this name already exists.' });
      return;
    }

    const category = await Category.create({ ...parsed.data, slug });
    await logAudit(req.user!, 'CREATE', 'Category', `Created category "${category.name}"`, String(category._id));
    eventBus.broadcast('category_changed', { categoryId: String(category._id) });
    res.status(201).json({ message: 'Category created.', category });
  } catch {
    res.status(500).json({ error: 'Failed to create category.' });
  }
});

// Update category — ADMIN ONLY
router.put('/:id', requireAuth, requireRole('admin'), async (req: AuthRequest, res: Response) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      res.status(400).json({ error: 'Invalid category ID.' });
      return;
    }
    const parsed = categorySchema.partial().safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid category update.' });
      return;
    }

    const update: Record<string, unknown> = { ...parsed.data };
    if (parsed.data.name) {
      update.slug = toSlug(parsed.data.name);
    }

    const updated = await Category.findByIdAndUpdate(req.params.id, update, { new: true });
    if (!updated) {
      res.status(404).json({ error: 'Category not found.' });
      return;
    }
    await logAudit(req.user!, 'UPDATE', 'Category', `Updated category "${updated.name}"`, String(updated._id));
    eventBus.broadcast('category_changed', { categoryId: String(updated._id) });
    res.json({ message: 'Category updated.', category: updated });
  } catch {
    res.status(500).json({ error: 'Failed to update category.' });
  }
});

// Delete category — ADMIN ONLY
router.delete('/:id', requireAuth, requireRole('admin'), async (req: AuthRequest, res: Response) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      res.status(400).json({ error: 'Invalid category ID.' });
      return;
    }
    const linkedProducts = await Product.countDocuments({ category: req.params.id });
    if (linkedProducts > 0) {
      res.status(400).json({ error: `Cannot delete category with ${linkedProducts} active product(s). Reassign them first.` });
      return;
    }

    const deleted = await Category.findByIdAndDelete(req.params.id);
    if (!deleted) {
      res.status(404).json({ error: 'Category not found.' });
      return;
    }
    await logAudit(req.user!, 'DELETE', 'Category', `Deleted category "${deleted.name}"`, String(deleted._id));
    eventBus.broadcast('category_changed', { categoryId: String(deleted._id) });
    res.json({ message: 'Category deleted.' });
  } catch {
    res.status(500).json({ error: 'Failed to delete category.' });
  }
});

export default router;
