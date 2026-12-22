import mongoose from 'mongoose';

const returnRequestSchema = new mongoose.Schema({
  order: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', required: true, unique: true },
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  type: { type: String, enum: ['return', 'refund'], required: true },
  reason: { type: String, required: true, trim: true, maxlength: 2000 },
  status: { type: String, enum: ['requested', 'approved', 'rejected', 'refunded'], default: 'requested', index: true },
  adminNote: { type: String, default: '', maxlength: 1000 },
  inventoryRestored: { type: Boolean, default: false },
  resolvedAt: Date
}, { timestamps: true });

export default mongoose.model('ReturnRequest', returnRequestSchema);
