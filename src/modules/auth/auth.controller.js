/**
 * auth.controller.js — Nhận HTTP request, gọi auth.service, trả response
 */

import * as authService from './auth.service.js';
import { success } from '../../utils/apiResponse.js';

export async function register(req, res, next) {
  try {
    const result = await authService.register(req.body);
    return success(res, {
      data: result,
      message: 'Đăng ký thành công',
      statusCode: 201,
    });
  } catch (error) {
    next(error);
  }
}

export async function login(req, res, next) {
  try {
    const result = await authService.login(req.body);
    return success(res, {
      data: result,
      message: 'Đăng nhập thành công',
    });
  } catch (error) {
    next(error);
  }
}

export async function getMe(req, res, next) {
  try {
    const user = await authService.getProfile(req.user.id);

    if (!user) {
      const error = new Error('User không tồn tại');
      error.statusCode = 404;
      throw error;
    }

    return success(res, {
      data: user,
      message: 'Lấy profile thành công',
    });
  } catch (error) {
    next(error);
  }
}

export async function changePassword(req, res, next) {
  try {
    const result = await authService.changePassword(req.user.id, req.body);
    return success(res, {
      data: result,
      message: 'Đổi mật khẩu thành công',
    });
  } catch (error) {
    next(error);
  }
}
