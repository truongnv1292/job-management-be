/**
 * complaints.validator.js — Validate khiếu nại điểm phạt
 */

import { z } from 'zod';

export const complaintIdParamSchema = z.object({
  id: z.string().min(1, 'ID khiếu nại không hợp lệ'),
});

export const createComplaintSchema = z.object({
  scoreLogId: z.string({ required_error: 'ID điểm phạt cần khiếu nại là bắt buộc' }).min(1),
  content: z.string({ required_error: 'Nội dung khiếu nại là bắt buộc' }).trim().min(5, 'Nội dung tối thiểu 5 ký tự'),
});

export const resolveComplaintSchema = z.object({
  status: z.enum(['ACCEPTED', 'REJECTED'], { required_error: 'Kết quả giải quyết phải là ACCEPTED hoặc REJECTED' }),
  resolvedResponse: z.string().optional(),
});

export const complaintQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(50),
  status: z.enum(['PENDING', 'ACCEPTED', 'REJECTED']).optional(),
  userId: z.string().optional(),
});
