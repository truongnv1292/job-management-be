/**
 * users.route.js — Routes CRUD user
 */

import { Router } from 'express';
import * as usersController from './users.controller.js';
import {
  userIdParamSchema,
  userQuerySchema,
  createUserSchema,
  updateUserSchema,
} from './users.validator.js';
import { validate } from '../../middlewares/validate.middleware.js';
import { authenticate, authorize } from '../../middlewares/auth.middleware.js';
import { uploadAvatar } from '../../middlewares/upload.middleware.js';

const router = Router();

// Mọi route trong module users đều yêu cầu đăng nhập
router.use(authenticate);

// GET /api/users — Lấy danh sách users (hỗ trợ filter role, search, status)
router.get('/', validate(userQuerySchema, 'query'), usersController.getUsers);

// GET /api/users/:id — Lấy chi tiết user
router.get('/:id', validate(userIdParamSchema, 'params'), usersController.getUserById);

// POST /api/users — Tạo user mới (chỉ Admin)
router.post('/', authorize('ADMIN'), validate(createUserSchema), usersController.createUser);

// PUT hoặc PATCH /api/users/:id — Cập nhật user
router.put(
  '/:id',
  validate(userIdParamSchema, 'params'),
  validate(updateUserSchema),
  usersController.updateUser
);
router.patch(
  '/:id',
  validate(userIdParamSchema, 'params'),
  validate(updateUserSchema),
  usersController.updateUser
);

// DELETE /api/users/:id — Xóa user (chỉ Admin)
router.delete('/:id', authorize('ADMIN'), validate(userIdParamSchema, 'params'), usersController.deleteUser);

// POST /api/users/:id/avatar — Upload avatar
router.post(
  '/:id/avatar',
  validate(userIdParamSchema, 'params'),
  uploadAvatar,
  usersController.uploadAvatar
);

export default router;
