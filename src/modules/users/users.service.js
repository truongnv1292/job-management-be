/**
 * users.service.js — Business logic CRUD User
 */

import bcrypt from 'bcrypt';
import { prisma } from '../../config/prisma.js';
import { uploadToR2 } from '../../config/r2.js';

const BCRYPT_ROUNDS = 10;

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

export async function getUsers({ page = 1, limit = 50, role, isActive, search }) {
  const skip = (page - 1) * limit;

  const where = {};
  if (role) where.role = role;
  if (typeof isActive === 'boolean') where.isActive = isActive;
  if (search) {
    where.OR = [
      { username: { contains: search, mode: 'insensitive' } },
      { fullName: { contains: search, mode: 'insensitive' } },
      { email: { contains: search, mode: 'insensitive' } },
    ];
  }

  const [users, total] = await Promise.all([
    prisma.user.findMany({
      where,
      skip,
      take: limit,
      select: userPublicSelect,
      orderBy: { createdAt: 'desc' },
    }),
    prisma.user.count({ where }),
  ]);

  return {
    users,
    meta: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
}

export async function getUserById(id) {
  return prisma.user.findUnique({
    where: { id },
    select: userPublicSelect,
  });
}

export async function createUser(data) {
  const { username, email, password, fullName, role, description, coinBalance, qualityPoints } = data;

  const existing = await prisma.user.findFirst({
    where: {
      OR: [{ username }, { email }],
    },
  });

  if (existing) {
    const error = new Error(
      existing.username === username
        ? 'Username đã tồn tại'
        : 'Email đã tồn tại'
    );
    error.statusCode = 409;
    throw error;
  }

  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);

  return prisma.user.create({
    data: {
      username,
      email,
      passwordHash,
      fullName,
      role: role || 'CUSTOMER',
      description: description || null,
      coinBalance: coinBalance ?? 0,
      qualityPoints: qualityPoints ?? 100,
      isActive: true,
    },
    select: userPublicSelect,
  });
}

export async function updateUser(id, data) {
  const updatePayload = { ...data };

  if (updatePayload.password) {
    updatePayload.passwordHash = await bcrypt.hash(updatePayload.password, BCRYPT_ROUNDS);
    delete updatePayload.password;
  }

  return prisma.user.update({
    where: { id },
    data: updatePayload,
    select: userPublicSelect,
  });
}

export async function deleteUser(id) {
  return prisma.user.delete({
    where: { id },
    select: userPublicSelect,
  });
}

export async function uploadUserAvatar(id, fileBuffer, mimeType = 'image/jpeg') {
  const avatarUrl = await uploadToR2(fileBuffer, mimeType, 'avatars');

  return prisma.user.update({
    where: { id },
    data: { avatarUrl },
    select: userPublicSelect,
  });
}
