/**
 * order-types.service.js — Business logic Master Data loại đơn hàng & giá coin
 */

import { prisma } from '../../config/prisma.js';

export async function getOrderTypes(includeInactive = false) {
  const where = includeInactive ? {} : { isActive: true };
  return prisma.orderType.findMany({
    where,
    orderBy: { coinCost: 'asc' },
  });
}

export async function getOrderTypeById(id) {
  return prisma.orderType.findUnique({
    where: { id },
  });
}

export async function createOrderType(data) {
  const existing = await prisma.orderType.findUnique({
    where: { code: data.code },
  });

  if (existing) {
    const error = new Error(`Mã loại đơn "${data.code}" đã tồn tại`);
    error.statusCode = 409;
    throw error;
  }

  return prisma.orderType.create({
    data,
  });
}

export async function updateOrderType(id, data) {
  if (data.code) {
    const existing = await prisma.orderType.findFirst({
      where: { code: data.code, NOT: { id } },
    });
    if (existing) {
      const error = new Error(`Mã loại đơn "${data.code}" đã được sử dụng`);
      error.statusCode = 409;
      throw error;
    }
  }

  return prisma.orderType.update({
    where: { id },
    data,
  });
}

export async function deleteOrderType(id) {
  return prisma.orderType.delete({
    where: { id },
  });
}
