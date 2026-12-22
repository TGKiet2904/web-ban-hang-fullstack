import { Router } from 'express';
import { z } from 'zod';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import { requireAuth, signAccess, signRefresh } from '../middleware/auth.js';

const router = Router();
const registerSchema = z.object({
  name: z.string().min(2).max(80),
  email: z.string().email(),
  password: z.string().min(8).max(72)
});
router.post('/register', async (req, res) => {
  const data = registerSchema.parse(req.body);
  const exists = await User.findOne({ email: data.email });
  if (exists) return res.status(409).json({ message: 'Email already registered' });
  const user = await User.create({ ...data, role: 'user' });
  const accessToken = signAccess(user);
  const refreshToken = signRefresh(user);
  res.status(201).json({ user: { id: user._id, name: user.name, email: user.email, role: user.role }, accessToken, refreshToken });
});
router.post('/login', async (req, res) => {
  const data = z.object({ email: z.string().email(), password: z.string() }).parse(req.body);
  const user = await User.findOne({ email: data.email }).select('+password');
  if (!user || user.blocked || !(await user.comparePassword(data.password))) return res.status(401).json({ message: 'Invalid email or password' });
  res.json({ user: { id: user._id, name: user.name, email: user.email, role: user.role }, accessToken: signAccess(user), refreshToken: signRefresh(user) });
});
router.post('/refresh', async (req, res) => {
  const token = req.body.refreshToken;
  if (!token) return res.status(401).json({ message: 'Refresh token required' });
  let payload;
  try { payload = jwt.verify(token, process.env.JWT_REFRESH_SECRET); } catch { return res.status(401).json({ message: 'Invalid refresh token' }); }
  const user = await User.findById(payload.sub);
  if (!user || user.blocked) return res.status(401).json({ message: 'Account unavailable' });
  res.json({ accessToken: signAccess(user), refreshToken: signRefresh(user) });
});
router.get('/me', requireAuth, (req, res) => {
  res.json({ id: req.user._id, name: req.user.name, email: req.user.email, role: req.user.role, addresses: req.user.addresses });
});
router.patch('/me', requireAuth, async (req, res) => {
  const data = z.object({ name: z.string().min(2).optional(), phone: z.string().optional(), avatar: z.string().optional() }).parse(req.body);
  Object.assign(req.user, data);
  await req.user.save();
  res.json({ id: req.user._id, name: req.user.name, email: req.user.email, role: req.user.role, phone: req.user.phone });
});
router.post('/logout', (req, res) => res.json({ success: true }));
export default router;
