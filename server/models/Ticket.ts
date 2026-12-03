import mongoose, { Schema, type Document, type Types } from 'mongoose';
import type { UserRole } from '../utils/businessLogic';

export interface ITicket extends Document {
  ticketNumber: string;
  user: Types.ObjectId;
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
    createdAt: Date;
  }>;
  createdAt: Date;
  updatedAt: Date;
}

const TicketSchema = new Schema<ITicket>(
  {
    ticketNumber: { type: String, required: true, unique: true },
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    userName: { type: String, required: true },
    userEmail: { type: String, required: true },
    subject: { type: String, required: true, maxlength: 140 },
    category: { type: String, default: 'Order Issue' },
    message: { type: String, required: true, maxlength: 2000 },
    status: { type: String, enum: ['Open', 'In Progress', 'Resolved'], default: 'Open' },
    priority: { type: String, enum: ['Low', 'Medium', 'High'], default: 'Medium' },
    replies: [
      {
        senderName: { type: String, required: true },
        senderRole: { type: String, enum: ['admin', 'store_manager', 'customer'], required: true },
        message: { type: String, required: true },
        createdAt: { type: Date, default: Date.now },
      },
    ],
  },
  { timestamps: true }
);

export const Ticket = mongoose.models.Ticket || mongoose.model<ITicket>('Ticket', TicketSchema);
