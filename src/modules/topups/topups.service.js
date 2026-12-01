/**
 * topups.service.js — Business logic nạp coin
 */

import { prisma } from '../../config/prisma.js';

export async function createTopupRequest(userId, data) {
  return prisma.topupRequest.create({
    data: {
      userId,
      amount: data.amount,
      proofImageUrl: data.proofImageUrl || null,
      note: data.note || null,
      status: 'PENDING',
    },
    include: {
      user: {
        select: { id: true, username: true, fullName: true, email: true },
      },
    },
  });
}

export async function getTopupRequests({ page = 1, limit = 50, status, userId }, currentUser) {
  const skip = (page - 1) * limit;
  const where = {};

  // Nếu là Customer thì chỉ xem phiếu của mình
  if (currentUser.role === 'CUSTOMER') {
    where.userId = currentUser.id;
  } else if (userId) {
    where.userId = userId;
  }

  if (status) {
    where.status = status;
  }

  const [topups, total] = await Promise.all([
    prisma.topupRequest.findMany({
      where,
      skip,
      take: limit,
      include: {
        user: { select: { id: true, username: true, fullName: true } },
        reviewer: { select: { id: true, username: true, fullName: true } },
      },
      orderBy: { createdAt: 'desc' },
    }),
    prisma.topupRequest.count({ where }),
  ]);

  return {
    topups,
    meta: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
}

export async function getTopupById(id, currentUser) {
  const item = await prisma.topupRequest.findUnique({
    where: { id },
    include: {
      user: { select: { id: true, username: true, fullName: true } },
      reviewer: { select: { id: true, username: true, fullName: true } },
    },
  });

  if (!item) return null;

  if (currentUser.role === 'CUSTOMER' && item.userId !== currentUser.id) {
    const error = new Error('Bạn không có quyền xem phiếu nạp này');
    error.statusCode = 403;
    throw error;
  }

  return item;
}

export async function reviewTopupRequest(topupId, adminId, { status, adminNote }) {
  // Atomic claim trong transaction chống double-click cộng coin 2 lần
  return prisma.$transaction(async (tx) => {
    const claim = await tx.topupRequest.updateMany({
      where: { id: topupId, status: 'PENDING' },
      data: {
        status,
        reviewedBy: adminId,
        reviewedAt: new Date(),
        adminNote: adminNote || null,
      },
    });

    if (claim.count === 0) {
      const existing = await tx.topupRequest.findUnique({
        where: { id: topupId },
        select: { id: true, status: true },
      });

      if (!existing) {
        const error = new Error('Phiếu nạp không tồn tại');
        error.statusCode = 404;
        throw error;
      }

      const error = new Error(`Phiếu nạp đã được xử lý trước đó (${existing.status})`);
      error.statusCode = 400;
      throw error;
    }

    const topup = await tx.topupRequest.findUnique({
      where: { id: topupId },
      select: { userId: true, amount: true },
    });

    if (status === 'APPROVED') {
      await tx.user.update({
        where: { id: topup.userId },
        data: {
          coinBalance: { increment: topup.amount },
        },
      });
    }

    // Query lại sau khi đã cộng coin để trả coinBalance mới nhất
    return tx.topupRequest.findUnique({
      where: { id: topupId },
      include: {
        user: { select: { id: true, username: true, fullName: true, coinBalance: true } },
        reviewer: { select: { id: true, username: true, fullName: true } },
      },
    });
  });
}
