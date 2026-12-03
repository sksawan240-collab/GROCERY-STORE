import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface IInventoryLog extends Document {
  product: Types.ObjectId;
  type: 'stock_in' | 'stock_out' | 'wastage' | 'restock_request' | 'order_deduct';
  quantity: number;
  reason: string;
  status: 'completed' | 'pending' | 'approved';
  performedBy: Types.ObjectId;
  performedByName: string;
  createdAt: Date;
}

const InventoryLogSchema = new Schema<IInventoryLog>(
  {
    product: { type: Schema.Types.ObjectId, ref: 'Product', required: true, index: true },
    type: {
      type: String,
      enum: ['stock_in', 'stock_out', 'wastage', 'restock_request', 'order_deduct'],
      required: true,
    },
    quantity: { type: Number, required: true, min: 1 },
    reason: { type: String, default: '' },
    status: { type: String, enum: ['completed', 'pending', 'approved'], default: 'completed' },
    performedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    performedByName: { type: String, required: true },
  },
  { timestamps: true }
);

export const InventoryLog =
  mongoose.models.InventoryLog || mongoose.model<IInventoryLog>('InventoryLog', InventoryLogSchema);
