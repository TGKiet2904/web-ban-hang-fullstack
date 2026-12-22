import { Router } from 'express';
import { z } from 'zod';
import mongoose from 'mongoose';
import Order from '../models/Order.js';
import Product from '../models/Product.js';
import User from '../models/User.js';
import Category from '../models/Category.js';
import Coupon from '../models/Coupon.js';
import Feedback from '../models/Feedback.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth, requireRole('admin'));

const periods = { '7d': 7, '30d': 30 };
function getSince(range) {
  const days = periods[range];
  if (!days) return null;
  const since = new Date();
  since.setDate(since.getDate() - days);
  return since;
}
function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
function csvCell(value) {
  let text = value == null ? '' : String(value);
  if (/^[\s]*[=+\-@]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}
function toCsv(rows, columns) {
  return [columns.map(csvCell).join(','), ...rows.map(row => columns.map(key => csvCell(row[key])).join(','))].join('\r\n');
}

router.get('/overview', async (req, res) => {
  const range = ['7d', '30d', 'all'].includes(req.query.range) ? req.query.range : '30d';
  const since = getSince(range);
  const dateFilter = since ? { createdAt: { $gte: since } } : {};
  const settledFilter = {
    ...dateFilter,
    status: { $nin: ['cancelled', 'refunded'] },
    $or: [{ status: 'delivered' }, { paymentStatus: 'paid' }]
  };
  const [revenueResult, orders, users, pendingFeedback, chart, recent, topSales] = await Promise.all([
    Order.aggregate([{ $match: settledFilter }, { $group: { _id: null, total: { $sum: '$total' } } }]),
    Order.countDocuments(dateFilter),
    User.countDocuments(dateFilter),
    Feedback.countDocuments({ status: { $in: ['new', 'in_progress'] }, ...(since ? { createdAt: { $gte: since } } : {}) }),
    Order.aggregate([
      { $match: settledFilter },
      { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } }, revenue: { $sum: '$total' }, orders: { $sum: 1 } } },
      { $sort: { _id: 1 } }
    ]),
    Order.find(dateFilter).sort({ createdAt: -1 }).limit(8).populate('user', 'name email'),
    Order.aggregate([
      { $match: settledFilter },
      { $unwind: '$items' },
      { $group: { _id: '$items.product', name: { $first: '$items.name' }, quantity: { $sum: '$items.quantity' }, revenue: { $sum: { $multiply: ['$items.price', '$items.quantity'] } } } },
      { $sort: { quantity: -1 } },
      { $limit: 5 }
    ])
  ]);
  res.json({ range, revenue: revenueResult[0]?.total || 0, orders, users, pendingFeedback, chart, recent, topProducts: topSales });
});

router.get('/orders/export.csv', async (req, res) => {
  const filter = {};
  if (req.query.status && req.query.status !== 'all') filter.status = req.query.status;
  const since = getSince(req.query.range);
  if (since) filter.createdAt = { $gte: since };
  const orders = await Order.find(filter).sort({ createdAt: -1 }).populate('user', 'name email').lean();
  const rows = orders.map(order => ({
    orderNumber: order.orderNumber,
    customer: order.user?.name,
    email: order.user?.email,
    status: order.status,
    paymentStatus: order.paymentStatus,
    subtotal: order.subtotal,
    discount: order.discount,
    shippingFee: order.shippingFee,
    total: order.total,
    createdAt: order.createdAt?.toISOString()
  }));
  res.type('text/csv; charset=utf-8');
  res.attachment('nova-shop-orders.csv');
  res.send(`\uFEFF${toCsv(rows, ['orderNumber', 'customer', 'email', 'status', 'paymentStatus', 'subtotal', 'discount', 'shippingFee', 'total', 'createdAt'])}`);
});

