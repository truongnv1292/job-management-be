/**
 * orders.service.js — Business logic Đơn hàng & Trao đổi thiết kế (Flattened Architecture)
 */

import { prisma } from '../../config/prisma.js';

const ORDER_INCLUDE_BASE = {
  orderType: true,
  customer: { select: { id: true, username: true, fullName: true, email: true } },
  assignee: { select: { id: true, username: true, fullName: true, qualityPoints: true } },
};

// Helper sinh mã đơn tự động dạng: ORD-YYYYMMDD-001 (chạy bên trong transaction)
async function generateOrderCode(tx) {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  const datePrefix = `ORD-${year}${month}${day}-`;

  const lastOrder = await tx.order.findFirst({
    where: {
      orderCode: { startsWith: datePrefix },
    },
    orderBy: { orderCode: 'desc' },
    select: { orderCode: true },
  });

  let nextSeq = 1;
  if (lastOrder?.orderCode) {
    const parts = lastOrder.orderCode.split('-');
    const currentSeq = parseInt(parts[parts.length - 1], 10);
    if (!Number.isNaN(currentSeq)) {
      nextSeq = currentSeq + 1;
    }
  }

  return `${datePrefix}${String(nextSeq).padStart(3, '0')}`;
}

export async function createOrder(currentUser, data) {
  const orderType = await prisma.orderType.findUnique({
    where: { id: data.orderTypeId },
  });

  if (!orderType || !orderType.isActive) {
    const error = new Error('Loại đơn hàng không hợp lệ hoặc đã ngưng áp dụng');
    error.statusCode = 400;
    throw error;
  }

  const isCustomer = currentUser.role === 'CUSTOMER';
  const targetCustomerId = isCustomer ? currentUser.id : data.customerId || null;

  if (!isCustomer && targetCustomerId) {
    const customerExists = await prisma.user.findUnique({
      where: { id: targetCustomerId },
      select: { id: true },
    });
    if (!customerExists) {
      const error = new Error('Khách hàng được chỉ định không tồn tại');
      error.statusCode = 404;
      throw error;
    }
  }

  // Retry tối đa 3 lần nếu 2 request tạo đơn đồng thời bị trùng orderCode (P2002)
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      return await prisma.$transaction(async (tx) => {
        // Chỉ trừ coin nguyên tử khi Khách hàng tự tạo đơn
        if (isCustomer && orderType.coinCost > 0) {
          const deducted = await tx.user.updateMany({
            where: {
              id: targetCustomerId,
              coinBalance: { gte: orderType.coinCost },
            },
            data: { coinBalance: { decrement: orderType.coinCost } },
          });

          if (deducted.count === 0) {
            const customer = await tx.user.findUnique({
              where: { id: targetCustomerId },
              select: { id: true, coinBalance: true },
            });
            if (!customer) {
              const error = new Error('Khách hàng không tồn tại');
              error.statusCode = 404;
              throw error;
            }
            const error = new Error(
              `Số dư coin không đủ (Hiện có: ${customer.coinBalance} coin, Yêu cầu: ${orderType.coinCost} coin). Vui lòng nạp thêm coin.`
            );
            error.statusCode = 400;
            throw error;
          }
        }

        const orderCode = await generateOrderCode(tx);

        return tx.order.create({
          data: {
            orderCode,
            sellerSku: data.sellerSku || null,
            title: data.title,
            orderTypeId: orderType.id,
            coinCost: orderType.coinCost,
            customerId: targetCustomerId,
            requirementDetail: data.requirementDetail || null,
            customerDriveLink: data.customerDriveLink || null,
            mockupImageUrl: data.mockupImageUrl || null,
            status: 'CREATED',
          },
          include: ORDER_INCLUDE_BASE,
        });
      });
    } catch (error) {
      const isOrderCodeConflict =
        error.code === 'P2002' &&
        Array.isArray(error.meta?.target) &&
        error.meta.target.includes('order_code');
      if (isOrderCodeConflict && attempt < 2) {
        continue;
      }
      throw error;
    }
  }
}

