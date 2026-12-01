/**
 * scores.controller.js — HTTP handlers cho ScoreLogs
 */

import * as scoresService from './scores.service.js';
import { success } from '../../utils/apiResponse.js';

export async function getScoreLogs(req, res, next) {
  try {
    const result = await scoresService.getScoreLogs(req.query, req.user);
    return success(res, {
      data: result,
      message: 'Lấy danh sách nhật ký điểm thành công',
    });
  } catch (error) {
    next(error);
  }
}