router.get('/orders', async (req, res) => {
  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
  const limit = Math.min(50, Math.max(1, Number.parseInt(req.query.limit, 10) || 10));
  const filter = {};
  if (req.query.status && req.query.status !== 'all') filter.status = req.query.status;
  if (req.query.search) {
    const regex = new RegExp(escapeRegex(String(req.query.search).slice(0, 100)), 'i');
    const matchingUsers = await User.find({ $or: [{ name: regex }, { email: regex }] }).select('_id').lean();
    filter.$or = [{ orderNumber: regex }, { user: { $in: matchingUsers.map(user => user._id) } }];
  }
  const [items, total] = await Promise.all([
    Order.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).populate('user', 'name email'),
    Order.countDocuments(filter)
  ]);
  res.json({ items, page, limit, total, pages: Math.ceil(total / limit) });
});

router.get('/orders/:id', async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ message: 'Order not found' });
  const order = await Order.findById(req.params.id).populate('user', 'name email phone');
  if (!order) return res.status(404).json({ message: 'Order not found' });
  res.json(order);
});

router.patch('/orders/:id/status', async (req, res) => {
  const data = z.object({ status: z.enum(['confirmed', 'processing', 'shipping', 'delivered', 'cancelled', 'returned', 'refunded']), note: z.string().trim().max(500).optional() }).parse(req.body);
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ message: 'Order not found' });
  const order = await Order.findById(req.params.id);
  if (!order) return res.status(404).json({ message: 'Order not found' });
  const transitions = {
    pending: ['confirmed', 'cancelled'],
    confirmed: ['processing', 'cancelled'],
    processing: ['shipping', 'cancelled'],
    shipping: ['delivered'],
    delivered: ['returned'],
    returned: ['refunded'],
    cancelled: [],
    refunded: []
  };
  if (!transitions[order.status]?.includes(data.status)) {
    return res.status(400).json({ message: `Không thể chuyển đơn từ ${order.status} sang ${data.status}.` });
  }
  if (data.status === 'cancelled') {
    await Product.bulkWrite(order.items.map(item => ({
      updateOne: { filter: { _id: item.product }, update: { $inc: { stock: item.quantity, sold: -item.quantity } } }
    })));
  }
  order.status = data.status;
  if (data.status === 'refunded') order.paymentStatus = 'refunded';
  order.statusHistory.push({ status: data.status, note: data.note || `Cập nhật bởi ${req.user.name || 'admin'}` });
  await order.save();
  res.json(order);
});

router.get('/users', async (req, res) => {
  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
  const limit = Math.min(50, Math.max(1, Number.parseInt(req.query.limit, 10) || 10));
  const filter = {};
  if (['admin', 'customer'].includes(req.query.role)) filter.role = req.query.role;
  if (['blocked', 'active'].includes(req.query.state)) filter.blocked = req.query.state === 'blocked';
  if (req.query.search) {
    const regex = new RegExp(escapeRegex(String(req.query.search).slice(0, 100)), 'i');
    filter.$or = [{ name: regex }, { email: regex }];
  }
  const [items, total] = await Promise.all([
    User.find(filter).select('name email role blocked createdAt').sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    User.countDocuments(filter)
  ]);
  const ids = items.map(user => user._id);
  const spending = await Order.aggregate([
    { $match: { user: { $in: ids }, status: { $nin: ['cancelled', 'refunded'] }, $or: [{ status: 'delivered' }, { paymentStatus: 'paid' }] } },
    { $group: { _id: '$user', orderCount: { $sum: 1 }, totalSpent: { $sum: '$total' } } }
  ]);
  const byUser = new Map(spending.map(item => [item._id.toString(), item]));
  res.json({
    items: items.map(user => ({ ...user, ...(byUser.get(user._id.toString()) || { orderCount: 0, totalSpent: 0 }) })),
    page, limit, total, pages: Math.ceil(total / limit)
  });
});

router.patch('/users/:id', async (req, res) => {
  const data = z.object({ role: z.enum(['admin', 'customer']).optional(), blocked: z.boolean().optional() }).refine(value => value.role !== undefined || value.blocked !== undefined, 'At least one field is required').parse(req.body);
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ message: 'User not found' });
  if (req.params.id.toLowerCase() === req.user._id.toString() && data.blocked === true) {
    return res.status(400).json({ message: 'Bạn không thể tự khóa tài khoản của mình.' });
  }
  const user = await User.findById(req.params.id);
  if (!user) return res.status(404).json({ message: 'User not found' });
  if (data.role !== undefined) user.role = data.role;
  if (data.blocked !== undefined) user.blocked = data.blocked;
  await user.save();
  res.json({ id: user._id, name: user.name, email: user.email, role: user.role, blocked: user.blocked });
});

