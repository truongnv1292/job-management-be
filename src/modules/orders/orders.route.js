/**
 * orders.route.js — Routes quản lý vòng đời đơn hàng & bình luận
 */

import { Router } from 'express';
import * as ordersController from './orders.controller.js';
import {
  orderIdParamSchema,
  createOrderSchema,
  updateOrderSchema,
  assignOrderSchema,
  submitDeliverableSchema,
  qcReviewSchema,
  customerReviewSchema,
  updateOrderStatusSchema,
  orderQuerySchema,
  addCommentSchema,
} from './orders.validator.js';
import { validate } from '../../middlewares/validate.middleware.js';
import { authenticate, authorize } from '../../middlewares/auth.middleware.js';

const router = Router();

router.use(authenticate);

// GET /api/orders — Danh sách đơn hàng (phân quyền tự động theo vai trò)
router.get('/', validate(orderQuerySchema, 'query'), ordersController.getOrders);

// GET /api/orders/:id — Chi tiết đơn hàng
router.get('/:id', validate(orderIdParamSchema, 'params'), ordersController.getOrderById);

// POST /api/orders — Tạo đơn hàng mới (Customer bị trừ coin; Admin/Fulfill tạo trực tiếp)
router.post('/', validate(createOrderSchema), ordersController.createOrder);

// PATCH hoặc PUT /api/orders/:id — Chỉnh sửa thông tin đơn hàng
router.patch(
  '/:id',
  validate(orderIdParamSchema, 'params'),
  validate(updateOrderSchema),
  ordersController.updateOrder
);
router.put(
  '/:id',
  validate(orderIdParamSchema, 'params'),
  validate(updateOrderSchema),
  ordersController.updateOrder
);

// DELETE /api/orders/:id — Xóa đơn hàng (Chỉ ADMIN)
router.delete('/:id', authorize('ADMIN'), validate(orderIdParamSchema, 'params'), ordersController.deleteOrder);

// PATCH /api/orders/:id/assign — Fulfill chia đơn cho Designer
router.patch(
  '/:id/assign',
  authorize('ADMIN', 'FULFILL'),
  validate(orderIdParamSchema, 'params'),
  validate(assignOrderSchema),
  ordersController.assignOrder
);

// PATCH /api/orders/:id/submit — Designer nộp bài
router.patch(
  '/:id/submit',
  authorize('ADMIN', 'FULFILL', 'DESIGNER'),
  validate(orderIdParamSchema, 'params'),
  validate(submitDeliverableSchema),
  ordersController.submitDeliverable
);

// PATCH /api/orders/:id/qc-review — Fulfill QC duyệt hoặc trả fix nội bộ
router.patch(
  '/:id/qc-review',
  authorize('ADMIN', 'FULFILL'),
  validate(orderIdParamSchema, 'params'),
  validate(qcReviewSchema),
  ordersController.reviewQC
);

// PATCH /api/orders/:id/customer-review — Khách hàng nghiệm thu hoặc yêu cầu sửa
router.patch(
  '/:id/customer-review',
  authorize('ADMIN', 'CUSTOMER'),
  validate(orderIdParamSchema, 'params'),
  validate(customerReviewSchema),
  ordersController.customerReview
);

// PATCH /api/orders/:id/status — Đổi trạng thái thủ công (Admin, Fulfill; CANCELLED tự hoàn coin)
router.patch(
  '/:id/status',
  authorize('ADMIN', 'FULFILL'),
  validate(orderIdParamSchema, 'params'),
  validate(updateOrderStatusSchema),
  ordersController.updateOrderStatus
);

// POST /api/orders/:id/comments — Thêm bình luận / ghi chú vào đơn hàng
router.post(
  '/:id/comments',
  validate(orderIdParamSchema, 'params'),
  validate(addCommentSchema),
  ordersController.addComment
);

export default router;
