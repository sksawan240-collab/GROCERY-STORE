import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface IProduct extends Document {
  name: string;
  slug: string;
  description: string;
  category: Types.ObjectId;
  price: number;
  discount: number;
  unit: string;
  stock: number;
  lowStockThreshold: number;
  images: string[];
  ecoBadges: string[];
  carbonSavedKg: number;
  expiryDate?: Date;
  tags: string[];
  isFeatured: boolean;
  isDealOfTheDay: boolean;
  dealEndsAt?: Date;
  isActive: boolean;
  ratingAvg: number;
  ratingCount: number;
  soldCount: number;
  createdBy: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const ProductSchema = new Schema<IProduct>(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    description: { type: String, required: true, maxlength: 1500 },
    category: { type: Schema.Types.ObjectId, ref: 'Category', required: true, index: true },
    price: { type: Number, required: true, min: 0 },
    discount: { type: Number, default: 0, min: 0, max: 90 },
    unit: { type: String, default: 'kg', trim: true },
    stock: { type: Number, required: true, min: 0, default: 0 },
    lowStockThreshold: { type: Number, default: 10, min: 0 },
    images: { type: [String], default: [] },
    ecoBadges: { type: [String], default: ['Plastic-free packaging'] },
    carbonSavedKg: { type: Number, default: 0.45, min: 0 },
    expiryDate: { type: Date },
    tags: { type: [String], default: [] },
    isFeatured: { type: Boolean, default: false, index: true },
    isDealOfTheDay: { type: Boolean, default: false },
    dealEndsAt: { type: Date },
    isActive: { type: Boolean, default: true, index: true },
    ratingAvg: { type: Number, default: 0, min: 0, max: 5 },
    ratingCount: { type: Number, default: 0, min: 0 },
    soldCount: { type: Number, default: 0, min: 0 },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

ProductSchema.index({ name: 'text', description: 'text', tags: 'text' });

export const Product = mongoose.models.Product || mongoose.model<IProduct>('Product', ProductSchema);
