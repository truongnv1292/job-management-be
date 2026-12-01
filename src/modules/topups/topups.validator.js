/**
 * topups.validator.js — Validate phiếu nạp coin
 */

import { z } from 'zod';

export const topupIdParamSchema = z.object({
  id: z.string().min(1, 'ID phiếu nạp không hợp lệ'),
});

export const createTopupSchema = z.object({
  amount: z.number({ required_error: 'Số coin nạp là bắt buộc' }).int().positive('Số coin nạp phải lớn hơn 0'),
  proofImageUrl: z
    .string()
    .url('Link ảnh bill chuyển khoản không hợp lệ')
    .optional()
    .nullable()
    .or(z.literal('')),
  note: z.string().optional(),
});

export const reviewTopupSchema = z.object({
  status: z.enum(['APPROVED', 'REJECTED'], { required_error: 'Trạng thái duyệt phải là APPROVED hoặc REJECTED' }),
  adminNote: z.string().optional(),
});

export const topupQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(50),
  status: z.enum(['PENDING', 'APPROVED', 'REJECTED']).optional(),
  userId: z.string().optional(),
});
