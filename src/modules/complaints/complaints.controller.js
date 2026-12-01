/**
 * complaints.controller.js — HTTP handlers cho Khiếu nại điểm
 */

import * as complaintsService from './complaints.service.js';
import { success } from '../../utils/apiResponse.js';

export async function createComplaint(req, res, next) {
  try {
    const item = await complaintsService.createComplaint(req.user.id, req.body);
    return success(res, {
      data: item,
      message: 'Gửi đơn khiếu nại thành công, vui lòng chờ Quản lý xem xét',
      statusCode: 201,
    });
  } catch (error) {
    next(error);
  }
}

export async function getComplaints(req, res, next) {
  try {
    const result = await complaintsService.getComplaints(req.query, req.user);
    return success(res, {
      data: result,
      message: 'Lấy danh sách khiếu nại thành công',
    });
  } catch (error) {
    next(error);
  }
}

export async function resolveComplaint(req, res, next) {
  try {
    const item = await complaintsService.resolveComplaint(req.params.id, req.user, req.body);
    const msg =
      req.body.status === 'ACCEPTED'
        ? 'Chấp thuận khiếu nại và đã hoàn +5 điểm cho Designer'
        : 'Đã từ chối khiếu nại';
    return success(res, {
      data: item,
      message: msg,
    });
  } catch (error) {
    next(error);
  }
}