export async function getOrders(query, currentUser) {
  const { page = 1, limit = 50, status, orderTypeId, assigneeId, customerId, search } = query;
  const skip = (page - 1) * limit;

  const where = {};

  if (currentUser.role === 'CUSTOMER') {
    where.customerId = currentUser.id;
  } else if (currentUser.role === 'DESIGNER') {
    where.assigneeId = currentUser.id;
  } else {
    if (customerId) where.customerId = customerId;
    if (assigneeId) where.assigneeId = assigneeId;
  }

  if (status) where.status = status;
  if (orderTypeId) where.orderTypeId = orderTypeId;

  if (search) {
    where.OR = [
      { orderCode: { contains: search, mode: 'insensitive' } },
      { sellerSku: { contains: search, mode: 'insensitive' } },
      { title: { contains: search, mode: 'insensitive' } },
    ];
  }

  const [orders, total] = await Promise.all([
    prisma.order.findMany({
      where,
      skip,
      take: limit,
      include: ORDER_INCLUDE_BASE,
      orderBy: { receivedAt: 'desc' },
    }),
    prisma.order.count({ where }),
  ]);

  return {
    orders,
    meta: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
}

export async function getOrderById(id, currentUser) {
  const order = await prisma.order.findUnique({
    where: { id },
    include: {
      ...ORDER_INCLUDE_BASE,
      comments: {
        include: {
          user: { select: { id: true, username: true, fullName: true, role: true, avatarUrl: true } },
        },
        orderBy: { createdAt: 'asc' },
      },
    },
  });

  if (!order) return null;

  if (currentUser.role === 'CUSTOMER' && order.customerId !== currentUser.id) {
    const error = new Error('Bạn không có quyền xem đơn hàng này');
    error.statusCode = 403;
    throw error;
  }

  if (currentUser.role === 'DESIGNER' && order.assigneeId !== currentUser.id) {
    const error = new Error('Bạn không có quyền xem đơn hàng này');
    error.statusCode = 403;
    throw error;
  }

  return order;
}

export async function updateOrder(orderId, currentUser, data) {
  const order = await prisma.order.findUnique({ where: { id: orderId } });
  if (!order) {
    const error = new Error('Đơn hàng không tồn tại');
    error.statusCode = 404;
    throw error;
  }

  if (currentUser.role === 'DESIGNER') {
    const error = new Error('Designer không có quyền chỉnh sửa thông tin đơn hàng');
    error.statusCode = 403;
    throw error;
  }

  if (currentUser.role === 'CUSTOMER') {
    if (order.customerId !== currentUser.id) {
      const error = new Error('Bạn không có quyền chỉnh sửa đơn hàng này');
      error.statusCode = 403;
      throw error;
    }
    if (order.status !== 'CREATED') {
      const error = new Error('Chỉ được chỉnh sửa đơn hàng khi còn ở trạng thái CREATED');
      error.statusCode = 400;
      throw error;
    }
  }

  const payload = {};
  if (data.title !== undefined) payload.title = data.title;
  if (data.sellerSku !== undefined) payload.sellerSku = data.sellerSku || null;
  if (data.requirementDetail !== undefined) payload.requirementDetail = data.requirementDetail || null;
  if (data.customerDriveLink !== undefined) payload.customerDriveLink = data.customerDriveLink || null;
  if (data.mockupImageUrl !== undefined) payload.mockupImageUrl = data.mockupImageUrl || null;

  return prisma.order.update({
    where: { id: orderId },
    data: payload,
    include: ORDER_INCLUDE_BASE,
  });
}

export async function deleteOrder(orderId) {
  return prisma.order.delete({
    where: { id: orderId },
    include: ORDER_INCLUDE_BASE,
  });
}

export async function assignOrder(orderId, fulfillUser, { assigneeId, deadlineAt, fulfillNote }) {
  const order = await prisma.order.findUnique({ where: { id: orderId } });
  if (!order) {
    const error = new Error('Đơn hàng không tồn tại');
    error.statusCode = 404;
    throw error;
  }

  if (['COMPLETED', 'CANCELLED'].includes(order.status)) {
    const error = new Error(`Không thể chia đơn khi đơn đang ở trạng thái ${order.status}`);
    error.statusCode = 400;
    throw error;
  }

  const designer = await prisma.user.findUnique({
    where: { id: assigneeId },
    select: { id: true, role: true, isActive: true },
  });

  if (!designer || designer.role !== 'DESIGNER' || !designer.isActive) {
    const error = new Error('Designer không hợp lệ hoặc đang bị khóa');
    error.statusCode = 400;
    throw error;
  }

  return prisma.order.update({
    where: { id: orderId },
    data: {
      assigneeId,
      deadlineAt: deadlineAt ? new Date(deadlineAt) : null,
      fulfillNote: fulfillNote || null,
      status: 'IN_PROGRESS',
    },
    include: ORDER_INCLUDE_BASE,
  });
}

export async function submitDeliverable(orderId, user, { deliverableDriveLink, deliverablePreviewUrl }) {
  const order = await prisma.order.findUnique({ where: { id: orderId } });
  if (!order) {
    const error = new Error('Đơn hàng không tồn tại');
    error.statusCode = 404;
    throw error;
  }

  if (user.role === 'DESIGNER' && order.assigneeId !== user.id) {
    const error = new Error('Bạn không được phân công đơn hàng này');
    error.statusCode = 403;
    throw error;
  }

  const allowedStatuses = ['IN_PROGRESS', 'NEED_FIX', 'CUSTOMER_FIX'];
  if (!allowedStatuses.includes(order.status)) {
    const error = new Error(
      `Không thể nộp bài khi đơn đang ở trạng thái ${order.status} (yêu cầu: ${allowedStatuses.join(', ')})`
    );
    error.statusCode = 400;
    throw error;
  }

  return prisma.order.update({
    where: { id: orderId },
    data: {
      deliverableDriveLink,
      deliverablePreviewUrl: deliverablePreviewUrl || null,
      status: 'PENDING_REVIEW',
    },
    include: ORDER_INCLUDE_BASE,
  });
}

export async function reviewQC(orderId, fulfillUser, { action, note }) {
  return prisma.$transaction(async (tx) => {
    const nextStatus = action === 'APPROVE' ? 'CUSTOMER_REVIEW' : 'NEED_FIX';

    // Atomic state guard: chỉ xử lý khi đơn đang ở PENDING_REVIEW (chống double-click trừ điểm 2 lần)
    const claim = await tx.order.updateMany({
      where: { id: orderId, status: 'PENDING_REVIEW' },
      data: {
        status: nextStatus,
        ...(action === 'REJECT' ? { fixCount: { increment: 1 } } : {}),
      },
    });

    if (claim.count === 0) {
      const existing = await tx.order.findUnique({
        where: { id: orderId },
        select: { id: true, status: true },
      });
      if (!existing) {
        const error = new Error('Đơn hàng không tồn tại');
        error.statusCode = 404;
        throw error;
      }
      const error = new Error(
        `Chỉ được duyệt QC khi đơn đang ở trạng thái PENDING_REVIEW (hiện tại: ${existing.status})`
      );
      error.statusCode = 400;
      throw error;
    }

    const order = await tx.order.findUnique({
      where: { id: orderId },
      include: { assignee: { select: { id: true, qualityPoints: true } } },
    });

    if (action === 'REJECT') {
      if (note) {
        await tx.orderComment.create({
          data: {
            orderId,
            userId: fulfillUser.id,
            content: `[YÊU CẦU SỬA]: ${note}`,
            isFixNote: true,
          },
        });
      }

      if (order.assigneeId && order.assignee) {
        const nextPoints = Math.max(0, order.assignee.qualityPoints - 5);

        await tx.scoreLog.create({
          data: {
            userId: order.assigneeId,
            orderId,
            points: -5,
            reason: `Trả fix đơn ${order.orderCode}: ${note || 'Yêu cầu sửa lại thiết kế'}`,
            createdBy: fulfillUser.id,
          },
        });

        await tx.user.update({
          where: { id: order.assigneeId },
          data: { qualityPoints: nextPoints },
        });
      }
    }

    return tx.order.findUnique({
      where: { id: orderId },
      include: ORDER_INCLUDE_BASE,
    });
  });
}

export async function customerReview(orderId, customerUser, { action, note }) {
  return prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({
      where: { id: orderId },
      select: { id: true, customerId: true, status: true },
    });

    if (!order) {
      const error = new Error('Đơn hàng không tồn tại');
      error.statusCode = 404;
      throw error;
    }

    if (customerUser.role === 'CUSTOMER' && order.customerId !== customerUser.id) {
      const error = new Error('Bạn không phải chủ đơn hàng này');
      error.statusCode = 403;
      throw error;
    }

    const updateData =
      action === 'APPROVE'
        ? { status: 'COMPLETED', completedAt: new Date() }
        : { status: 'CUSTOMER_FIX', fixCount: { increment: 1 } };

    // Atomic state guard: chỉ cho khách duyệt khi đơn đang ở CUSTOMER_REVIEW
    const claim = await tx.order.updateMany({
      where: { id: orderId, status: 'CUSTOMER_REVIEW' },
      data: updateData,
    });

    if (claim.count === 0) {
      const error = new Error(
        `Chỉ được nghiệm thu hoặc yêu cầu sửa khi đơn đang ở trạng thái CUSTOMER_REVIEW (hiện tại: ${order.status})`
      );
      error.statusCode = 400;
      throw error;
    }

    if (action === 'REJECT' && note) {
      await tx.orderComment.create({
        data: {
          orderId,
          userId: customerUser.id,
          content: `[KHÁCH YÊU CẦU SỬA]: ${note}`,
          isFixNote: true,
        },
      });
    }

    return tx.order.findUnique({
      where: { id: orderId },
      include: ORDER_INCLUDE_BASE,
    });
  });
}

