/**
 * users.controller.js — HTTP handlers cho users CRUD
 */

import * as usersService from './users.service.js';
import { success } from '../../utils/apiResponse.js';

export async function getUsers(req, res, next) {
  try {
    const result = await usersService.getUsers(req.query);
    return success(res, {
      data: result,
      message: 'Lấy danh sách user thành công',
    });
  } catch (error) {
    next(error);
  }
}

export async function getUserById(req, res, next) {
  try {
    const user = await usersService.getUserById(req.params.id);

    if (!user) {
      const error = new Error('Không tìm thấy user');
      error.statusCode = 404;
      throw error;
    }

    return success(res, {
      data: user,
      message: 'Lấy user thành công',
    });
  } catch (error) {
    next(error);
  }
}

export async function createUser(req, res, next) {
  try {
    const user = await usersService.createUser(req.body);
    return success(res, {
      data: user,
      message: 'Tạo tài khoản thành công',
      statusCode: 201,
    });
  } catch (error) {
    next(error);
  }
}

export async function updateUser(req, res, next) {
  try {
    // Chỉ Admin mới được sửa user khác, hoặc user tự sửa profile cơ bản
    if (req.user.role !== 'ADMIN' && req.user.id !== req.params.id) {
      const error = new Error('Bạn không có quyền sửa tài khoản này');
      error.statusCode = 403;
      throw error;
    }

    // Nếu không phải ADMIN thì không được tự đổi role/coinBalance/qualityPoints
    const payload = { ...req.body };
    if (req.user.role !== 'ADMIN') {
      delete payload.role;
      delete payload.coinBalance;
      delete payload.qualityPoints;
      delete payload.isActive;
    }

    const user = await usersService.updateUser(req.params.id, payload);
    return success(res, {
      data: user,
      message: 'Cập nhật user thành công',
    });
  } catch (error) {
    next(error);
  }
}

export async function deleteUser(req, res, next) {
  try {
    const user = await usersService.deleteUser(req.params.id);
    return success(res, {
      data: user,
      message: 'Xóa user thành công',
    });
  } catch (error) {
    next(error);
  }
}

export async function uploadAvatar(req, res, next) {
  try {
    if (!req.file) {
      const error = new Error('Vui lòng gửi file ảnh qua field "avatar"');
      error.statusCode = 400;
      throw error;
    }

    const user = await usersService.uploadUserAvatar(
      req.params.id,
      req.file.buffer,
      req.file.mimetype
    );

    return success(res, {
      data: user,
      message: 'Upload avatar thành công',
    });
  } catch (error) {
    next(error);
  }
}
