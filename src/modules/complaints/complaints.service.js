/**
 * complaints.service.js — Business logic khiếu nại điểm phạt Designer
 */

import { prisma } from '../../config/prisma.js';

export async function createComplaint(userId, { scoreLogId, content }) {
  const scoreLog = await prisma.scoreLog.findUnique({
    where: { id: scoreLogId },
  });

  if (!scoreLog) {
    const error = new Error('Nhật ký điểm phạt không tồn tại');
    error.statusCode = 404;
    throw error;
  }

  if (scoreLog.userId !== userId) {
    const error = new Error('Bạn chỉ được khiếu nại điểm phạt của chính mình');
    error.statusCode = 403;
    throw error;
  }

  // Kiểm tra xem đã khiếu nại chưa
  const existingComplaint = await prisma.complaint.findFirst({
    where: { scoreLogId, status: { in: ['PENDING', 'ACCEPTED'] } },
  });

  if (existingComplaint) {
    const error = new Error('Điểm phạt này đã được gửi khiếu nại trước đó');
    error.statusCode = 400;
    throw error;
  }

  return prisma.complaint.create({
    data: {
      scoreLogId,
      userId,
      content,
      status: 'PENDING',
    },
    include: {
      scoreLog: true,
      user: { select: { id: true, username: true, fullName: true } },
    },
  });
}

export async function getComplaints(query, currentUser) {
  const { page = 1, limit = 50, status, userId } = query;
  const skip = (page - 1) * limit;

  const where = {};

  if (currentUser.role === 'DESIGNER') {
    where.userId = currentUser.id;
  } else if (userId) {
    where.userId = userId;
  }

  if (status) {
    where.status = status;
  }

  const [complaints, total] = await Promise.all([
    prisma.complaint.findMany({
      where,
      skip,
      take: limit,
      include: {
        scoreLog: {
          include: {
            order: { select: { id: true, orderCode: true, title: true } },
          },
        },
        user: { select: { id: true, username: true, fullName: true, qualityPoints: true } },
        resolver: { select: { id: true, username: true, fullName: true } },
      },
      orderBy: { createdAt: 'desc' },
    }),
    prisma.complaint.count({ where }),
  ]);

  return {
    complaints,
    meta: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
}

export async function resolveComplaint(complaintId, adminUser, { status, resolvedResponse }) {
  // Atomic claim trong transaction chống double-click hoàn điểm 2 lần
  return prisma.$transaction(async (tx) => {
    const claim = await tx.complaint.updateMany({
      where: { id: complaintId, status: 'PENDING' },
      data: {
        status,
        resolvedBy: adminUser.id,
        resolvedResponse: resolvedResponse || null,
        resolvedAt: new Date(),
      },
    });

    if (claim.count === 0) {
      const existing = await tx.complaint.findUnique({
        where: { id: complaintId },
        select: { id: true, status: true },
      });

      if (!existing) {
        const error = new Error('Đơn khiếu nại không tồn tại');
        error.statusCode = 404;
        throw error;
      }

      const error = new Error(`Khiếu nại này đã được xử lý trước đó (${existing.status})`);
      error.statusCode = 400;
      throw error;
    }

    const complaint = await tx.complaint.findUnique({
      where: { id: complaintId },
      include: {
        scoreLog: true,
        user: { select: { id: true, qualityPoints: true } },
      },
    });

    // Nếu chấp nhận khiếu nại: hoàn +5 điểm (không vượt quá 100) & tạo log hoàn điểm
    if (status === 'ACCEPTED') {
      const nextPoints = Math.min(100, complaint.user.qualityPoints + 5);
      await tx.user.update({
        where: { id: complaint.userId },
        data: { qualityPoints: nextPoints },
      });

      await tx.scoreLog.create({
        data: {
          userId: complaint.userId,
          orderId: complaint.scoreLog.orderId,
          points: 5,
          reason: `Hoàn điểm do chấp thuận khiếu nại: ${resolvedResponse || 'Hợp lệ'}`,
          createdBy: adminUser.id,
        },
      });
    }

    // Query lại sau khi đã hoàn điểm để trả qualityPoints mới nhất
    return tx.complaint.findUnique({
      where: { id: complaintId },
      include: {
        user: { select: { id: true, username: true, fullName: true, qualityPoints: true } },
        resolver: { select: { id: true, username: true, fullName: true } },
      },
    });
  });
}
