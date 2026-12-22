import { Router } from 'express';
import { z } from 'zod';
import mongoose from 'mongoose';
import Order from '../models/Order.js';
import Cart from '../models/Cart.js';
import Product from '../models/Product.js';
import Coupon from '../models/Coupon.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

const router = Router();
router.get('/', requireAuth, async (req, res) => {
  const orders = await Order.find({ user: req.user._id }).sort({ createdAt: -1 }).populate('items.product','name slug');
  res.json(orders);
});
router.post('/', requireAuth, async (req, res) => {
  const data = z.object({
    address: z.object({ fullName: z.string(), phone: z.string(), line1: z.string(), ward: z.string(), district: z.string(), city: z.string() }),
    paymentMethod: z.enum(['COD','CARD','VNPAY','MOMO']).default('COD'),
    couponCode: z.string().optional()
  }).parse(req.body);
  const cart = await Cart.findOne({ user: req.user._id }).populate('items.product');
  if (!cart || !cart.items.length) return res.status(400).json({ message: 'Cart is empty' });

  let subtotal = 0;
  const items = [];
  for (const item of cart.items) {
    const product = await Product.findOneAndUpdate(
      { _id: item.product._id, stock: { $gte: item.quantity }, active: true },
      { $inc: { stock: -item.quantity, sold: item.quantity } },
      { new: true }
    );
    if (!product) return res.status(409).json({ message: 'Inventory changed; please review your cart' });
    subtotal += product.price * item.quantity;
    items.push({ product: product._id, name: product.name, image: product.images?.[0], price: product.price, quantity: item.quantity });
  }

  let discount = 0;
  let couponCode;
  if (data.couponCode) {
    const coupon = await Coupon.findOne({ code: data.couponCode.toUpperCase(), active: true });
    const valid = coupon && (!coupon.startsAt || coupon.startsAt <= new Date()) && (!coupon.expiresAt || coupon.expiresAt >= new Date()) && subtotal >= coupon.minimumOrder && (!coupon.usageLimit || coupon.usedCount < coupon.usageLimit);
    if (!valid) return res.status(400).json({ message: 'Coupon is invalid or ineligible' });
    discount = coupon.type === 'percent' ? Math.round(subtotal * coupon.value / 100) : coupon.value;
    discount = Math.min(discount, subtotal);
    couponCode = coupon.code;
    coupon.usedCount += 1;
    await coupon.save();
  }
  const shippingFee = subtotal >= 500000 ? 0 : 30000;
  const order = await Order.create({
    orderNumber: `WBH-${Date.now()}-${Math.random().toString(36).slice(2, 7).toUpperCase()}`,
    user: req.user._id, items, shippingAddress: data.address, subtotal, discount,
    shippingFee, total: Math.max(0, subtotal - discount + shippingFee),
    couponCode, paymentMethod: data.paymentMethod,
    statusHistory: [{ status: 'pending', note: 'Order created' }]
  });
  cart.items = [];
  await cart.save();
  res.status(201).json(order);
});
router.get('/:id', requireAuth, async (req, res) => {
  const order = await Order.findOne({ _id: req.params.id, user: req.user._id }).populate('items.product','name slug');
  if (!order) return res.status(404).json({ message: 'Order not found' });
  res.json(order);
});
router.patch('/:id/cancel', requireAuth, async (req, res) => {
  const order = await Order.findOne({ _id: req.params.id, user: req.user._id });
  if (!order) return res.status(404).json({ message: 'Order not found' });
  if (!['pending','confirmed'].includes(order.status)) return res.status(400).json({ message: 'This order can no longer be cancelled' });
  for (const item of order.items) await Product.updateOne({ _id: item.product }, { $inc: { stock: item.quantity, sold: -item.quantity } });
  order.status = 'cancelled';
  order.statusHistory.push({ status: 'cancelled', note: 'Cancelled by customer' });
  await order.save();
  res.json(order);
});
export default router;
