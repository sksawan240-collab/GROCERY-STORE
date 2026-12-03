export type UserRole = 'admin' | 'store_manager' | 'customer';

/**
 * Role hierarchy:
 * - admin inherits ALL permissions of store_manager and customer
 * - store_manager has store_manager and customer permissions (cannot perform admin-only actions)
 * - customer has customer permissions only
 */
const ROLE_PERMISSIONS: Record<UserRole, ReadonlySet<UserRole>> = {
  admin: new Set<UserRole>(['admin', 'store_manager', 'customer']),
  store_manager: new Set<UserRole>(['store_manager', 'customer']),
  customer: new Set<UserRole>(['customer']),
};

export function hasRoleAccess(userRole: UserRole | undefined | null, allowedRoles: UserRole[]): boolean {
  if (!userRole || !ROLE_PERMISSIONS[userRole]) {
    return false;
  }
  const granted = ROLE_PERMISSIONS[userRole];
  return allowedRoles.some((role) => granted.has(role));
}

export function canCreateOrDeleteProduct(userRole: UserRole | undefined | null): boolean {
  return userRole === 'admin';
}

export function canManageProductInventory(userRole: UserRole | undefined | null): boolean {
  return hasRoleAccess(userRole, ['store_manager']);
}

export function validatePublicRegistrationRole(requestedRole: unknown): {
  valid: boolean;
  role: 'customer';
  error?: string;
} {
  if (requestedRole === undefined || requestedRole === null || requestedRole === '' || requestedRole === 'customer') {
    return { valid: true, role: 'customer' };
  }
  return {
    valid: false,
    role: 'customer',
    error: 'Public registration is restricted to customer accounts only.',
  };
}

export interface ManagerProductPatch {
  price?: number;
  discount?: number;
  stock?: number;
  isActive?: boolean;
}

/**
 * Store Managers may only update price, discount, stock, and active availability status
 * on existing products. All other fields are stripped.
 */
export function filterManagerProductUpdate(payload: Record<string, unknown>): ManagerProductPatch {
  const clean: ManagerProductPatch = {};
  if (typeof payload.price === 'number' && Number.isFinite(payload.price) && payload.price >= 0) {
    clean.price = Number(payload.price.toFixed(2));
  }
  if (typeof payload.discount === 'number' && Number.isFinite(payload.discount) && payload.discount >= 0 && payload.discount <= 90) {
    clean.discount = Number(payload.discount.toFixed(2));
  }
  if (typeof payload.stock === 'number' && Number.isFinite(payload.stock) && payload.stock >= 0) {
    clean.stock = Math.floor(payload.stock);
  }
  if (typeof payload.isActive === 'boolean') {
    clean.isActive = payload.isActive;
  }
  return clean;
}

export function isSafeMediaUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/uploads/') || trimmed.startsWith('/src/assets/')) {
    return !trimmed.includes('..');
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function calculateEffectivePrice(price: number, discountPercent: number): number {
  const safePrice = Math.max(0, Number(price) || 0);
  const safeDiscount = Math.min(90, Math.max(0, Number(discountPercent) || 0));
  return Number((safePrice * (1 - safeDiscount / 100)).toFixed(2));
}

export interface OrderPricingItem {
  price: number;
  discount: number;
  quantity: number;
  carbonSavedKg: number;
}

export interface CouponSpec {
  discountType: 'percentage' | 'fixed';
  discountValue: number;
  minOrderAmount: number;
  maxDiscount?: number;
}

export interface OrderPricingResult {
  subtotal: number;
  discountAmount: number;
  taxAmount: number;
  shippingFee: number;
  totalAmount: number;
  carbonSavedKg: number;
  greenPointsEarned: number;
}

