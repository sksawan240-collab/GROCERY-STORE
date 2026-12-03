import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { Category, StoreSettings, User } from './models/index';

const DEFAULT_CATEGORIES = [
  {
    name: 'Fruits',
    slug: 'fruits',
    description: 'Sun-ripened orchard fruits harvested at peak sweetness.',
    icon: 'Apple',
    color: '#EF4444',
  },
  {
    name: 'Vegetables',
    slug: 'vegetables',
    description: 'Crisp leafy greens and heirloom roots grown in living soil.',
    icon: 'Carrot',
    color: '#16A34A',
  },
  {
    name: 'Dairy',
    slug: 'dairy',
    description: 'Pasture-raised milk, artisanal yogurt, and farmstead cheeses.',
    icon: 'Milk',
    color: '#0EA5E9',
  },
  {
    name: 'Bakery',
    slug: 'bakery',
    description: 'Stone-milled sourdough loaves and warm daily bakes.',
    icon: 'Croissant',
    color: '#D97706',
  },
  {
    name: 'Grains',
    slug: 'grains',
    description: 'Whole ancient grains, pulses, oats, and plastic-free pantry staples.',
    icon: 'Wheat',
    color: '#A16207',
  },
  {
    name: 'Beverages',
    slug: 'beverages',
    description: 'Cold-pressed juices, botanical infusions, and fair-trade roasts.',
    icon: 'Coffee',
    color: '#0891B2',
  },
  {
    name: 'Snacks',
    slug: 'snacks',
    description: 'Wholesome roasted nuts, seed crackers, and dried fruit mixes.',
    icon: 'Cookie',
    color: '#EA580C',
  },
  {
    name: 'Organic',
    slug: 'organic',
    description: 'Certified regenerative organic essentials with zero synthetic inputs.',
    icon: 'Sprout',
    color: '#15803D',
  },
  {
    name: 'Household',
    slug: 'household',
    description: 'Refillable biodegradable cleaners and zero-waste kitchen tools.',
    icon: 'Sparkles',
    color: '#65A30D',
  },
];

export async function runInitialSeed(): Promise<void> {
  // 1. Seed StoreSettings singleton if missing
  const existingSettings = await StoreSettings.findOne({ key: 'singleton' });
  if (!existingSettings) {
    await StoreSettings.create({ key: 'singleton' });
  }

  // 2. Seed initial categories ONLY (never fake products)
  for (const cat of DEFAULT_CATEGORIES) {
    await Category.updateOne(
      { slug: cat.slug },
      { $setOnInsert: cat },
      { upsert: true }
    );
  }

  // 3. Seed default Admin ONLY when ADMIN_EMAIL and ADMIN_PASSWORD are provided via .env
  const envAdminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const envAdminPassword = process.env.ADMIN_PASSWORD?.trim();
  const envAdminName = process.env.ADMIN_NAME?.trim() || 'GreenCart Admin';

  if (envAdminEmail && envAdminPassword && envAdminPassword.length >= 6) {
    const existingAdmin = await User.findOne({ email: envAdminEmail });
    if (!existingAdmin) {
      const passwordHash = await bcrypt.hash(envAdminPassword, 10);
      await User.create({
        name: envAdminName,
        email: envAdminEmail,
        phone: '+1 (555) 234-8910',
        passwordHash,
        role: 'admin',
        isActive: true,
        isBlocked: false,
        referralCode: `GC-ADM-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
      });
      console.log(`[GreenCart Seed] Seeded default admin account (${envAdminEmail}) from environment variables.`);
    }
  }
}
