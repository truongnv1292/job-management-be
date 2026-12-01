/**
 * scores.service.js — Business logic lịch sử điểm phạt / thưởng Designer
 */

import { prisma } from '../../config/prisma.js';

export async function getScoreLogs(query, currentUser) {
  const { page = 1, limit = 50, userId, orderId } = query;
  const skip = (page - 1) * limit;

  const where = {};

  if (currentUser.role === 'DESIGNER') {
    where.userId = currentUser.id;
  } else if (userId) {
    where.userId = userId;
  }

  if (orderId) {
    where.orderId = orderId;
  }

  const [logs, total] = await Promise.all([
    prisma.scoreLog.findMany({
      where,
      skip,
      take: limit,
      include: {
        user: { select: { id: true, username: true, fullName: true, qualityPoints: true } },
        order: { select: { id: true, orderCode: true, title: true } },
        creator: { select: { id: true, username: true, fullName: true } },
        complaints: true,
      },
      orderBy: { createdAt: 'desc' },
    }),
    prisma.scoreLog.count({ where }),
  ]);

  return {
    logs,
    meta: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
}
