/**
 * scores.route.js — Routes nhật ký điểm Designer
 */

import { Router } from 'express';
import * as scoresController from './scores.controller.js';
import { scoreQuerySchema } from './scores.validator.js';
import { validate } from '../../middlewares/validate.middleware.js';
import { authenticate } from '../../middlewares/auth.middleware.js';

const router = Router();

router.use(authenticate);

// GET /api/scores — Lấy lịch sử điểm
router.get('/', validate(scoreQuerySchema, 'query'), scoresController.getScoreLogs);

export default router;
