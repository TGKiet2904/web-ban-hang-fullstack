import { Router } from 'express';
import { z } from 'zod';
import Feedback from '../models/Feedback.js';

const router = Router();

router.post('/', async (req, res) => {
  const data = z.object({
    name: z.string().trim().min(2).max(100),
    email: z.string().trim().email().max(254),
    subject: z.string().trim().min(3).max(160),
    message: z.string().trim().min(10).max(4000)
  }).parse(req.body);
  const feedback = await Feedback.create(data);
  res.status(201).json({ message: 'Cảm ơn bạn đã gửi phản hồi.', id: feedback._id });
});

export default router;
