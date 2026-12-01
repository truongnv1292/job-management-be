/**
 * topups.controller.js — HTTP handlers cho Topup Requests
 */

import * as topupsService from './topups.service.js';
import { success } from '../../utils/apiResponse.js';

export async function createTopup(req, res, next) {
  try {
    const item = await topupsService.createTopupRequest(req.user.id, req.body);
    return success(res, {
      data: item,
      message: 'Gửi yêu cầu nạp coin thành công, vui lòng chờ Admin duyệt',
      statusCode: 201,
    });
  } catch (error) {
    next(error);
  }
}

export async function getTopups(req, res, next) {
  try {
    const result = await topupsService.getTopupRequests(req.query, req.user);
    return success(res, {
      data: result,
      message: 'Lấy danh sách phiếu nạp thành công',
    });
  } catch (error) {
    next(error);
  }
}

export async function getTopupById(req, res, next) {
  try {
    const item = await topupsService.getTopupById(req.params.id, req.user);
    if (!item) {
      const error = new Error('Không tìm thấy phiếu nạp');
      error.statusCode = 404;
      throw error;
    }
    return success(res, {
      data: item,
      message: 'Lấy chi tiết phiếu nạp thành công',
    });
  } catch (error) {
    next(error);
  }
}

export async function reviewTopup(req, res, next) {
  try {
    const item = await topupsService.reviewTopupRequest(req.params.id, req.user.id, req.body);
    return success(res, {
      data: item,
      message: req.body.status === 'APPROVED' ? 'Duyệt nạp coin thành công' : 'Từ chối nạp coin',
    });
  } catch (error) {
    next(error);
  }
}
