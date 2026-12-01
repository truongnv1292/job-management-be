/**
 * auth.service.js — Business logic đăng ký / đăng nhập / profile
 */

import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { prisma } from '../../config/prisma.js';
import { env } from '../../config/env.js';

const BCRYPT_ROUNDS = 10;
const JWT_EXPIRES_IN = '7d';

export const userPublicSelect = {
  id: true,
  username: true,
  email: true,
  fullName: true,
  role: true,
  description: true,
  avatarUrl: true,
  coinBalance: true,
  qualityPoints: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
};

function signToken(user) {
  return jwt.sign(
    {
      id: user.id,
      username: user.username,
      email: user.email,
      role: user.role,
    },
    env.JWT_SECRET,
    { expiresIn: JWT_EXPIRES_IN }
  );
}

export async function register(data) {
  const { username, email, password, fullName, description } = data;

  const existingUser = await prisma.user.findFirst({
    where: {
      OR: [{ username }, { email }],
    },
    select: { id: true, username: true, email: true },
  });

  if (existingUser) {
    const error = new Error(
      existingUser.username === username
        ? 'Tên tài khoản (username) đã được sử dụng'
        : 'Email đã được sử dụng'
    );
    error.statusCode = 409;
    throw error;
  }

  const hashedPassword = await bcrypt.hash(password, BCRYPT_ROUNDS);

  const user = await prisma.user.create({
    data: {
      username,
      email,
      passwordHash: hashedPassword,
      fullName,
      role: 'CUSTOMER', // Public register luôn ép cứng CUSTOMER
      description: description || null,
      coinBalance: 0,
      qualityPoints: 100,
    },
    select: userPublicSelect,
  });

  const token = signToken(user);
  return { user, token };
}

export async function login(data) {
  const { account, password } = data;

  const user = await prisma.user.findFirst({
    where: {
      OR: [{ username: account }, { email: account }],
    },
  });

  if (!user) {
    const error = new Error('Tài khoản hoặc mật khẩu không chính xác');
    error.statusCode = 401;
    throw error;
  }

  if (!user.isActive) {
    const error = new Error('Tài khoản đã bị tạm khóa, vui lòng liên hệ quản trị viên');
    error.statusCode = 403;
    throw error;
  }

  const isPasswordValid = await bcrypt.compare(password, user.passwordHash);

  if (!isPasswordValid) {
    const error = new Error('Tài khoản hoặc mật khẩu không chính xác');
    error.statusCode = 401;
    throw error;
  }

  const token = signToken(user);

  const { passwordHash: _, ...userWithoutPassword } = user;
  return { user: userWithoutPassword, token };
}

export async function getProfile(userId) {
  return prisma.user.findUnique({
    where: { id: userId },
    select: userPublicSelect,
  });
}

export async function changePassword(userId, data) {
  const { oldPassword, newPassword } = data;

  const user = await prisma.user.findUnique({
    where: { id: userId },
  });

  if (!user) {
    const error = new Error('Người dùng không tồn tại');
    error.statusCode = 404;
    throw error;
  }

  const isValid = await bcrypt.compare(oldPassword, user.passwordHash);
  if (!isValid) {
    const error = new Error('Mật khẩu hiện tại không đúng');
    error.statusCode = 400;
    throw error;
  }

  const newHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
  await prisma.user.update({
    where: { id: userId },
    data: { passwordHash: newHash },
  });

  return { message: 'Đổi mật khẩu thành công' };
}