export function calculateOrderTotals(params: {
  items: OrderPricingItem[];
  coupon?: CouponSpec | null;
  taxRatePercent: number;
  shippingFee: number;
  freeShippingThreshold: number;
}): OrderPricingResult {
  let subtotal = 0;
  let carbonSavedKg = 0;

  for (const item of params.items) {
    const qty = Math.max(0, Math.floor(item.quantity));
    const unitPrice = calculateEffectivePrice(item.price, item.discount);
    subtotal += unitPrice * qty;
    carbonSavedKg += Math.max(0, item.carbonSavedKg || 0.35) * qty;
  }

  subtotal = Number(subtotal.toFixed(2));
  carbonSavedKg = Number(carbonSavedKg.toFixed(2));

  let discountAmount = 0;
  if (params.coupon && subtotal >= params.coupon.minOrderAmount) {
    if (params.coupon.discountType === 'percentage') {
      discountAmount = subtotal * (params.coupon.discountValue / 100);
      if (params.coupon.maxDiscount && params.coupon.maxDiscount > 0) {
        discountAmount = Math.min(discountAmount, params.coupon.maxDiscount);
      }
    } else {
      discountAmount = params.coupon.discountValue;
    }
    discountAmount = Number(Math.min(subtotal, Math.max(0, discountAmount)).toFixed(2));
  }

  const discountedSubtotal = Math.max(0, subtotal - discountAmount);
  const taxAmount = Number((discountedSubtotal * (Math.max(0, params.taxRatePercent) / 100)).toFixed(2));
  const shippingFee =
    discountedSubtotal === 0 || discountedSubtotal >= params.freeShippingThreshold
      ? 0
      : Number(Math.max(0, params.shippingFee).toFixed(2));
  const totalAmount = Number((discountedSubtotal + taxAmount + shippingFee).toFixed(2));
  const greenPointsEarned = Math.max(1, Math.round(totalAmount * 2 + carbonSavedKg * 5));

  return {
    subtotal,
    discountAmount,
    taxAmount,
    shippingFee,
    totalAmount,
    carbonSavedKg,
    greenPointsEarned,
  };
}

export interface ParsedCsvProductRow {
  name: string;
  description: string;
  categoryName: string;
  price: number;
  discount: number;
  unit: string;
  stock: number;
  ecoBadges: string[];
  tags: string[];
  imageUrl?: string;
}

export function parseProductsCsv(csvText: string): ParsedCsvProductRow[] {
  const lines = csvText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  if (lines.length < 2) return [];

  const splitLine = (line: string): string[] => {
    const cols: string[] = [];
    let current = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === ',' && !inQuotes) {
        cols.push(current.trim());
        current = '';
      } else {
        current += ch;
      }
    }
    cols.push(current.trim());
    return cols;
  };

  const headers = splitLine(lines[0]).map((h) => h.toLowerCase());
  const indexOf = (key: string) => headers.indexOf(key);

  const rows: ParsedCsvProductRow[] = [];
  for (let i = 1; i < lines.length; i++) {
    const cols = splitLine(lines[i]);
    const name = cols[indexOf('name')] || '';
    const price = Number(cols[indexOf('price')]);
    const stock = Number(cols[indexOf('stock')]);
    if (!name || !Number.isFinite(price) || price < 0) continue;

    const rawBadges = cols[indexOf('ecobadges')] || cols[indexOf('eco_badges')] || '';
    const rawTags = cols[indexOf('tags')] || '';
    const imageCandidate = cols[indexOf('image')] || cols[indexOf('imageurl')] || '';

    rows.push({
      name,
      description: cols[indexOf('description')] || `Fresh eco-conscious ${name}`,
      categoryName: cols[indexOf('category')] || 'Organic',
      price: Number(price.toFixed(2)),
      discount: Math.min(90, Math.max(0, Number(cols[indexOf('discount')]) || 0)),
      unit: cols[indexOf('unit')] || 'kg',
      stock: Number.isFinite(stock) && stock >= 0 ? Math.floor(stock) : 0,
      ecoBadges: rawBadges
        .split('|')
        .map((s) => s.trim())
        .filter(Boolean),
      tags: rawTags
        .split('|')
        .map((s) => s.trim())
        .filter(Boolean),
      imageUrl: imageCandidate && isSafeMediaUrl(imageCandidate) ? imageCandidate : undefined,
    });
  }

  return rows;
}
