import { Router } from 'express';
import { z } from 'zod';
import Cart from '../models/Cart.js';
import Product from '../models/Product.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();
async function populatedCart(req) {
  const cart = await Cart.findOne({ user: req.user._id }).populate('items.product');
  return cart || await Cart.create({ user: req.user._id, items: [] });
}
router.get('/', requireAuth, async (req, res) => res.json(await populatedCart(req)));
router.put('/', requireAuth, async (req, res) => {
  const data = z.object({ items: z.array(z.object({ product: z.string(), variant: z.string().nullable().optional(), quantity: z.number().int().min(1).max(99) })) }).parse(req.body);
  const ids = data.items.map(item => item.product);
  const products = await Product.find({ _id: { $in: ids }, active: true });
  if (products.length !== ids.length) return res.status(400).json({ message: 'One or more products are unavailable' });
  for (const item of data.items) {
    const product = products.find(p => p._id.toString() === item.product);
    if (product.stock < item.quantity) return res.status(400).json({ message: `${product.name} has only ${product.stock} in stock` });
  }
  let cart = await Cart.findOne({ user: req.user._id });
  if (!cart) cart = await Cart.create({ user: req.user._id, items: [] });
  cart.items = data.items;
  await cart.save();
  res.json(await cart.populate('items.product'));
});
router.delete('/:productId', requireAuth, async (req, res) => {
  const cart = await populatedCart(req);
  cart.items = cart.items.filter(item => item.product._id?.toString() !== req.params.productId && item.product.toString() !== req.params.productId);
  await cart.save();
  res.json(await cart.populate('items.product'));
});
export default router;
