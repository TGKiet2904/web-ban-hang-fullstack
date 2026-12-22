import { Router } from 'express';
import { z } from 'zod';
import mongoose from 'mongoose';
import Order from '../models/Order.js';
import Cart from '../models/Cart.js';
import Product from '../models/Product.js';
import Coupon from '../models/Coupon.js';
import ReturnRequest from '../models/ReturnRequest.js';
import InventoryLog from '../models/InventoryLog.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

const router = Router();
router.get('/', requireAuth, async (req, res) => {
  const orders = await Order.find({ user: req.user._id }).sort({ createdAt: -1 }).populate('items.product','name slug');
  const returns = await ReturnRequest.find({ order: { $in: orders.map(order => order._id) } }).lean();
  const byOrder = new Map(returns.map(request => [request.order.toString(), request]));
  res.json(orders.map(order => ({ ...order.toObject(), returnRequest: byOrder.get(order._id.toString()) || null })));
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
    await InventoryLog.create({
      product: product._id, actor: req.user._id, change: -item.quantity,
      before: product.stock + item.quantity, after: product.stock, reason: 'Stock deducted for checkout'
    });
    subtotal += product.price * item.quantity;
    items.push({ product: product._id, name: product.name, image: product.images?.[0], price: product.price, costPrice: product.costPrice, quantity: item.quantity });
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
  for (const item of order.items) {
    const product = await Product.findByIdAndUpdate(item.product, { $inc: { stock: item.quantity, sold: -item.quantity } }, { new: true });
    if (product) await InventoryLog.create({
      product: product._id, actor: req.user._id, change: item.quantity,
      before: product.stock - item.quantity, after: product.stock, reason: `Restock for cancelled order ${order.orderNumber}`
    });
  }
  order.status = 'cancelled';
  order.statusHistory.push({ status: 'cancelled', note: 'Cancelled by customer' });
  await order.save();
  res.json(order);
});
router.post('/:id/returns', requireAuth, async (req, res) => {
  const data = z.object({
    type: z.enum(['return', 'refund']),
    reason: z.string().trim().min(10).max(2000)
  }).parse(req.body);
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ message: 'Order not found' });
  const order = await Order.findOne({ _id: req.params.id, user: req.user._id });
  if (!order) return res.status(404).json({ message: 'Order not found' });
  const eligible = data.type === 'return'
    ? order.status === 'delivered'
    : order.status === 'returned' && order.paymentStatus === 'paid';
  if (!eligible) return res.status(400).json({ message: data.type === 'return' ? 'Chỉ có thể yêu cầu trả hàng sau khi đơn đã giao.' : 'Yêu cầu hoàn tiền chỉ áp dụng cho đơn đã trả hàng và thanh toán.' });
  const existing = await ReturnRequest.findOne({ order: order._id });
  if (existing) {
    if (data.type === 'refund' && existing.type === 'return' && existing.status === 'approved' && order.status === 'returned') {
      existing.type = 'refund';
      existing.status = 'requested';
      existing.reason = data.reason;
      existing.resolvedAt = undefined;
      await existing.save();
      return res.status(201).json(existing);
    }
    return res.status(409).json({ message: 'Đơn hàng đã có yêu cầu trả/hoàn tiền.' });
  }
  const request = await ReturnRequest.create({ order: order._id, user: req.user._id, ...data });
  res.status(201).json(request);
});
export default router;
