import mongoose from 'mongoose';

const orderSchema = new mongoose.Schema({
  orderNumber: { type: String, unique: true, required: true },
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  items: [{
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    name: String, image: String, variantName: String,
    price: { type: Number, required: true }, costPrice: { type: Number, min: 0 }, quantity: { type: Number, required: true }
  }],
  shippingAddress: {
    fullName: String, phone: String, line1: String, ward: String, district: String, city: String
  },
  subtotal: Number,
  discount: { type: Number, default: 0 },
  shippingFee: { type: Number, default: 0 },
  total: Number,
  couponCode: String,
  paymentMethod: { type: String, enum: ['COD','CARD','VNPAY','MOMO'], default: 'COD' },
  paymentStatus: { type: String, enum: ['pending','paid','failed','refunded'], default: 'pending' },
  status: { type: String, enum: ['pending','confirmed','processing','shipping','delivered','cancelled','returned','refunded'], default: 'pending' },
  statusHistory: [{ status: String, note: String, at: { type: Date, default: Date.now } }]
}, { timestamps: true });
export default mongoose.model('Order', orderSchema);
