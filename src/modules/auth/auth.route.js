/**
 * auth.route.js — Định nghĩa routes cho module auth
 */

import { Router } from 'express';
import * as authController from './auth.controller.js';
import { registerSchema, loginSchema, changePasswordSchema } from './auth.validator.js';
import { validate } from '../../middlewares/validate.middleware.js';
import { authenticate } from '../../middlewares/auth.middleware.js';

const router = Router();

// POST /api/auth/register — Đăng ký tài khoản
router.post('/register', validate(registerSchema), authController.register);

// POST /api/auth/login — Đăng nhập (bằng username hoặc email)
router.post('/login', validate(loginSchema), authController.login);

// GET /api/auth/me — Lấy thông tin tài khoản hiện tại
router.get('/me', authenticate, authController.getMe);

// POST /api/auth/change-password — Đổi mật khẩu
router.post('/change-password', authenticate, validate(changePasswordSchema), authController.changePassword);

export default router;
