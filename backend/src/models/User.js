import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  password: { type: String, required: true, select: false },
  role: { type: String, enum: ['user','customer','staff','manager','admin','super_admin'], default: 'user' },
  avatar: String,
  phone: String,
  addresses: [{ label: String, fullName: String, phone: String, line1: String, ward: String, district: String, city: String, isDefault: Boolean }],
  refreshTokens: [{ tokenHash: String, createdAt: Date }],
  blocked: { type: Boolean, default: false }
}, { timestamps: true });

userSchema.pre('save', async function(next) {
  if (!this.isModified('password')) return next();
  this.password = await bcrypt.hash(this.password, 12);
  next();
});
userSchema.methods.comparePassword = function(value) { return bcrypt.compare(value, this.password); };

export default mongoose.model('User', userSchema);
