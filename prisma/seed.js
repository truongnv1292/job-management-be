/**
 * prisma/seed.js — Nạp dữ liệu mẫu khởi tạo hệ thống
 * Chạy lệnh: pnpm run db:seed
 */

import bcrypt from 'bcrypt';
import { prisma } from '../src/config/prisma.js';

const BCRYPT_ROUNDS = 10;

async function main() {
  console.log('🌱 Đang khởi tạo dữ liệu mẫu...');

  const defaultPasswordHash = await bcrypt.hash('123456', BCRYPT_ROUNDS);

  // 1. Tạo các loại đơn hàng chuẩn (OrderTypes)
  const orderTypes = [
    {
      name: 'Thiết kế 2D',
      code: '2D',
      coinCost: 1,
      description: 'Thiết kế đồ họa 2D, banner, poster (1 coin)',
      isActive: true,
    },
    {
      name: 'Thiết kế 3D',
      code: '3D',
      coinCost: 3,
      description: 'Thiết kế mô hình 3D, mockup sản phẩm phức tạp (3 coin)',
      isActive: true,
    },
  ];

  for (const ot of orderTypes) {
    await prisma.orderType.upsert({
      where: { code: ot.code },
      update: {},
      create: ot,
    });
  }
  console.log('✅ Đã tạo Master Data OrderTypes (2D, 3D)');

  // 2. Tạo 4 tài khoản tương ứng 4 Roles
  const sampleUsers = [
    {
      username: 'admin',
      email: 'admin@gmail.com',
      passwordHash: defaultPasswordHash,
      fullName: 'Quản trị viên Hệ thống',
      role: 'ADMIN',
      coinBalance: 0,
      qualityPoints: 100,
    },
    {
      username: 'fulfill',
      email: 'fulfill@gmail.com',
      passwordHash: defaultPasswordHash,
      fullName: 'Điều phối viên Fulfill',
      role: 'FULFILL',
      coinBalance: 0,
      qualityPoints: 100,
    },
    {
      username: 'designer',
      email: 'designer@gmail.com',
      passwordHash: defaultPasswordHash,
      fullName: 'Nguyễn Văn Thiết Kế (Des)',
      role: 'DESIGNER',
      coinBalance: 0,
      qualityPoints: 100,
    },
    {
      username: 'customer',
      email: 'customer@gmail.com',
      passwordHash: defaultPasswordHash,
      fullName: 'Công ty Khách Hàng Mẫu',
      role: 'CUSTOMER',
      coinBalance: 50, // cấp trước 50 coin thử nghiệm
      qualityPoints: 100,
    },
  ];

  for (const user of sampleUsers) {
    await prisma.user.upsert({
      where: { username: user.username },
      update: {},
      create: user,
    });
  }
  console.log('✅ Đã tạo 4 tài khoản mẫu: admin, fulfill, designer, customer (mật khẩu: 123456)');
  console.log('🎉 Seed dữ liệu thành công!');
}

main()
  .catch((e) => {
    console.error('❌ Lỗi khi seed database:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