router.get('/feedback', async (req, res) => {
  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
  const limit = Math.min(50, Math.max(1, Number.parseInt(req.query.limit, 10) || 10));
  const filter = {};
  if (['new', 'in_progress', 'responded'].includes(req.query.status)) filter.status = req.query.status;
  const [items, total] = await Promise.all([
    Feedback.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
    Feedback.countDocuments(filter)
  ]);
  res.json({ items, page, limit, total, pages: Math.ceil(total / limit) });
});

router.patch('/feedback/:id', async (req, res) => {
  const data = z.object({
    status: z.enum(['new', 'in_progress', 'responded']).optional(),
    adminNote: z.string().trim().max(4000).optional()
  }).refine(value => value.status !== undefined || value.adminNote !== undefined, 'At least one field is required').parse(req.body);
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ message: 'Feedback not found' });
  const feedback = await Feedback.findById(req.params.id);
  if (!feedback) return res.status(404).json({ message: 'Feedback not found' });
  if (data.status !== undefined) {
    feedback.status = data.status;
    feedback.respondedAt = data.status === 'responded' ? new Date() : undefined;
  }
  if (data.adminNote !== undefined) feedback.adminNote = data.adminNote;
  await feedback.save();
  res.json(feedback);
});

router.get('/products', async (req, res) => {
  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
  const limit = Math.min(50, Math.max(1, Number.parseInt(req.query.limit, 10) || 10));
  const filter = {};
  if (req.query.state === 'active') filter.active = true;
  if (req.query.state === 'hidden') filter.active = false;
  if (req.query.search) {
    const regex = new RegExp(escapeRegex(String(req.query.search).slice(0, 100)), 'i');
    filter.$or = [{ name: regex }, { slug: regex }, { brand: regex }];
  }
  const [items, total] = await Promise.all([
    Product.find(filter).populate('category', 'name').sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
    Product.countDocuments(filter)
  ]);
  res.json({ items, page, limit, total, pages: Math.ceil(total / limit) });
});

const productFields = z.object({
  name: z.string().trim().min(2).max(160),
  slug: z.string().trim().min(2).max(180).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  description: z.string().max(5000).optional(),
  brand: z.string().trim().max(100).optional(),
  category: z.string().optional(),
  images: z.array(z.string().url()).max(10).optional(),
  price: z.number().nonnegative(),
  compareAtPrice: z.number().nonnegative().optional(),
  stock: z.number().int().nonnegative(),
  active: z.boolean().optional()
});
router.post('/products', async (req, res) => {
  const data = productFields.parse(req.body);
  if (data.category && !mongoose.isValidObjectId(data.category)) return res.status(400).json({ message: 'Danh mục không hợp lệ.' });
  res.status(201).json(await Product.create(data));
});
router.patch('/products/:id', async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ message: 'Product not found' });
  const data = productFields.partial().parse(req.body);
  if (data.category && !mongoose.isValidObjectId(data.category)) return res.status(400).json({ message: 'Danh mục không hợp lệ.' });
  const product = await Product.findByIdAndUpdate(req.params.id, data, { new: true, runValidators: true }).populate('category', 'name');
  if (!product) return res.status(404).json({ message: 'Product not found' });
  res.json(product);
});
router.delete('/products/:id', async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ message: 'Product not found' });
  const product = await Product.findByIdAndUpdate(req.params.id, { active: false }, { new: true });
  if (!product) return res.status(404).json({ message: 'Product not found' });
  res.json({ message: 'Đã ẩn sản phẩm.', product });
});

router.get('/categories', async (req, res) => res.json(await Category.find().sort({ order: 1, name: 1 })));
router.post('/categories', async (req, res) => res.status(201).json(await Category.create(req.body)));
router.get('/coupons', async (req, res) => res.json(await Coupon.find().sort({ createdAt: -1 })));
router.post('/coupons', async (req, res) => res.status(201).json(await Coupon.create(req.body)));

export default router;
