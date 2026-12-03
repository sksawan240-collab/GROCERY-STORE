import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateEffectivePrice,
  calculateOrderTotals,
  canCreateOrDeleteProduct,
  canManageProductInventory,
  filterManagerProductUpdate,
  hasRoleAccess,
  isSafeMediaUrl,
  parseProductsCsv,
  validatePublicRegistrationRole,
} from './businessLogic';

test('RBAC hierarchy grants Admin all permissions and restricts Store Manager and Customer', () => {
  assert.equal(hasRoleAccess('admin', ['admin']), true);
  assert.equal(hasRoleAccess('admin', ['store_manager']), true);
  assert.equal(hasRoleAccess('admin', ['customer']), true);

  assert.equal(hasRoleAccess('store_manager', ['admin']), false);
  assert.equal(hasRoleAccess('store_manager', ['store_manager']), true);
  assert.equal(hasRoleAccess('store_manager', ['customer']), true);

  assert.equal(hasRoleAccess('customer', ['admin']), false);
  assert.equal(hasRoleAccess('customer', ['store_manager']), false);
  assert.equal(hasRoleAccess('customer', ['customer']), true);

  assert.equal(canCreateOrDeleteProduct('admin'), true);
  assert.equal(canCreateOrDeleteProduct('store_manager'), false);
  assert.equal(canCreateOrDeleteProduct('customer'), false);

  assert.equal(canManageProductInventory('admin'), true);
  assert.equal(canManageProductInventory('store_manager'), true);
  assert.equal(canManageProductInventory('customer'), false);
});

test('Public registration rejects non-customer role attempts', () => {
  assert.equal(validatePublicRegistrationRole(undefined).valid, true);
  assert.equal(validatePublicRegistrationRole('customer').valid, true);
  assert.equal(validatePublicRegistrationRole('admin').valid, false);
  assert.equal(validatePublicRegistrationRole('store_manager').valid, false);
});

test('Store Manager product updates strip unauthorized fields', () => {
  const filtered = filterManagerProductUpdate({
    name: 'Hacked Name',
    category: 'other',
    price: 5.75,
    discount: 10,
    stock: 28,
    isActive: false,
    isFeatured: true,
  });

  assert.deepEqual(filtered, {
    price: 5.75,
    discount: 10,
    stock: 28,
    isActive: false,
  });
  assert.equal('name' in filtered, false);
  assert.equal('isFeatured' in filtered, false);
});

test('Order pricing, discount, coupon, shipping threshold, and eco-impact math', () => {
  assert.equal(calculateEffectivePrice(10, 20), 8);

  const res = calculateOrderTotals({
    items: [
      { price: 10, discount: 10, quantity: 2, carbonSavedKg: 0.6 }, // 9 * 2 = 18
      { price: 5, discount: 0, quantity: 4, carbonSavedKg: 0.4 }, // 20
    ],
    coupon: { discountType: 'percentage', discountValue: 10, minOrderAmount: 25, maxDiscount: 5 },
    taxRatePercent: 5,
    shippingFee: 4,
    freeShippingThreshold: 35,
  });

  assert.equal(res.subtotal, 38);
  assert.equal(res.discountAmount, 3.8);
  assert.equal(res.taxAmount, 1.71);
  // discountedSubtotal is 34.2 < 35, so shipping applies
  assert.equal(res.shippingFee, 4);
  assert.equal(res.totalAmount, 39.91);
  assert.equal(res.carbonSavedKg, 2.8);
  assert.ok(res.greenPointsEarned > 0);
});

test('Safe media URL validator blocks javascript and data URIs', () => {
  assert.equal(isSafeMediaUrl('/uploads/prod_123.jpg'), true);
  assert.equal(isSafeMediaUrl('/src/assets/images/hero.jpg'), true);
  assert.equal(isSafeMediaUrl('https://cdn.example.com/tomato.jpg'), true);
  assert.equal(isSafeMediaUrl('javascript:alert(1)'), false);
  assert.equal(isSafeMediaUrl('data:text/html,<script>alert(1)</script>'), false);
  assert.equal(isSafeMediaUrl('/uploads/../../etc/passwd'), false);
});

test('CSV bulk product parser extracts valid grocery rows', () => {
  const csv = `name,description,category,price,discount,unit,stock,ecoBadges,tags
"Organic Kale","Fresh curly green kale",Vegetables,3.5,10,pack,25,"Organic|Locally sourced","greens|fresh"
"Honeycrisp Apples","Crisp orchard apples",Fruits,4.99,0,kg,40,"Plastic-free packaging","fruit"`;

  const rows = parseProductsCsv(csv);
  assert.equal(rows.length, 2);
  assert.equal(rows[0].name, 'Organic Kale');
  assert.deepEqual(rows[0].ecoBadges, ['Organic', 'Locally sourced']);
  assert.equal(rows[1].price, 4.99);
  assert.equal(rows[1].stock, 40);
});
