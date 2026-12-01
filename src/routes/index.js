/**
 * routes/index.js — Gom tất cả module routes vào Router chính
 * app.js mount router này tại prefix /api
 */

import { Router } from 'express';
import { env } from '../config/env.js';
import authRoute from '../modules/auth/auth.route.js';
import usersRoute from '../modules/users/users.route.js';
import orderTypesRoute from '../modules/order-types/order-types.route.js';
import ordersRoute from '../modules/orders/orders.route.js';
import topupsRoute from '../modules/topups/topups.route.js';
import scoresRoute from '../modules/scores/scores.route.js';
import complaintsRoute from '../modules/complaints/complaints.route.js';
import uploadRoute from '../modules/upload/upload.route.js';

const router = Router();

// Health check — dùng để verify server đang chạy (monitoring, Vercel ping)
router.get('/health', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'Server đang hoạt động',
    data: {
      appEnv: env.APP_ENV,
      nodeEnv: env.NODE_ENV,
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
    },
  });
});

// Mount module routes
router.use('/auth', authRoute);
router.use('/users', usersRoute);
router.use('/order-types', orderTypesRoute);
router.use('/orders', ordersRoute);
router.use('/topups', topupsRoute);
router.use('/scores', scoresRoute);
router.use('/complaints', complaintsRoute);
router.use('/upload', uploadRoute);

export default router;
