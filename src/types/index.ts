export type UserRole = 'admin' | 'store_manager' | 'customer';

export interface Address {
  _id?: string;
  label: string;
  street: string;
  city: string;
  state: string;
  postalCode: string;
  phone: string;
  isDefault?: boolean;
}

export interface UserNotification {
  _id?: string;
  title: string;
  message: string;
  read: boolean;
  createdAt: string;
}

export interface UserSubscription {
  _id: string;
  product: {
    _id: string;
    name: string;
    price: number;
    unit: string;
    images?: string[];
  };
  quantity: number;
  frequency: 'daily' | 'weekly' | 'biweekly';
  nextDeliveryDate: string;
  active: boolean;
}

export interface User {
  id: string;
  _id?: string;
  name: string;
  email: string;
  phone: string;
  role: UserRole;
  isBlocked: boolean;
  isActive: boolean;
  addresses: Address[];
  wishlist: string[];
  greenPoints: number;
  carbonSavedKg: number;
  walletBalance: number;
  referralCode: string;
  notifications: UserNotification[];
  subscriptions: UserSubscription[];
  createdAt?: string;
}

export interface Category {
  _id: string;
  name: string;
  slug: string;
  description: string;
  icon: string;
  color: string;
  isActive: boolean;
  productCount?: number;
}

export interface Product {
  _id: string;
  name: string;
  slug: string;
  description: string;
  category: Category | string;
  price: number;
  discount: number;
  unit: string;
  stock: number;
  lowStockThreshold: number;
  images: string[];
  ecoBadges: string[];
  carbonSavedKg: number;
  expiryDate?: string;
  tags: string[];
  isFeatured: boolean;
  isDealOfTheDay: boolean;
  dealEndsAt?: string;
  isActive: boolean;
  ratingAvg: number;
  ratingCount: number;
  soldCount: number;
  createdAt: string;
}

export interface CartItem {
  product: Product;
  quantity: number;
}

export interface CartTotals {
  subtotal: number;
  discountAmount: number;
  taxAmount: number;
  shippingFee: number;
  totalAmount: number;
  carbonSavedKg: number;
  greenPointsEarned: number;
}

export interface CartState {
  items: CartItem[];
  couponCode?: string;
}

export type OrderStatus = 'Placed' | 'Packed' | 'Out for Delivery' | 'Delivered' | 'Cancelled';

export interface Order {
  _id: string;
  orderNumber: string;
  user: any;
  items: Array<{
    product: string;
    name: string;
    price: number;
    discount: number;
    unit: string;
    quantity: number;
    image: string;
    carbonSavedKg: number;
  }>;
  subtotal: number;
  discountAmount: number;
  couponCode?: string;
  taxAmount: number;
  shippingFee: number;
  totalAmount: number;
  carbonSavedKg: number;
  greenPointsEarned: number;
  deliveryAddress: Address;
  deliverySlot: string;
  deliveryZone: string;
  assignedStaff: string;
  paymentMethod: 'COD' | 'STRIPE_TEST' | 'RAZORPAY_TEST' | 'WALLET';
  paymentStatus: 'Pending' | 'Paid' | 'Refunded';
  status: OrderStatus;
  statusHistory: Array<{
    status: OrderStatus;
    note: string;
    timestamp: string;
  }>;
  refundReason?: string;
  createdAt: string;
}

export interface Review {
  _id: string;
  product: { _id: string; name: string; images?: string[] } | string;
  user: string;
  userName: string;
  rating: number;
  comment: string;
  reply?: {
    text: string;
    repliedBy: string;
    repliedAt: string;
  };
  isApproved: boolean;
  createdAt: string;
}

export interface Coupon {
  _id: string;
  code: string;
  description: string;
  discountType: 'percentage' | 'fixed';
  discountValue: number;
  minOrderAmount: number;
  maxDiscount?: number;
  expiresAt?: string;
  usageLimit: number;
  usedCount: number;
  isActive: boolean;
  isFlashSale: boolean;
}

export interface InventoryLog {
  _id: string;
  product: { _id: string; name: string; unit: string; stock: number } | null;
  type: 'stock_in' | 'stock_out' | 'wastage' | 'restock_request' | 'order_deduct';
  quantity: number;
  reason: string;
  status: 'completed' | 'pending' | 'approved';
  performedByName: string;
  createdAt: string;
}

export interface SupportTicket {
  _id: string;
  ticketNumber: string;
  user: string;
  userName: string;
  userEmail: string;
  subject: string;
  category: string;
  message: string;
  status: 'Open' | 'In Progress' | 'Resolved';
  priority: 'Low' | 'Medium' | 'High';
  replies: Array<{
    senderName: string;
    senderRole: UserRole;
    message: string;
    createdAt: string;
  }>;
  createdAt: string;
}

export interface AuditLog {
  _id: string;
  actorName: string;
  actorRole: UserRole;
  action: string;
  resource: string;
  resourceId?: string;
  details: string;
  createdAt: string;
}

export interface StoreSettings {
  storeName: string;
  tagline: string;
  contactEmail: string;
  contactPhone: string;
  address: string;
  taxRate: number;
  shippingFee: number;
  freeShippingThreshold: number;
  deliverySlots: string[];
  deliveryZones: string[];
  heroBannerHeadline: string;
  heroBannerSubtext: string;
  dealHeadline: string;
  paymentMethods: {
    cod: boolean;
    stripeTest: boolean;
    razorpayTest: boolean;
    wallet: boolean;
  };
}

export interface PublicStats {
  totalOrders: number;
  treesPlanted: number;
  plasticSavedKg: number;
  co2ReducedKg: number;
  activeProducts: number;
  totalCustomers: number;
  categoriesCount: number;
}
