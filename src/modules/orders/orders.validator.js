/**
 * orders.validator.js — Validate dữ liệu đơn hàng và bình luận
 */

import { z } from 'zod';

const optionalUrl = (message) =>
  z.string().url(message).optional().nullable().or(z.literal(''));

const optionalDateString = z
  .union([z.string(), z.null()])
  .optional()
  .refine((val) => !val || !Number.isNaN(Date.parse(val)), {
    message: 'Hạn chót phải là ngày giờ hợp lệ (YYYY-MM-DD hoặc ISO DateTime)',
  });

export const orderIdParamSchema = z.object({
  id: z.string().min(1, 'ID đơn hàng không hợp lệ'),
});

export const createOrderSchema = z.object({
  title: z.string({ required_error: 'Tên sản phẩm / thiết kế là bắt buộc' }).trim().min(1),
  orderTypeId: z.string({ required_error: 'Loại đơn hàng là bắt buộc' }).min(1),
  customerId: z.string().min(1).optional().nullable(),
  sellerSku: z.string().trim().optional().nullable(),
  requirementDetail: z.string().optional().nullable(),
  customerDriveLink: optionalUrl('Link Google Drive yêu cầu không hợp lệ'),
  mockupImageUrl: optionalUrl('Link ảnh mockup không hợp lệ'),
});

export const updateOrderSchema = z.object({
  title: z.string().trim().min(1).optional(),
  sellerSku: z.string().trim().optional().nullable(),
  requirementDetail: z.string().optional().nullable(),
  customerDriveLink: optionalUrl('Link Google Drive yêu cầu không hợp lệ'),
  mockupImageUrl: optionalUrl('Link ảnh mockup không hợp lệ'),
});

export const assignOrderSchema = z.object({
  assigneeId: z.string({ required_error: 'ID Designer được gán là bắt buộc' }).min(1),
  deadlineAt: optionalDateString,
  fulfillNote: z.string().optional().nullable(),
});

export const submitDeliverableSchema = z.object({
  deliverableDriveLink: z
    .string({ required_error: 'Link Google Drive kết quả nộp bài là bắt buộc' })
    .url('Link Google Drive không hợp lệ'),
  deliverablePreviewUrl: optionalUrl('Link preview không hợp lệ'),
});

export const qcReviewSchema = z.object({
  action: z.enum(['APPROVE', 'REJECT'], {
    required_error: 'Hành động duyệt phải là APPROVE hoặc REJECT',
  }),
  note: z.string().optional(),
});

export const customerReviewSchema = z.object({
  action: z.enum(['APPROVE', 'REJECT'], {
    required_error: 'Hành động duyệt phải là APPROVE hoặc REJECT',
  }),
  note: z.string().optional(),
});

export const updateOrderStatusSchema = z.object({
  status: z.enum([
    'CREATED',
    'IN_PROGRESS',
    'PENDING_REVIEW',
    'NEED_FIX',
    'CUSTOMER_REVIEW',
    'CUSTOMER_FIX',
    'COMPLETED',
    'CANCELLED',
  ]),
  note: z.string().optional(),
});

export const orderQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(50),
  status: z
    .enum([
      'CREATED',
      'IN_PROGRESS',
      'PENDING_REVIEW',
      'NEED_FIX',
      'CUSTOMER_REVIEW',
      'CUSTOMER_FIX',
      'COMPLETED',
      'CANCELLED',
    ])
    .optional(),
  orderTypeId: z.string().optional(),
  assigneeId: z.string().optional(),
  customerId: z.string().optional(),
  search: z.string().optional(),
});

export const addCommentSchema = z.object({
  content: z.string({ required_error: 'Nội dung bình luận là bắt buộc' }).trim().min(1),
  attachmentUrl: optionalUrl('Link đính kèm không hợp lệ'),
  isFixNote: z.boolean().optional().default(false),
});
