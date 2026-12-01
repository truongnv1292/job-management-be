/**
 * order-types.controller.js — HTTP handlers cho OrderTypes
 */

import * as orderTypesService from './order-types.service.js';
import { success } from '../../utils/apiResponse.js';

export async function getOrderTypes(req, res, next) {
  try {
    const includeInactive = req.query.includeInactive === 'true' && req.user?.role === 'ADMIN';
    const list = await orderTypesService.getOrderTypes(includeInactive);
    return success(res, {
      data: list,
      message: 'Lấy danh sách loại đơn hàng thành công',
    });
  } catch (error) {
    next(error);
  }
}

export async function getOrderTypeById(req, res, next) {
  try {
    const item = await orderTypesService.getOrderTypeById(req.params.id);
    if (!item) {
      const error = new Error('Không tìm thấy loại đơn hàng');
      error.statusCode = 404;
      throw error;
    }
    return success(res, {
      data: item,
      message: 'Lấy loại đơn hàng thành công',
    });
  } catch (error) {
    next(error);
  }
}

export async function createOrderType(req, res, next) {
  try {
    const item = await orderTypesService.createOrderType(req.body);
    return success(res, {
      data: item,
      message: 'Tạo loại đơn hàng thành công',
      statusCode: 201,
    });
  } catch (error) {
    next(error);
  }
}

export async function updateOrderType(req, res, next) {
  try {
    const item = await orderTypesService.updateOrderType(req.params.id, req.body);
    return success(res, {
      data: item,
      message: 'Cập nhật loại đơn hàng thành công',
    });
  } catch (error) {
    next(error);
  }
}

export async function deleteOrderType(req, res, next) {
  try {
    const item = await orderTypesService.deleteOrderType(req.params.id);
    return success(res, {
      data: item,
      message: 'Xóa loại đơn hàng thành công',
    });
  } catch (error) {
    next(error);
  }
}
