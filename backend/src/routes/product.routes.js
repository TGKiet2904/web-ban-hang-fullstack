import { Router } from 'express';
import { z } from 'zod';
import Product from '../models/Product.js';
import Category from '../models/Category.js';
import Review from '../models/Review.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

const router = Router();

router.get('/', async (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 12));
  const filter = { active: true };
  if (req.query.category) filter.category = req.query.category;
  if (req.query.brand) filter.brand = req.query.brand;
  if (req.query.search) filter.name = { $regex: String(req.query.search).replace(/[.*+?^${}()|[\]\\]/g, '\\$&').slice(0, 100), $options: 'i' };
  if (req.query.onSale === 'true') filter.$expr = { $gt: ['$compareAtPrice', '$price'] };
  if (req.query.newest === 'true') {
    const since = new Date();
    since.setDate(since.getDate() - 30);
    filter.createdAt = { $gte: since };
  }
  if (req.query.available === 'true') filter.stock = { $gt: 0 };
  if (req.query.minPrice || req.query.maxPrice) filter.price = {};
  if (req.query.minPrice) filter.price.$gte = Number(req.query.minPrice);
  if (req.query.maxPrice) filter.price.$lte = Number(req.query.maxPrice);
  const sort = req.query.sort === 'price-asc' ? { price: 1 } : req.query.sort === 'price-desc' ? { price: -1 } : req.query.sort === 'popular' ? { sold: -1 } : { createdAt: -1 };
  const [products, total] = await Promise.all([Product.find(filter).populate('category','name slug').sort(sort).skip((page - 1) * limit).limit(limit), Product.countDocuments(filter)]);
  res.json({ items: products, page, pages: Math.ceil(total / limit), total });
});
router.get('/categories', async (req, res) => res.json(await Category.find({ active: true }).sort({ order: 1, name: 1 })));
router.get('/filters', async (req, res) => {
  const [brands, range] = await Promise.all([
    Product.distinct('brand', { active: true, brand: { $ne: '' } }),
    Product.aggregate([{ $match: { active: true } }, { $group: { _id: null, min: { $min: '$price' }, max: { $max: '$price' } } }])
  ]);
  res.json({ brands: brands.sort(), price: { min: range[0]?.min || 0, max: range[0]?.max || 5000000 } });
});
router.get('/:slug', async (req, res) => {
  const product = await Product.findOne({ slug: req.query.slug ? req.query.slug : req.params.slug, active: true }).populate('category','name slug');
  if (!product) return res.status(404).json({ message: 'Product not found' });
  const reviews = await Review.find({ product: product._id, status: 'approved' }).populate('user','name');
  res.json({ ...product.toObject(), reviews });
});
router.post('/', requireAuth, requireRole('admin'), async (req, res) => {
  const data = z.object({
    name: z.string().min(2), slug: z.string().min(2), description: z.string().optional(),
    brand: z.string().optional(), category: z.string().optional(), images: z.array(z.string()).optional(),
    price: z.number().nonnegative(), costPrice: z.number().nonnegative().optional(), compareAtPrice: z.number().nonnegative().optional(),
    stock: z.number().int().nonnegative().default(0), variants: z.array(z.object({
      sku: z.string().optional(), color: z.string().optional(), size: z.string().optional(),
      price: z.number().nonnegative().optional(), stock: z.number().int().nonnegative().default(0)
    })).optional(), featured: z.boolean().optional()
  }).parse(req.body);
  res.status(201).json(await Product.create(data));
});
router.patch('/:id', requireAuth, requireRole('admin'), async (req, res) => {
  const product = await Product.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
  if (!product) return res.status(404).json({ message: 'Product not found' });
  res.json(product);
});
router.delete('/:id', requireAuth, requireRole('admin'), async (req, res) => {
  const product = await Product.findByIdAndDelete(req.params.id);
  if (!product) return res.status(404).json({ message: 'Product not found' });
  res.json({ success: true });
});
router.post('/:id/reviews', requireAuth, async (req, res) => {
  const data = z.object({ rating: z.number().int().min(1).max(5), title: z.string().optional(), comment: z.string().optional() }).parse(req.body);
  const review = await Review.findOneAndUpdate({ product: req.params.id, user: req.user._id }, data, { new: true, upsert: true, runValidators: true });
  res.status(201).json(review);
});
export default router;
