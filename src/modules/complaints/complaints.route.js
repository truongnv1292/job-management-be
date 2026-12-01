/**
 * complaints.route.js — Routes khiếu nại điểm phạt
 */

import { Router } from 'express';
import * as complaintsController from './complaints.controller.js';
import {
  complaintIdParamSchema,
  createComplaintSchema,
  resolveComplaintSchema,
  complaintQuerySchema,
} from './complaints.validator.js';
import { validate } from '../../middlewares/validate.middleware.js';
import { authenticate, authorize } from '../../middlewares/auth.middleware.js';

const router = Router();

router.use(authenticate);

// GET /api/complaints — Danh sách khiếu nại
router.get('/', validate(complaintQuerySchema, 'query'), complaintsController.getComplaints);

// POST /api/complaints — Designer gửi khiếu nại
router.post(
  '/',
  authorize('ADMIN', 'DESIGNER'),
  validate(createComplaintSchema),
  complaintsController.createComplaint
);

// PATCH /api/complaints/:id/resolve — Admin giải quyết khiếu nại
router.patch(
  '/:id/resolve',
  authorize('ADMIN'),
  validate(complaintIdParamSchema, 'params'),
  validate(resolveComplaintSchema),
  complaintsController.resolveComplaint
);

export default router;