export async function updateOrderStatus(orderId, user, { status, note }) {
  return prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({
      where: { id: orderId },
      select: { id: true, status: true, customerId: true, coinCost: true },
    });

    if (!order) {
      const error = new Error('Đơn hàng không tồn tại');
      error.statusCode = 404;
      throw error;
    }

    if (status === 'CANCELLED') {
      // Atomic check: chỉ hủy và hoàn coin nếu đơn chưa COMPLETED/CANCELLED
      const claim = await tx.order.updateMany({
        where: {
          id: orderId,
          status: { notIn: ['COMPLETED', 'CANCELLED'] },
        },
        data: { status: 'CANCELLED' },
      });

      if (claim.count === 0) {
        const error = new Error(`Không thể hủy đơn hàng đang ở trạng thái ${order.status}`);
        error.statusCode = 400;
        throw error;
      }

      if (order.customerId && order.coinCost > 0) {
        await tx.user.update({
          where: { id: order.customerId },
          data: { coinBalance: { increment: order.coinCost } },
        });
      }
    } else {
      const updateData = { status };
      if (status === 'COMPLETED') {
        updateData.completedAt = new Date();
      }
      await tx.order.update({
        where: { id: orderId },
        data: updateData,
      });
    }

    if (note) {
      await tx.orderComment.create({
        data: {
          orderId,
          userId: user.id,
          content: `[CHUYỂN TRẠNG THÁI ${status}]: ${note}`,
        },
      });
    }

    return tx.order.findUnique({
      where: { id: orderId },
      include: ORDER_INCLUDE_BASE,
    });
  });
}

export async function addComment(orderId, user, { content, attachmentUrl, isFixNote }) {
  const order = await prisma.order.findUnique({ where: { id: orderId } });
  if (!order) {
    const error = new Error('Đơn hàng không tồn tại');
    error.statusCode = 404;
    throw error;
  }

  if (user.role === 'CUSTOMER' && order.customerId !== user.id) {
    const error = new Error('Bạn không có quyền bình luận trên đơn hàng này');
    error.statusCode = 403;
    throw error;
  }

  if (user.role === 'DESIGNER' && order.assigneeId !== user.id) {
    const error = new Error('Bạn không có quyền bình luận trên đơn hàng này');
    error.statusCode = 403;
    throw error;
  }

  return prisma.orderComment.create({
    data: {
      orderId,
      userId: user.id,
      content,
      attachmentUrl: attachmentUrl || null,
      isFixNote: isFixNote || false,
    },
    include: {
      user: {
        select: { id: true, username: true, fullName: true, role: true, avatarUrl: true },
      },
    },
  });
}
