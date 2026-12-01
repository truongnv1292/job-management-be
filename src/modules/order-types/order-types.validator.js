/**
 * order-types.validator.js — Validate dữ liệu Master Data loại đơn hàng & giá coin
 */

import { z } from 'zod';

export const orderTypeIdParamSchema = z.object({
  id: z.string().min(1, 'ID loại đơn không hợp lệ'),
});

export const createOrderTypeSchema = z.object({
  name: z.string({ required_error: 'Tên loại đơn là bắt buộc' }).trim().min(1),
  code: z.string({ required_error: 'Mã code loại đơn là bắt buộc' }).trim().toUpperCase().min(1),
  coinCost: z.number({ required_error: 'Số coin là bắt buộc' }).int().min(0, 'Số coin không được âm'),
  description: z.string().optional(),
  isActive: z.boolean().optional().default(true),
});

export const updateOrderTypeSchema = z.object({
  name: z.string().trim().min(1).optional(),
  code: z.string().trim().toUpperCase().min(1).optional(),
  coinCost: z.number().int().min(0).optional(),
  description: z.string().optional().nullable(),
  isActive: z.boolean().optional(),
});
