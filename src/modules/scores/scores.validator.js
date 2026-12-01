/**
 * scores.validator.js — Validate truy vấn lịch sử điểm chất lượng
 */

import { z } from 'zod';

export const scoreQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(50),
  userId: z.string().optional(),
  orderId: z.string().optional(),
});
