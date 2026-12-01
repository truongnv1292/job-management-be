/**
 * auth.validator.js — Schema Zod validate input cho auth routes
 */

import { z } from 'zod';

export const registerSchema = z.object({
  username: z
    .string({ required_error: 'Username là bắt buộc' })
    .min(3, 'Username tối thiểu 3 ký tự')
    .max(50, 'Username tối đa 50 ký tự')
    .trim(),
  email: z
    .string({ required_error: 'Email là bắt buộc' })
    .email('Email không hợp lệ')
    .toLowerCase()
    .trim(),
  password: z
    .string({ required_error: 'Password là bắt buộc' })
    .min(6, 'Password tối thiểu 6 ký tự')
    .max(72, 'Password tối đa 72 ký tự'),
  fullName: z.string({ required_error: 'Họ tên là bắt buộc' }).trim().min(1, 'Tên không được để trống'),
  description: z.string().optional(),
});

export const loginSchema = z.object({
  account: z
    .string({ required_error: 'Tài khoản đăng nhập (Username hoặc Email) là bắt buộc' })
    .trim()
    .min(1, 'Tài khoản đăng nhập là bắt buộc'),
  password: z.string({ required_error: 'Password là bắt buộc' }).min(1, 'Password là bắt buộc'),
});

export const changePasswordSchema = z.object({
  oldPassword: z.string({ required_error: 'Mật khẩu cũ là bắt buộc' }).min(1),
  newPassword: z.string({ required_error: 'Mật khẩu mới là bắt buộc' }).min(6, 'Mật khẩu mới tối thiểu 6 ký tự'),
});
