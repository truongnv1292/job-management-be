/**
 * order-types.route.js — Routes Master data loại đơn & bảng giá coin
 */

import { Router } from 'express';
import * as orderTypesController from './order-types.controller.js';
import {
  orderTypeIdParamSchema,
  createOrderTypeSchema,
  updateOrderTypeSchema,
} from './order-types.validator.js';
import { validate } from '../../middlewares/validate.middleware.js';
import { authenticate, authorize } from '../../middlewares/auth.middleware.js';

const router = Router();

// Mọi user đã đăng nhập đều có thể xem danh sách loại đơn để tạo đơn
router.use(authenticate);

// GET /api/order-types
router.get('/', orderTypesController.getOrderTypes);

// GET /api/order-types/:id
router.get('/:id', validate(orderTypeIdParamSchema, 'params'), orderTypesController.getOrderTypeById);

// POST /api/order-types — Chỉ ADMIN
router.post('/', authorize('ADMIN'), validate(createOrderTypeSchema), orderTypesController.createOrderType);

// PUT hoặc PATCH /api/order-types/:id — Chỉ ADMIN
router.put(
  '/:id',
  authorize('ADMIN'),
  validate(orderTypeIdParamSchema, 'params'),
  validate(updateOrderTypeSchema),
  orderTypesController.updateOrderType
);
router.patch(
  '/:id',
  authorize('ADMIN'),
  validate(orderTypeIdParamSchema, 'params'),
  validate(updateOrderTypeSchema),
  orderTypesController.updateOrderType
);

// DELETE /api/order-types/:id — Chỉ ADMIN
router.delete('/:id', authorize('ADMIN'), validate(orderTypeIdParamSchema, 'params'), orderTypesController.deleteOrderType);

export default router;
