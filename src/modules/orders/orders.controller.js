/**
 * orders.controller.js — HTTP handlers cho Đơn hàng & Trao đổi
 */

import * as ordersService from './orders.service.js';
import { success } from '../../utils/apiResponse.js';

export async function createOrder(req, res, next) {
  try {
    const order = await ordersService.createOrder(req.user, req.body);
    return success(res, {
      data: order,
      message: 'Tạo đơn hàng thành công',
      statusCode: 201,
    });
  } catch (error) {
    next(error);
  }
}

export async function getOrders(req, res, next) {
  try {
    const result = await ordersService.getOrders(req.query, req.user);
    return success(res, {
      data: result,
      message: 'Lấy danh sách đơn hàng thành công',
    });
  } catch (error) {
    next(error);
  }
}

export async function getOrderById(req, res, next) {
  try {
    const order = await ordersService.getOrderById(req.params.id, req.user);
    if (!order) {
      const error = new Error('Không tìm thấy đơn hàng');
      error.statusCode = 404;
      throw error;
    }
    return success(res, {
      data: order,
      message: 'Lấy chi tiết đơn hàng thành công',
    });
  } catch (error) {
    next(error);
  }
}

export async function updateOrder(req, res, next) {
  try {
    const order = await ordersService.updateOrder(req.params.id, req.user, req.body);
    return success(res, {
      data: order,
      message: 'Cập nhật đơn hàng thành công',
    });
  } catch (error) {
    next(error);
  }
}

export async function deleteOrder(req, res, next) {
  try {
    const order = await ordersService.deleteOrder(req.params.id);
    return success(res, {
      data: order,
      message: 'Xóa đơn hàng thành công',
    });
  } catch (error) {
    next(error);
  }
}

export async function assignOrder(req, res, next) {
  try {
    const order = await ordersService.assignOrder(req.params.id, req.user, req.body);
    return success(res, {
      data: order,
      message: 'Phân chia đơn hàng cho Designer thành công',
    });
  } catch (error) {
    next(error);
  }
}

export async function submitDeliverable(req, res, next) {
  try {
    const order = await ordersService.submitDeliverable(req.params.id, req.user, req.body);
    return success(res, {
      data: order,
      message: 'Nộp bài thiết kế thành công, chuyển chờ Fulfill duyệt',
    });
  } catch (error) {
    next(error);
  }
}

export async function reviewQC(req, res, next) {
  try {
    const order = await ordersService.reviewQC(req.params.id, req.user, req.body);
    const msg =
      req.body.action === 'APPROVE'
        ? 'Duyệt QC đạt, đã chuyển cho Khách hàng kiểm duyệt'
        : 'Đã trả yêu cầu sửa nội bộ cho Designer';
    return success(res, {
      data: order,
      message: msg,
    });
  } catch (error) {
    next(error);
  }
}

export async function customerReview(req, res, next) {
  try {
    const order = await ordersService.customerReview(req.params.id, req.user, req.body);
    const msg =
      req.body.action === 'APPROVE'
        ? 'Nghiệm thu đơn hàng thành công! Đơn hàng hoàn thành.'
        : 'Đã gửi yêu cầu chỉnh sửa cho đội ngũ thiết kế';
    return success(res, {
      data: order,
      message: msg,
    });
  } catch (error) {
    next(error);
  }
}

export async function updateOrderStatus(req, res, next) {
  try {
    const order = await ordersService.updateOrderStatus(req.params.id, req.user, req.body);
    return success(res, {
      data: order,
      message: 'Cập nhật trạng thái đơn hàng thành công',
    });
  } catch (error) {
    next(error);
  }
}

export async function addComment(req, res, next) {
  try {
    const comment = await ordersService.addComment(req.params.id, req.user, req.body);
    return success(res, {
      data: comment,
      message: 'Gửi bình luận thành công',
      statusCode: 201,
    });
  } catch (error) {
    next(error);
  }
}
