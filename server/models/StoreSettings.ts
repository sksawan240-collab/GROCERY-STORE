import mongoose, { Schema, type Document } from 'mongoose';

export interface IStoreSettings extends Document {
  key: string;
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

const StoreSettingsSchema = new Schema<IStoreSettings>(
  {
    key: { type: String, default: 'singleton', unique: true },
    storeName: { type: String, default: 'GreenCart' },
    tagline: { type: String, default: 'Farm-fresh organic groceries delivered in plastic-free packaging.' },
    contactEmail: { type: String, default: 'hello@greencart.eco' },
    contactPhone: { type: String, default: '+1 (555) 234-8910' },
    address: { type: String, default: '420 Meadow Lane, Portland, OR 97205' },
    taxRate: { type: Number, default: 5 },
    shippingFee: { type: Number, default: 3.99 },
    freeShippingThreshold: { type: Number, default: 35 },
    deliverySlots: {
      type: [String],
      default: [
        'Today 4:00 PM - 7:00 PM',
        'Tomorrow 8:00 AM - 11:00 AM',
        'Tomorrow 12:00 PM - 3:00 PM',
        'Tomorrow 5:00 PM - 8:00 PM',
      ],
    },
    deliveryZones: {
      type: [String],
      default: ['Central Eco Zone', 'North Valley', 'Westside Gardens', 'Riverfront District'],
    },
    heroBannerHeadline: { type: String, default: 'Farm-fresh groceries with zero plastic waste.' },
    heroBannerSubtext: {
      type: String,
      default:
        'Directly harvested from regenerative local farms and delivered to your kitchen in reusable, compostable crates.',
    },
    dealHeadline: { type: String, default: 'Fresh Harvest Spotlight' },
    paymentMethods: {
      cod: { type: Boolean, default: true },
      stripeTest: { type: Boolean, default: true },
      razorpayTest: { type: Boolean, default: true },
      wallet: { type: Boolean, default: true },
    },
  },
  { timestamps: true }
);

export const StoreSettings =
  mongoose.models.StoreSettings || mongoose.model<IStoreSettings>('StoreSettings', StoreSettingsSchema);
