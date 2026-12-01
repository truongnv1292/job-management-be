/**
 * topups.route.js — Routes nạp coin
 */

import { Router } from 'express';
import * as topupsController from './topups.controller.js';
import {
  topupIdParamSchema,
  createTopupSchema,
  reviewTopupSchema,
  topupQuerySchema,
} from './topups.validator.js';
import { validate } from '../../middlewares/validate.middleware.js';
import { authenticate, authorize } from '../../middlewares/auth.middleware.js';

const router = Router();

router.use(authenticate);

// GET /api/topups — Lấy danh sách (Admin xem tất cả, Customer xem của mình)
router.get('/', validate(topupQuerySchema, 'query'), topupsController.getTopups);

// GET /api/topups/:id — Lấy chi tiết phiếu nạp
router.get('/:id', validate(topupIdParamSchema, 'params'), topupsController.getTopupById);

// POST /api/topups — Tạo phiếu nạp (CUSTOMER hoặc ADMIN)
router.post('/', validate(createTopupSchema), topupsController.createTopup);

// PATCH /api/topups/:id/review — Duyệt hoặc từ chối phiếu nạp (Chỉ ADMIN)
router.patch(
  '/:id/review',
  authorize('ADMIN'),
  validate(topupIdParamSchema, 'params'),
  validate(reviewTopupSchema),
  topupsController.reviewTopup
);

export default router;
