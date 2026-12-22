import mongoose from 'mongoose';

const variantSchema = new mongoose.Schema({
  sku: String, name: String, color: String, size: String,
  price: Number, stock: { type: Number, default: 0 }, image: String
}, { _id: true });

const productSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  slug: { type: String, required: true, unique: true, lowercase: true },
  description: { type: String, default: '' },
  shortDescription: String,
  brand: { type: String, default: '' },
  category: { type: mongoose.Schema.Types.ObjectId, ref: 'Category' },
  images: [String],
  price: { type: Number, required: true, min: 0 },
  costPrice: { type: Number, min: 0 },
  compareAtPrice: { type: Number, min: 0 },
  stock: { type: Number, default: 0, min: 0 },
  variants: [variantSchema],
  rating: { type: Number, default: 0, min: 0, max: 5 },
  reviewCount: { type: Number, default: 0 },
  sold: { type: Number, default: 0 },
  featured: { type: Boolean, default: false },
  active: { type: Boolean, default: true },
  tags: [String]
}, { timestamps: true });

productSchema.index({ name: 'text', brand: 'text', description: 'text' });
export default mongoose.model('Product', productSchema);
