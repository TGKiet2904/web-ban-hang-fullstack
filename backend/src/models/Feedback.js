import mongoose from 'mongoose';

const feedbackSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 100 },
  email: { type: String, required: true, lowercase: true, trim: true, maxlength: 254 },
  subject: { type: String, required: true, trim: true, maxlength: 160 },
  message: { type: String, required: true, trim: true, maxlength: 4000 },
  status: { type: String, enum: ['new', 'in_progress', 'responded'], default: 'new', index: true },
  adminNote: { type: String, default: '', maxlength: 4000 },
  respondedAt: Date
}, { timestamps: true });

export default mongoose.model('Feedback', feedbackSchema);
