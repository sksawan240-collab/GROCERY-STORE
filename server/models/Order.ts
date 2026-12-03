import mongoose, { Schema, type Document, type Types } from 'mongoose';

export type OrderStatus = 'Placed' | 'Packed' | 'Out for Delivery' | 'Delivered' | 'Cancelled';

export interface IOrderItem {
  product: Types.ObjectId;
  name: string;
  price: number;
  discount: number;
  unit: string;
  quantity: number;
  image: string;
  carbonSavedKg: number;
}

export interface IOrder extends Document {
  orderNumber: string;
  user: Types.ObjectId;
  items: IOrderItem[];
  subtotal: number;
  discountAmount: number;
  couponCode?: string;
  taxAmount: number;
  shippingFee: number;
  totalAmount: number;
  carbonSavedKg: number;
  greenPointsEarned: number;
  deliveryAddress: {
    label: string;
    street: string;
    city: string;
    state: string;
    postalCode: string;
    phone: string;
  };
  deliverySlot: string;
  deliveryZone: string;
  assignedStaff: string;
  paymentMethod: 'COD' | 'STRIPE_TEST' | 'RAZORPAY_TEST' | 'WALLET';
  paymentStatus: 'Pending' | 'Paid' | 'Refunded';
  status: OrderStatus;
  statusHistory: Array<{
    status: OrderStatus;
    note: string;
    timestamp: Date;
    updatedBy?: Types.ObjectId;
  }>;
  refundReason?: string;
  createdAt: Date;
  updatedAt: Date;
}

const OrderSchema = new Schema<IOrder>(
  {
    orderNumber: { type: String, required: true, unique: true, index: true },
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    items: [
      {
        product: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
        name: { type: String, required: true },
        price: { type: Number, required: true },
        discount: { type: Number, default: 0 },
        unit: { type: String, default: 'kg' },
        quantity: { type: Number, required: true, min: 1 },
        image: { type: String, default: '' },
        carbonSavedKg: { type: Number, default: 0.45 },
      },
    ],
    subtotal: { type: Number, required: true },
    discountAmount: { type: Number, default: 0 },
    couponCode: { type: String },
    taxAmount: { type: Number, default: 0 },
    shippingFee: { type: Number, default: 0 },
    totalAmount: { type: Number, required: true },
    carbonSavedKg: { type: Number, default: 0 },
    greenPointsEarned: { type: Number, default: 0 },
    deliveryAddress: {
      label: { type: String, default: 'Home' },
      street: { type: String, required: true },
      city: { type: String, required: true },
      state: { type: String, default: '' },
      postalCode: { type: String, required: true },
      phone: { type: String, required: true },
    },
    deliverySlot: { type: String, default: 'Tomorrow 8:00 AM - 11:00 AM' },
    deliveryZone: { type: String, default: 'Central Eco Zone' },
    assignedStaff: { type: String, default: 'Unassigned' },
    paymentMethod: {
      type: String,
      enum: ['COD', 'STRIPE_TEST', 'RAZORPAY_TEST', 'WALLET'],
      default: 'COD',
    },
    paymentStatus: { type: String, enum: ['Pending', 'Paid', 'Refunded'], default: 'Pending' },
    status: {
      type: String,
      enum: ['Placed', 'Packed', 'Out for Delivery', 'Delivered', 'Cancelled'],
      default: 'Placed',
      index: true,
    },
    statusHistory: [
      {
        status: { type: String, required: true },
        note: { type: String, default: '' },
        timestamp: { type: Date, default: Date.now },
        updatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
      },
    ],
    refundReason: { type: String },
  },
  { timestamps: true }
);

export const Order = mongoose.models.Order || mongoose.model<IOrder>('Order', OrderSchema);
