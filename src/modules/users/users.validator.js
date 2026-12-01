/**
 * users.validator.js — Schema validate input cho users CRUD
 */

import { z } from 'zod';

export const userIdParamSchema = z.object({
  id: z.string().min(1, 'ID user không hợp lệ'),
});

export const userQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(50),
  role: z.enum(['ADMIN', 'FULFILL', 'DESIGNER', 'CUSTOMER']).optional(),
  isActive: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
  search: z.string().optional(),
});

export const createUserSchema = z.object({
  username: z.string().min(3).max(50).trim(),
  email: z.string().email().toLowerCase().trim(),
  password: z.string().min(6).max(72),
  fullName: z.string().trim().min(1),
  role: z.enum(['ADMIN', 'FULFILL', 'DESIGNER', 'CUSTOMER']).default('CUSTOMER'),
  description: z.string().optional(),
  coinBalance: z.number().int().min(0).optional().default(0),
  qualityPoints: z.number().int().min(0).max(100).optional().default(100),
});

export const updateUserSchema = z.object({
  fullName: z.string().trim().min(1).optional(),
  email: z.string().email().toLowerCase().trim().optional(),
  role: z.enum(['ADMIN', 'FULFILL', 'DESIGNER', 'CUSTOMER']).optional(),
  description: z.string().optional().nullable(),
  avatarUrl: z.string().url().optional().nullable(),
  coinBalance: z.number().int().min(0).optional(),
  qualityPoints: z.number().int().min(0).max(100).optional(),
  isActive: z.boolean().optional(),
  password: z.string().min(6).optional(),
});
