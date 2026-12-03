import mongoose, { Schema, type Document, type Types } from 'mongoose';
import type { UserRole } from '../utils/businessLogic';

export interface IAddress {
  _id?: Types.ObjectId;
  label: string;
  street: string;
  city: string;
  state: string;
  postalCode: string;
  phone: string;
  isDefault: boolean;
}

export interface ISubscriptionItem {
  _id?: Types.ObjectId;
  product: Types.ObjectId;
  quantity: number;
  frequency: 'daily' | 'weekly' | 'biweekly';
  nextDeliveryDate: Date;
  active: boolean;
}

export interface IUserNotification {
  _id?: Types.ObjectId;
  title: string;
  message: string;
  read: boolean;
  createdAt: Date;
}

export interface IUser extends Document {
  name: string;
  email: string;
  phone: string;
  passwordHash: string;
  role: UserRole;
  isBlocked: boolean;
  isActive: boolean;
  addresses: IAddress[];
  wishlist: Types.ObjectId[];
  greenPoints: number;
  carbonSavedKg: number;
  walletBalance: number;
  referralCode: string;
  resetOtpHash?: string;
  resetOtpExpires?: Date;
  notifications: IUserNotification[];
  subscriptions: ISubscriptionItem[];
  createdAt: Date;
  updatedAt: Date;
}

const AddressSchema = new Schema<IAddress>({
  label: { type: String, required: true, trim: true },
  street: { type: String, required: true, trim: true },
  city: { type: String, required: true, trim: true },
  state: { type: String, default: '', trim: true },
  postalCode: { type: String, required: true, trim: true },
  phone: { type: String, default: '', trim: true },
  isDefault: { type: Boolean, default: false },
});

const SubscriptionSchema = new Schema<ISubscriptionItem>({
  product: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
  quantity: { type: Number, required: true, min: 1 },
  frequency: { type: String, enum: ['daily', 'weekly', 'biweekly'], default: 'weekly' },
  nextDeliveryDate: { type: Date, required: true },
  active: { type: Boolean, default: true },
});

const NotificationSchema = new Schema<IUserNotification>({
  title: { type: String, required: true },
  message: { type: String, required: true },
  read: { type: Boolean, default: false },
  createdAt: { type: Date, default: Date.now },
});

const UserSchema = new Schema<IUser>(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    phone: { type: String, default: '', trim: true },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ['admin', 'store_manager', 'customer'], default: 'customer', index: true },
    isBlocked: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true },
    addresses: { type: [AddressSchema], default: [] },
    wishlist: [{ type: Schema.Types.ObjectId, ref: 'Product' }],
    greenPoints: { type: Number, default: 0 },
    carbonSavedKg: { type: Number, default: 0 },
    walletBalance: { type: Number, default: 0 },
    referralCode: { type: String, unique: true, sparse: true },
    resetOtpHash: { type: String, select: false },
    resetOtpExpires: { type: Date, select: false },
    notifications: { type: [NotificationSchema], default: [] },
    subscriptions: { type: [SubscriptionSchema], default: [] },
  },
  { timestamps: true }
);

export const User = mongoose.models.User || mongoose.model<IUser>('User', UserSchema);
