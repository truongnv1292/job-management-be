/**
 * auth.middleware.js — Xác thực JWT & Phân quyền RBAC (Role-based Access Control)
 * Gắn vào route cần đăng nhập và kiểm tra quyền (ADMIN, FULFILL, DESIGNER, CUSTOMER)
 */

import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { fail } from '../utils/apiResponse.js';

/**
 * Middleware xác thực JWT — gắn req.user nếu token hợp lệ
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 * @returns {void}
 */
export function authenticate(req, res, next) {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return fail(res, {
      message: 'Thiếu token xác thực. Gửi header: Authorization: Bearer <token>',
      statusCode: 401,
    });
  }

  const token = authHeader.split(' ')[1];

  try {
    const payload = jwt.verify(token, env.JWT_SECRET);
    req.user = payload; // { id, username, email, role }
    next();
  } catch (error) {
    const message =
      error.name === 'TokenExpiredError'
        ? 'Token đã hết hạn, vui lòng đăng nhập lại'
        : 'Token không hợp lệ';

    return fail(res, { message, statusCode: 401 });
  }
}

/**
 * Middleware phân quyền theo vai trò (RBAC)
 * @param  {...string} allowedRoles Danh sách các role được phép (vd: 'ADMIN', 'FULFILL')
 */
export function authorize(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user || !req.user.role) {
      return fail(res, {
        message: 'Chưa xác thực người dùng',
        statusCode: 401,
      });
    }

    if (!allowedRoles.includes(req.user.role)) {
      return fail(res, {
        message: `Bạn không có quyền thực hiện hành động này. Yêu cầu quyền: ${allowedRoles.join(', ')}`,
        statusCode: 403,
      });
    }

    next();
  };
}
