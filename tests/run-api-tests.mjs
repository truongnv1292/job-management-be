/**
 * run-api-tests.mjs — Chạy kiểm thử tự động toàn bộ Checklist API (TC-01 -> TC-52)
 *
 * Tính năng:
 *   - Chạy tự động 52 test case theo checklist trong tests/api-checklist.md
 *   - Tự động sinh và xuất log lệnh `curl` + Response JSON vào tests/api-curl-logs.md
 *   - Tùy chọn `--curl` (hoặc VERBOSE_CURL=1): in lệnh curl trực tiếp ra terminal
 *   - Tùy chọn `--cleanup` (hoặc CLEANUP_DB=1): tự động xóa sạch dữ liệu phát sinh
 *     trên DB và khôi phục coinBalance / qualityPoints về nguyên trạng ban đầu
 *
 * Cách chạy:
 *   pnpm run test:api
 *   pnpm run test:api:clean
 *   pnpm run test:api:curl
 *   BASE_URL=http://localhost:3000 node tests/run-api-tests.mjs --curl --cleanup
 */

import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ARGS = new Set(process.argv.slice(2));
const BASE_URL = (process.env.BASE_URL || 'http://localhost:3000').replace(/\/$/, '');
const VERBOSE_CURL = ARGS.has('--curl') || process.env.VERBOSE_CURL === '1';
const CLEANUP_DB = ARGS.has('--cleanup') || process.env.CLEANUP_DB === '1';

const REPORT_PATH = path.join(__dirname, 'api-test-report.md');
const CURL_LOG_PATH = path.join(__dirname, 'api-curl-logs.md');
const SAMPLE_IMAGE_PATH = path.resolve(__dirname, '../load-test/fixtures/sample.png');

const RUN_TAG = `t${Date.now().toString(36)}`;
const results = [];
let currentRequests = [];

const ctx = {
  tokens: {},
  users: {},
  tempRegisteredUser: null,
  tempCreatedDesigner: null,
  tempOrderType: null,
  topupApproveId: null,
  topupRejectId: null,
  orderMainId: null,
  orderCancelId: null,
  scoreLogId: null,
  complaintId: null,
  initialCustomerBalance: null,
  initialDesignerPoints: null,
  customerBalanceBeforeTopup: null,
  customerBalanceAfterTopup: null,
  designerPointsBeforeReject: null,
};

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

function escapeSingleQuotes(str) {
  return String(str).replace(/'/g, `'\\''`);
}

function buildCurlCommand(method, url, { token, body, curlFormFields, headers = {} } = {}) {
  const parts = [`curl -X ${method} "${url}"`];

  if (token) {
    parts.push(`  -H "Authorization: Bearer ${token}"`);
  }
  for (const [k, v] of Object.entries(headers)) {
    if (k.toLowerCase() === 'authorization') continue;
    parts.push(`  -H "${k}: ${v}"`);
  }

  if (Array.isArray(curlFormFields) && curlFormFields.length > 0) {
    for (const field of curlFormFields) {
      parts.push(`  -F "${field}"`);
    }
  } else if (body !== undefined) {
    parts.push(`  -H "Content-Type: application/json"`);
    parts.push(`  -d '${escapeSingleQuotes(JSON.stringify(body))}'`);
  }

  return parts.join(' \\\n');
}

async function apiRequest(method, endpoint, { token, body, formData, curlFormFields, headers = {} } = {}) {
  const url = `${BASE_URL}${endpoint}`;
  const reqHeaders = { ...headers };
  if (token) {
    reqHeaders.Authorization = `Bearer ${token}`;
  }

  const curlCmd = buildCurlCommand(method, url, { token, body, curlFormFields, headers });
  if (VERBOSE_CURL) {
    console.log(`\n    [cURL]\n${curlCmd.split('\n').map((l) => `    ${l}`).join('\n')}`);
  }

  const options = { method, headers: reqHeaders };
  if (formData) {
    options.body = formData;
  } else if (body !== undefined) {
    reqHeaders['Content-Type'] = 'application/json';
    options.body = JSON.stringify(body);
  }

  const startedAt = performance.now();
  const res = await fetch(url, options);
  const durationMs = Math.round(performance.now() - startedAt);

  let json = null;
  const text = await res.text();
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = { raw: text };
  }

  currentRequests.push({
    method,
    endpoint,
    curl: curlCmd,
    status: res.status,
    durationMs,
    response: json,
  });

  return { status: res.status, json, durationMs };
}

async function runTest(id, group, endpoint, role, title, fn) {
  currentRequests = [];
  const startedAt = performance.now();
  try {
    const detail = await fn();
    const durationMs = Math.round(performance.now() - startedAt);
    results.push({
      id,
      group,
      endpoint,
      role,
      title,
      status: 'PASS',
      durationMs,
      detail: detail || 'OK',
      requests: [...currentRequests],
    });
    console.log(`  ✅ [${id}] ${title} (${durationMs}ms)`);
  } catch (err) {
    const durationMs = Math.round(performance.now() - startedAt);
    const isSkip = err?.code === 'SKIP';
    const status = isSkip ? 'SKIP' : 'FAIL';
    results.push({
      id,
      group,
      endpoint,
      role,
      title,
      status,
      durationMs,
      detail: err.message,
      requests: [...currentRequests],
    });
    if (isSkip) {
      console.log(`  ⚠️  [${id}] ${title} — SKIP: ${err.message}`);
    } else {
      console.log(`  ❌ [${id}] ${title} (${durationMs}ms) — ${err.message}`);
    }
  }
}

function skip(reason) {
  const err = new Error(reason);
  err.code = 'SKIP';
  throw err;
}

async function fetchUserProfile(token) {
  const res = await apiRequest('GET', '/api/auth/me', { token });
  assert(res.status === 200 && res.json?.success, `GET /api/auth/me thất bại (${res.status})`);
  return res.json.data;
}

async function cleanupTestDataFromDb() {
  const summary = {
    complaints: 0,
    scoreLogs: 0,
    comments: 0,
    orders: 0,
    topups: 0,
    orderTypes: 0,
    users: 0,
    restoredBalances: false,
  };

  process.env.APP_ENV = process.env.APP_ENV || 'dev';
  await import('../src/config/env.js');
  const { prisma } = await import('../src/config/prisma.js');

  try {
    const orderIds = [ctx.orderMainId, ctx.orderCancelId].filter(Boolean);
    const topupIds = [ctx.topupApproveId, ctx.topupRejectId].filter(Boolean);
    const tempUserIds = [ctx.tempRegisteredUser?.id, ctx.tempCreatedDesigner?.id].filter(Boolean);

    if (ctx.complaintId) {
      const r = await prisma.complaint.deleteMany({ where: { id: ctx.complaintId } });
      summary.complaints = r.count;
    }

    if (orderIds.length > 0) {
      const sl = await prisma.scoreLog.deleteMany({ where: { orderId: { in: orderIds } } });
      summary.scoreLogs = sl.count;

      const cm = await prisma.orderComment.deleteMany({ where: { orderId: { in: orderIds } } });
      summary.comments = cm.count;

      const ord = await prisma.order.deleteMany({ where: { id: { in: orderIds } } });
      summary.orders = ord.count;
    }

    if (topupIds.length > 0) {
      const tp = await prisma.topupRequest.deleteMany({ where: { id: { in: topupIds } } });
      summary.topups = tp.count;
    }

    if (ctx.tempOrderType?.id) {
      const ot = await prisma.orderType.deleteMany({ where: { id: ctx.tempOrderType.id } });
      summary.orderTypes = ot.count;
    }

    if (tempUserIds.length > 0) {
      const us = await prisma.user.deleteMany({ where: { id: { in: tempUserIds } } });
      summary.users = us.count;
    }

    if (ctx.users.CUSTOMER?.id && ctx.initialCustomerBalance !== null) {
      await prisma.user.update({
        where: { id: ctx.users.CUSTOMER.id },
        data: { coinBalance: ctx.initialCustomerBalance },
      });
    }

    if (ctx.users.DESIGNER?.id && ctx.initialDesignerPoints !== null) {
      await prisma.user.update({
        where: { id: ctx.users.DESIGNER.id },
        data: { qualityPoints: ctx.initialDesignerPoints },
      });
    }

    summary.restoredBalances = true;
    return summary;
  } finally {
    await prisma.$disconnect();
  }
}

async function generateReport(totalDurationMs, cleanupInfo) {
  const passed = results.filter((r) => r.status === 'PASS').length;
  const failed = results.filter((r) => r.status === 'FAIL').length;
  const skipped = results.filter((r) => r.status === 'SKIP').length;
  const total = results.length;

  const cleanupText = cleanupInfo
    ? `CLEANED (xóa ${cleanupInfo.orders} order, ${cleanupInfo.topups} topup, ${cleanupInfo.scoreLogs} scoreLog, ${cleanupInfo.complaints} complaint, ${cleanupInfo.comments} comment; khôi phục coinBalance & qualityPoints)`
    : 'KEPT (chỉ xóa user & orderType tạm qua API; truyền `--cleanup` để dọn sạch toàn bộ DB)';

  const lines = [
    '# Báo cáo Kết quả Kiểm thử API Tự động (`BE-nodejs`)',
    '',
    `- **Thời gian chạy:** ${new Date().toISOString()}`,
    `- **Base URL:** \`${BASE_URL}\``,
    `- **Run Tag:** \`${RUN_TAG}\``,
    `- **Tổng số test case:** ${total}`,
    `- **PASS:** ${passed} | **FAIL:** ${failed} | **SKIP:** ${skipped}`,
    `- **Tổng thời gian:** ${(totalDurationMs / 1000).toFixed(2)}s`,
    `- **Dọn dẹp DB:** ${cleanupText}`,
    `- **Log cURL chi tiết:** \`tests/api-curl-logs.md\``,
    '',
    '## Chi tiết theo Checklist',
    '',
    '| Mã TC | Nhóm | Endpoint | Vai trò | Kịch bản | Trạng thái | Thời gian | Ghi chú |',
    '| :--- | :--- | :--- | :--- | :--- | :---: | ---: | :--- |',
  ];

  for (const r of results) {
    const badge = r.status === 'PASS' ? '✅ PASS' : r.status === 'SKIP' ? '⚠️ SKIP' : '❌ FAIL';
    const safeDetail = String(r.detail || '').replace(/\|/g, '\\|').replace(/\n/g, ' ');
    lines.push(
      `| \`${r.id}\` | ${r.group} | \`${r.endpoint}\` | ${r.role} | ${r.title} | ${badge} | ${r.durationMs}ms | ${safeDetail} |`
    );
  }

  lines.push('');
  await fs.writeFile(REPORT_PATH, lines.join('\n'), 'utf8');
}

async function generateCurlLogs() {
  const lines = [
    '# Log cURL & Response Chi tiết — Bộ Test API Tự động (`BE-nodejs`)',
    '',
    `- **Thời gian chạy:** ${new Date().toISOString()}`,
    `- **Base URL:** \`${BASE_URL}\``,
    `- **Run Tag:** \`${RUN_TAG}\``,
    '',
    '> Mọi lệnh `curl` dưới đây đều có thể copy chạy trực tiếp trên Terminal hoặc **Import → Raw text** vào Postman.',
    '',
  ];

  for (const r of results) {
    const badge = r.status === 'PASS' ? '✅ PASS' : r.status === 'SKIP' ? '⚠️ SKIP' : '❌ FAIL';
    lines.push(`---`);
    lines.push('');
    lines.push(`## ${r.id} — ${r.title} (${badge} · ${r.durationMs}ms)`);
    lines.push(`- **Nhóm:** ${r.group} | **Vai trò:** ${r.role} | **Endpoint:** \`${r.endpoint}\``);
    if (r.detail) {
      lines.push(`- **Ghi chú:** ${String(r.detail).replace(/\n/g, ' ')}`);
    }
    lines.push('');

    if (!r.requests || r.requests.length === 0) {
      lines.push('_Không có HTTP request nào được gửi trong test case này._');
      lines.push('');
      continue;
    }

    r.requests.forEach((req, idx) => {
      const label = r.requests.length > 1 ? `Request #${idx + 1}: ` : '';
      lines.push(`### ${label}\`${req.method} ${req.endpoint}\` → HTTP \`${req.status}\` (${req.durationMs}ms)`);
      lines.push('');
      lines.push('```bash');
      lines.push(req.curl);
      lines.push('```');
      lines.push('');
      lines.push('**Response:**');
      lines.push('```json');
      lines.push(JSON.stringify(req.response, null, 2));
      lines.push('```');
      lines.push('');
    });
  }

  await fs.writeFile(CURL_LOG_PATH, lines.join('\n'), 'utf8');
}

async function main() {
  console.log(`\n🚀 Bắt đầu chạy Checklist Test API tự động trên: ${BASE_URL}`);
  console.log(`🏷️  Run Tag: ${RUN_TAG} | Cleanup DB: ${CLEANUP_DB ? 'BẬT (--cleanup)' : 'TẮT'} | Terminal cURL: ${VERBOSE_CURL ? 'BẬT' : 'TẮT'}\n`);
  const suiteStart = performance.now();

  // =========================================================================
  // 1. HEALTH CHECK
  // =========================================================================
  console.log('📌 1. Health Check');
  await runTest('TC-01', 'Health', 'GET /api/health', 'Public', 'Kiểm tra server đang hoạt động', async () => {
    const res = await apiRequest('GET', '/api/health');
    assert(res.status === 200, `Expected 200, got ${res.status}`);
    assert(res.json?.success === true, 'Expected success=true');
    assert(Boolean(res.json?.data?.appEnv && res.json?.data?.timestamp), 'Thiếu appEnv hoặc timestamp');
    return `appEnv=${res.json.data.appEnv}`;
  });

  // =========================================================================
  // 2. AUTH
  // =========================================================================
  console.log('\n📌 2. Auth — Đăng nhập, Đăng ký, Profile, Đổi mật khẩu');
  await runTest('TC-02', 'Auth', 'POST /api/auth/login', 'ADMIN', 'Đăng nhập bằng username admin', async () => {
    const res = await apiRequest('POST', '/api/auth/login', { body: { account: 'admin', password: '123456' } });
    assert(res.status === 200 && res.json?.success, `Expected 200, got ${res.status}: ${res.json?.message}`);
    assert(res.json.data?.user?.role === 'ADMIN' && res.json.data?.token, 'Thiếu token hoặc sai role ADMIN');
    ctx.tokens.ADMIN = res.json.data.token;
    ctx.users.ADMIN = res.json.data.user;
  });

  await runTest('TC-03', 'Auth', 'POST /api/auth/login', 'FULFILL', 'Đăng nhập bằng email fulfill@gmail.com', async () => {
    const res = await apiRequest('POST', '/api/auth/login', {
      body: { account: 'fulfill@gmail.com', password: '123456' },
    });
    assert(res.status === 200 && res.json?.success, `Expected 200, got ${res.status}: ${res.json?.message}`);
    assert(res.json.data?.user?.role === 'FULFILL' && res.json.data?.token, 'Thiếu token hoặc sai role FULFILL');
    ctx.tokens.FULFILL = res.json.data.token;
    ctx.users.FULFILL = res.json.data.user;
  });

  await runTest('TC-04', 'Auth', 'POST /api/auth/login', 'DESIGNER', 'Đăng nhập bằng username designer', async () => {
    const res = await apiRequest('POST', '/api/auth/login', { body: { account: 'designer', password: '123456' } });
    assert(res.status === 200 && res.json?.success, `Expected 200, got ${res.status}: ${res.json?.message}`);
    assert(res.json.data?.user?.role === 'DESIGNER' && res.json.data?.token, 'Thiếu token hoặc sai role DESIGNER');
    ctx.tokens.DESIGNER = res.json.data.token;
    ctx.users.DESIGNER = res.json.data.user;
    ctx.initialDesignerPoints = res.json.data.user.qualityPoints;
  });

  await runTest('TC-05', 'Auth', 'POST /api/auth/login', 'CUSTOMER', 'Đăng nhập bằng username customer', async () => {
    const res = await apiRequest('POST', '/api/auth/login', { body: { account: 'customer', password: '123456' } });
    assert(res.status === 200 && res.json?.success, `Expected 200, got ${res.status}: ${res.json?.message}`);
    assert(res.json.data?.user?.role === 'CUSTOMER' && res.json.data?.token, 'Thiếu token hoặc sai role CUSTOMER');
    ctx.tokens.CUSTOMER = res.json.data.token;
    ctx.users.CUSTOMER = res.json.data.user;
    ctx.initialCustomerBalance = res.json.data.user.coinBalance;
  });

  await runTest('TC-06', 'Auth', 'POST /api/auth/login', 'Public', 'Đăng nhập sai mật khẩu trả về 401', async () => {
    const res = await apiRequest('POST', '/api/auth/login', { body: { account: 'admin', password: 'wrongpassword' } });
    assert(res.status === 401 && res.json?.success === false, `Expected 401, got ${res.status}`);
  });

  const regUsername = `cust_${RUN_TAG}`;
  const regEmail = `cust_${RUN_TAG}@test.local`;
  await runTest('TC-07', 'Auth', 'POST /api/auth/register', 'Public', 'Đăng ký tài khoản test mới hợp lệ', async () => {
    const res = await apiRequest('POST', '/api/auth/register', {
      body: {
        username: regUsername,
        email: regEmail,
        password: 'password123',
        fullName: 'Khách Test Tự Động',
      },
    });
    assert(res.status === 201 && res.json?.success, `Expected 201, got ${res.status}: ${res.json?.message}`);
    assert(res.json.data?.user?.role === 'CUSTOMER' && res.json.data?.token, 'Sai role hoặc thiếu token');
    ctx.tempRegisteredUser = { ...res.json.data.user, token: res.json.data.token };
  });

  await runTest('TC-08', 'Auth', 'POST /api/auth/register', 'Public', 'Đăng ký trùng username/email trả về 409', async () => {
    const res = await apiRequest('POST', '/api/auth/register', {
      body: {
        username: regUsername,
        email: regEmail,
        password: 'password123',
        fullName: 'Trùng Lặp',
      },
    });
    assert(res.status === 409 && res.json?.success === false, `Expected 409, got ${res.status}`);
  });

  await runTest('TC-09', 'Auth', 'POST /api/auth/register', 'Public', 'Đăng ký sai validation trả về 400', async () => {
    const res = await apiRequest('POST', '/api/auth/register', {
      body: { username: 'a', email: 'not-an-email', password: '123', fullName: '' },
    });
    assert(res.status === 400 && res.json?.success === false, `Expected 400, got ${res.status}`);
  });

  await runTest('TC-10', 'Auth', 'GET /api/auth/me', 'Public', 'Gọi /me không có token trả về 401', async () => {
    const res = await apiRequest('GET', '/api/auth/me');
    assert(res.status === 401 && res.json?.success === false, `Expected 401, got ${res.status}`);
  });

  await runTest('TC-11', 'Auth', 'GET /api/auth/me', 'CUSTOMER (test)', 'Lấy thông tin user test vừa đăng ký', async () => {
    assert(ctx.tempRegisteredUser?.token, 'Không có user test từ TC-07');
    const res = await apiRequest('GET', '/api/auth/me', { token: ctx.tempRegisteredUser.token });
    assert(res.status === 200 && res.json?.data?.username === regUsername, `Expected username=${regUsername}`);
  });

  await runTest('TC-12', 'Auth', 'POST /api/auth/change-password', 'CUSTOMER (test)', 'Đổi mật khẩu và đăng nhập lại thành công', async () => {
    assert(ctx.tempRegisteredUser?.token, 'Không có user test từ TC-07');
    const res = await apiRequest('POST', '/api/auth/change-password', {
      token: ctx.tempRegisteredUser.token,
      body: { oldPassword: 'password123', newPassword: 'newpassword456' },
    });
    assert(res.status === 200 && res.json?.success, `Expected 200, got ${res.status}: ${res.json?.message}`);

    const loginRes = await apiRequest('POST', '/api/auth/login', {
      body: { account: regUsername, password: 'newpassword456' },
    });
    assert(loginRes.status === 200 && loginRes.json?.data?.token, 'Đăng nhập bằng mật khẩu mới thất bại');
  });

  // =========================================================================
  // 3. USERS
  // =========================================================================
  console.log('\n📌 3. Users — Quản lý tài khoản & RBAC');
  await runTest('TC-13', 'Users', 'GET /api/users', 'ADMIN', 'Lấy danh sách users lọc role=DESIGNER', async () => {
    const res = await apiRequest('GET', '/api/users?role=DESIGNER&limit=20', { token: ctx.tokens.ADMIN });
    assert(res.status === 200 && res.json?.success, `Expected 200, got ${res.status}`);
    const list = res.json.data?.users;
    assert(Array.isArray(list) && list.length > 0, 'Danh sách DESIGNER rỗng');
    assert(list.every((u) => u.role === 'DESIGNER'), 'Có user không phải DESIGNER trong kết quả lọc');
  });

  await runTest('TC-14', 'Users', 'GET /api/users/:id', 'ADMIN', 'Lấy chi tiết user test', async () => {
    assert(ctx.tempRegisteredUser?.id, 'Không có user test từ TC-07');
    const res = await apiRequest('GET', `/api/users/${ctx.tempRegisteredUser.id}`, { token: ctx.tokens.ADMIN });
    assert(res.status === 200 && res.json?.data?.id === ctx.tempRegisteredUser.id, `Expected 200, got ${res.status}`);
  });

  await runTest('TC-15', 'Users', 'POST /api/users', 'CUSTOMER', 'Customer tạo user bị chặn 403 (RBAC)', async () => {
    const res = await apiRequest('POST', '/api/users', {
      token: ctx.tokens.CUSTOMER,
      body: {
        username: `blocked_${RUN_TAG}`,
        email: `blocked_${RUN_TAG}@test.local`,
        password: 'password123',
        fullName: 'Blocked User',
        role: 'DESIGNER',
      },
    });
    assert(res.status === 403 && res.json?.success === false, `Expected 403, got ${res.status}`);
  });

  await runTest('TC-16', 'Users', 'POST /api/users', 'ADMIN', 'Admin tạo mới user vai trò DESIGNER', async () => {
    const res = await apiRequest('POST', '/api/users', {
      token: ctx.tokens.ADMIN,
      body: {
        username: `des_${RUN_TAG}`,
        email: `des_${RUN_TAG}@test.local`,
        password: 'password123',
        fullName: 'Designer Test Tự Động',
        role: 'DESIGNER',
      },
    });
    assert(res.status === 201 && res.json?.success, `Expected 201, got ${res.status}: ${res.json?.message}`);
    assert(res.json.data?.role === 'DESIGNER' && res.json.data?.qualityPoints === 100, 'Sai role hoặc qualityPoints');
    ctx.tempCreatedDesigner = res.json.data;
  });

  await runTest('TC-17', 'Users', 'PATCH /api/users/:id', 'ADMIN', 'Admin cập nhật thông tin user test', async () => {
    assert(ctx.tempCreatedDesigner?.id, 'Không có user từ TC-16');
    const res = await apiRequest('PATCH', `/api/users/${ctx.tempCreatedDesigner.id}`, {
      token: ctx.tokens.ADMIN,
      body: { fullName: 'Designer Test Đã Cập Nhật', description: 'Updated by automated test' },
    });
    assert(
      res.status === 200 && res.json?.data?.fullName === 'Designer Test Đã Cập Nhật',
      `Expected updated fullName, got ${res.status}`
    );
  });

  await runTest('TC-18', 'Users', 'DELETE /api/users/:id', 'ADMIN', 'Admin xóa 2 user test tạm', async () => {
    const ids = [ctx.tempRegisteredUser?.id, ctx.tempCreatedDesigner?.id].filter(Boolean);
    assert(ids.length > 0, 'Không có user test để xóa');
    for (const id of ids) {
      const res = await apiRequest('DELETE', `/api/users/${id}`, { token: ctx.tokens.ADMIN });
      assert(res.status === 200 && res.json?.success, `Xóa user ${id} thất bại (${res.status})`);
    }
    return `Đã xóa ${ids.length} user test`;
  });

  // =========================================================================
  // 4. ORDER TYPES
  // =========================================================================
  console.log('\n📌 4. Order Types — Loại đơn hàng & Bảng giá Coin');
  await runTest('TC-19', 'OrderTypes', 'GET /api/order-types', 'CUSTOMER', 'Lấy danh sách loại đơn hàng', async () => {
    const res = await apiRequest('GET', '/api/order-types', { token: ctx.tokens.CUSTOMER });
    assert(res.status === 200 && Array.isArray(res.json?.data), `Expected 200 + array, got ${res.status}`);
    return `${res.json.data.length} loại đơn`;
  });

  await runTest('TC-20', 'OrderTypes', 'POST /api/order-types', 'CUSTOMER', 'Customer tạo loại đơn bị chặn 403 (RBAC)', async () => {
    const res = await apiRequest('POST', '/api/order-types', {
      token: ctx.tokens.CUSTOMER,
      body: { name: 'Blocked Type', code: `BLK_${RUN_TAG}`.toUpperCase(), coinCost: 2 },
    });
    assert(res.status === 403 && res.json?.success === false, `Expected 403, got ${res.status}`);
  });

  await runTest('TC-21', 'OrderTypes', 'POST /api/order-types', 'ADMIN', 'Admin tạo loại đơn test mới (coinCost: 5)', async () => {
    const res = await apiRequest('POST', '/api/order-types', {
      token: ctx.tokens.ADMIN,
      body: {
        name: `Test Order Type ${RUN_TAG}`,
        code: `TEST_${RUN_TAG}`.toUpperCase(),
        coinCost: 5,
        description: 'Loại đơn phục vụ kiểm thử tự động',
      },
    });
    assert(res.status === 201 && res.json?.data?.coinCost === 5, `Expected 201, got ${res.status}: ${res.json?.message}`);
    ctx.tempOrderType = res.json.data;
  });

  await runTest('TC-22', 'OrderTypes', 'GET /api/order-types/:id', 'ADMIN', 'Lấy chi tiết loại đơn test vừa tạo', async () => {
    assert(ctx.tempOrderType?.id, 'Không có loại đơn từ TC-21');
    const res = await apiRequest('GET', `/api/order-types/${ctx.tempOrderType.id}`, { token: ctx.tokens.ADMIN });
    assert(res.status === 200 && res.json?.data?.id === ctx.tempOrderType.id, `Expected 200, got ${res.status}`);
  });

  await runTest('TC-23', 'OrderTypes', 'PATCH /api/order-types/:id', 'ADMIN', 'Admin cập nhật giá coin thành 3', async () => {
    assert(ctx.tempOrderType?.id, 'Không có loại đơn từ TC-21');
    const res = await apiRequest('PATCH', `/api/order-types/${ctx.tempOrderType.id}`, {
      token: ctx.tokens.ADMIN,
      body: { coinCost: 3 },
    });
    assert(res.status === 200 && res.json?.data?.coinCost === 3, `Expected coinCost=3, got ${res.status}`);
    ctx.tempOrderType = res.json.data;
  });

  // =========================================================================
  // 5. TOPUPS
  // =========================================================================
  console.log('\n📌 5. Topups — Nạp Coin & Duyệt phiếu nạp');
  await runTest('TC-24', 'Topups', 'POST /api/topups', 'CUSTOMER', 'Customer tạo phiếu nạp 20 coin', async () => {
    const profile = await fetchUserProfile(ctx.tokens.CUSTOMER);
    ctx.customerBalanceBeforeTopup = profile.coinBalance;

    const res = await apiRequest('POST', '/api/topups', {
      token: ctx.tokens.CUSTOMER,
      body: { amount: 20, note: `Auto test topup ${RUN_TAG}` },
    });
    assert(res.status === 201 && res.json?.data?.status === 'PENDING' && res.json?.data?.amount === 20, `Expected 201 PENDING, got ${res.status}`);
    ctx.topupApproveId = res.json.data.id;
  });

  await runTest('TC-25', 'Topups', 'GET /api/topups', 'CUSTOMER', 'Customer xem danh sách phiếu nạp', async () => {
    assert(ctx.topupApproveId, 'Không có topup từ TC-24');
    const res = await apiRequest('GET', '/api/topups?limit=20', { token: ctx.tokens.CUSTOMER });
    assert(res.status === 200 && Array.isArray(res.json?.data?.topups), `Expected 200, got ${res.status}`);
    assert(res.json.data.topups.some((t) => t.id === ctx.topupApproveId), 'Không tìm thấy phiếu nạp vừa tạo');
  });

  await runTest('TC-26', 'Topups', 'GET /api/topups/:id', 'CUSTOMER', 'Customer xem chi tiết phiếu nạp', async () => {
    assert(ctx.topupApproveId, 'Không có topup từ TC-24');
    const res = await apiRequest('GET', `/api/topups/${ctx.topupApproveId}`, { token: ctx.tokens.CUSTOMER });
    assert(res.status === 200 && res.json?.data?.id === ctx.topupApproveId, `Expected 200, got ${res.status}`);
  });

  await runTest('TC-27', 'Topups', 'PATCH /api/topups/:id/review', 'CUSTOMER', 'Customer tự duyệt phiếu nạp bị chặn 403 (RBAC)', async () => {
    assert(ctx.topupApproveId, 'Không có topup từ TC-24');
    const res = await apiRequest('PATCH', `/api/topups/${ctx.topupApproveId}/review`, {
      token: ctx.tokens.CUSTOMER,
      body: { status: 'APPROVED', adminNote: 'Hack' },
    });
    assert(res.status === 403 && res.json?.success === false, `Expected 403, got ${res.status}`);
  });

  await runTest('TC-28', 'Topups', 'PATCH /api/topups/:id/review', 'ADMIN', 'Admin duyệt APPROVED và xác minh cộng +20 coin', async () => {
    assert(ctx.topupApproveId, 'Không có topup từ TC-24');
    const res = await apiRequest('PATCH', `/api/topups/${ctx.topupApproveId}/review`, {
      token: ctx.tokens.ADMIN,
      body: { status: 'APPROVED', adminNote: 'Approved by automated test' },
    });
    assert(res.status === 200 && res.json?.data?.status === 'APPROVED', `Expected 200 APPROVED, got ${res.status}`);

    const afterProfile = await fetchUserProfile(ctx.tokens.CUSTOMER);
    ctx.customerBalanceAfterTopup = afterProfile.coinBalance;
    assert(
      afterProfile.coinBalance === ctx.customerBalanceBeforeTopup + 20,
      `Số dư coin sai: trước=${ctx.customerBalanceBeforeTopup}, sau=${afterProfile.coinBalance}`
    );
    return `coinBalance: ${ctx.customerBalanceBeforeTopup} -> ${afterProfile.coinBalance}`;
  });

  await runTest('TC-29', 'Topups', 'PATCH /api/topups/:id/review', 'ADMIN', 'Tạo phiếu nạp 10 coin và Admin từ chối REJECTED', async () => {
    const createRes = await apiRequest('POST', '/api/topups', {
      token: ctx.tokens.CUSTOMER,
      body: { amount: 10, note: `Auto test reject ${RUN_TAG}` },
    });
    assert(createRes.status === 201, `Tạo phiếu nạp thất bại (${createRes.status})`);
    ctx.topupRejectId = createRes.json.data.id;

    const reviewRes = await apiRequest('PATCH', `/api/topups/${ctx.topupRejectId}/review`, {
      token: ctx.tokens.ADMIN,
      body: { status: 'REJECTED', adminNote: 'Sai nội dung CK (test)' },
    });
    assert(reviewRes.status === 200 && reviewRes.json?.data?.status === 'REJECTED', `Expected 200 REJECTED, got ${reviewRes.status}`);

    const afterProfile = await fetchUserProfile(ctx.tokens.CUSTOMER);
    assert(afterProfile.coinBalance === ctx.customerBalanceAfterTopup, 'Số dư coin bị thay đổi khi REJECTED');
  });

  // =========================================================================
  // 6. ORDERS — VÒNG ĐỜI E2E
  // =========================================================================
  console.log('\n📌 6. Orders — Vòng đời Đơn hàng E2E, RBAC & Bình luận');
  await runTest('TC-30', 'Orders', 'POST /api/orders', 'CUSTOMER', 'Customer tạo đơn hàng mới và xác minh trừ -3 coin', async () => {
    assert(ctx.tempOrderType?.id, 'Không có orderType từ TC-21');
    const before = (await fetchUserProfile(ctx.tokens.CUSTOMER)).coinBalance;

    const res = await apiRequest('POST', '/api/orders', {
      token: ctx.tokens.CUSTOMER,
      body: {
        title: `Đơn hàng test E2E ${RUN_TAG}`,
        orderTypeId: ctx.tempOrderType.id,
        sellerSku: `SKU-${RUN_TAG}`,
        requirementDetail: 'Kiểm thử vòng đời đơn hàng đầy đủ',
        customerDriveLink: 'https://drive.google.com/drive/folders/test-input',
      },
    });
    assert(res.status === 201 && res.json?.data?.status === 'CREATED', `Expected 201 CREATED, got ${res.status}: ${res.json?.message}`);
    ctx.orderMainId = res.json.data.id;

    const after = (await fetchUserProfile(ctx.tokens.CUSTOMER)).coinBalance;
    assert(after === before - 3, `Số dư coin sai sau khi tạo đơn: trước=${before}, sau=${after}`);
    return `orderCode=${res.json.data.orderCode}, coin: ${before} -> ${after}`;
  });

  await runTest('TC-31', 'Orders', 'GET /api/orders', 'CUSTOMER', 'Customer lấy danh sách đơn hàng', async () => {
    assert(ctx.orderMainId, 'Không có đơn từ TC-30');
    const res = await apiRequest('GET', `/api/orders?search=${encodeURIComponent(RUN_TAG)}`, { token: ctx.tokens.CUSTOMER });
    assert(res.status === 200 && Array.isArray(res.json?.data?.orders), `Expected 200, got ${res.status}`);
    assert(res.json.data.orders.some((o) => o.id === ctx.orderMainId), 'Không tìm thấy đơn vừa tạo');
  });

  await runTest('TC-32', 'Orders', 'GET /api/orders/:id', 'ADMIN', 'Lấy chi tiết đơn hàng', async () => {
    assert(ctx.orderMainId, 'Không có đơn từ TC-30');
    const res = await apiRequest('GET', `/api/orders/${ctx.orderMainId}`, { token: ctx.tokens.ADMIN });
    assert(res.status === 200 && res.json?.data?.id === ctx.orderMainId, `Expected 200, got ${res.status}`);
  });

  await runTest('TC-33', 'Orders', 'PATCH /api/orders/:id/assign', 'CUSTOMER', 'Customer chia đơn bị chặn 403 (RBAC)', async () => {
    assert(ctx.orderMainId, 'Không có đơn từ TC-30');
    const res = await apiRequest('PATCH', `/api/orders/${ctx.orderMainId}/assign`, {
      token: ctx.tokens.CUSTOMER,
      body: { assigneeId: ctx.users.DESIGNER.id },
    });
    assert(res.status === 403 && res.json?.success === false, `Expected 403, got ${res.status}`);
  });

  await runTest('TC-34', 'Orders', 'PATCH /api/orders/:id/assign', 'FULFILL', 'Fulfill chia đơn cho Designer -> IN_PROGRESS', async () => {
    assert(ctx.orderMainId && ctx.users.DESIGNER?.id, 'Thiếu orderMainId hoặc DESIGNER');
    const deadline = new Date(Date.now() + 48 * 3600 * 1000).toISOString();
    const res = await apiRequest('PATCH', `/api/orders/${ctx.orderMainId}/assign`, {
      token: ctx.tokens.FULFILL,
      body: {
        assigneeId: ctx.users.DESIGNER.id,
        deadlineAt: deadline,
        fulfillNote: 'Ưu tiên hoàn thành trong 48h (test)',
      },
    });
    assert(
      res.status === 200 && res.json?.data?.status === 'IN_PROGRESS' && res.json?.data?.assigneeId === ctx.users.DESIGNER.id,
      `Expected 200 IN_PROGRESS, got ${res.status}: ${res.json?.message}`
    );
  });

  await runTest('TC-35', 'Orders', 'PATCH /api/orders/:id/submit', 'DESIGNER', 'Designer nộp bài lần 1 -> PENDING_REVIEW', async () => {
    assert(ctx.orderMainId, 'Thiếu orderMainId');
    const res = await apiRequest('PATCH', `/api/orders/${ctx.orderMainId}/submit`, {
      token: ctx.tokens.DESIGNER,
      body: {
        deliverableDriveLink: 'https://drive.google.com/drive/folders/deliverable-v1',
        deliverablePreviewUrl: 'https://example.com/preview-v1.png',
      },
    });
    assert(res.status === 200 && res.json?.data?.status === 'PENDING_REVIEW', `Expected 200 PENDING_REVIEW, got ${res.status}`);
  });

  await runTest('TC-36', 'Orders', 'PATCH /api/orders/:id/qc-review', 'FULFILL', 'Fulfill QC trả fix nội bộ -> NEED_FIX & trừ -5 điểm', async () => {
    assert(ctx.orderMainId, 'Thiếu orderMainId');
    const beforePts = (await fetchUserProfile(ctx.tokens.DESIGNER)).qualityPoints;
    ctx.designerPointsBeforeReject = beforePts;

    const res = await apiRequest('PATCH', `/api/orders/${ctx.orderMainId}/qc-review`, {
      token: ctx.tokens.FULFILL,
      body: { action: 'REJECT', note: 'Sai màu nền, vui lòng sửa lại (test)' },
    });
    assert(res.status === 200 && res.json?.data?.status === 'NEED_FIX', `Expected 200 NEED_FIX, got ${res.status}`);

    const afterPts = (await fetchUserProfile(ctx.tokens.DESIGNER)).qualityPoints;
    const expectedPts = Math.max(0, beforePts - 5);
    assert(afterPts === expectedPts, `qualityPoints sai: trước=${beforePts}, sau=${afterPts}`);
    return `qualityPoints: ${beforePts} -> ${afterPts}`;
  });

  await runTest('TC-37', 'Orders', 'PATCH /api/orders/:id/submit', 'DESIGNER', 'Designer sửa và nộp bài lần 2 -> PENDING_REVIEW', async () => {
    assert(ctx.orderMainId, 'Thiếu orderMainId');
    const res = await apiRequest('PATCH', `/api/orders/${ctx.orderMainId}/submit`, {
      token: ctx.tokens.DESIGNER,
      body: { deliverableDriveLink: 'https://drive.google.com/drive/folders/deliverable-v2' },
    });
    assert(res.status === 200 && res.json?.data?.status === 'PENDING_REVIEW', `Expected 200 PENDING_REVIEW, got ${res.status}`);
  });

  await runTest('TC-38', 'Orders', 'PATCH /api/orders/:id/qc-review', 'FULFILL', 'Fulfill QC duyệt đạt -> CUSTOMER_REVIEW', async () => {
    assert(ctx.orderMainId, 'Thiếu orderMainId');
    const res = await apiRequest('PATCH', `/api/orders/${ctx.orderMainId}/qc-review`, {
      token: ctx.tokens.FULFILL,
      body: { action: 'APPROVE', note: 'Đạt chuẩn QC (test)' },
    });
    assert(res.status === 200 && res.json?.data?.status === 'CUSTOMER_REVIEW', `Expected 200 CUSTOMER_REVIEW, got ${res.status}`);
  });

  await runTest('TC-39', 'Orders', 'PATCH /api/orders/:id/customer-review', 'CUSTOMER', 'Khách hàng yêu cầu sửa -> CUSTOMER_FIX', async () => {
    assert(ctx.orderMainId, 'Thiếu orderMainId');
    const res = await apiRequest('PATCH', `/api/orders/${ctx.orderMainId}/customer-review`, {
      token: ctx.tokens.CUSTOMER,
      body: { action: 'REJECT', note: 'Đổi font chữ to hơn giúp mình (test)' },
    });
    assert(res.status === 200 && res.json?.data?.status === 'CUSTOMER_FIX', `Expected 200 CUSTOMER_FIX, got ${res.status}`);
  });

  await runTest('TC-40', 'Orders', 'PATCH /api/orders/:id/submit', 'DESIGNER', 'Designer nộp bài lần 3 -> PENDING_REVIEW', async () => {
    assert(ctx.orderMainId, 'Thiếu orderMainId');
    const res = await apiRequest('PATCH', `/api/orders/${ctx.orderMainId}/submit`, {
      token: ctx.tokens.DESIGNER,
      body: { deliverableDriveLink: 'https://drive.google.com/drive/folders/deliverable-v3' },
    });
    assert(res.status === 200 && res.json?.data?.status === 'PENDING_REVIEW', `Expected 200 PENDING_REVIEW, got ${res.status}`);
  });

  await runTest('TC-41', 'Orders', 'PATCH /api/orders/:id/qc-review', 'FULFILL', 'Fulfill QC duyệt đạt lần 2 -> CUSTOMER_REVIEW', async () => {
    assert(ctx.orderMainId, 'Thiếu orderMainId');
    const res = await apiRequest('PATCH', `/api/orders/${ctx.orderMainId}/qc-review`, {
      token: ctx.tokens.FULFILL,
      body: { action: 'APPROVE', note: 'OK gửi lại khách (test)' },
    });
    assert(res.status === 200 && res.json?.data?.status === 'CUSTOMER_REVIEW', `Expected 200 CUSTOMER_REVIEW, got ${res.status}`);
  });

  await runTest('TC-42', 'Orders', 'PATCH /api/orders/:id/customer-review', 'CUSTOMER', 'Khách hàng nghiệm thu hoàn thành -> COMPLETED', async () => {
    assert(ctx.orderMainId, 'Thiếu orderMainId');
    const res = await apiRequest('PATCH', `/api/orders/${ctx.orderMainId}/customer-review`, {
      token: ctx.tokens.CUSTOMER,
      body: { action: 'APPROVE', note: 'Rất hài lòng (test)' },
    });
    assert(res.status === 200 && res.json?.data?.status === 'COMPLETED', `Expected 200 COMPLETED, got ${res.status}`);
  });

  await runTest('TC-43', 'Orders', 'POST /api/orders/:id/comments', 'CUSTOMER', 'Gửi bình luận vào đơn hàng', async () => {
    assert(ctx.orderMainId, 'Thiếu orderMainId');
    const content = `Bình luận kiểm thử tự động ${RUN_TAG}`;
    const res = await apiRequest('POST', `/api/orders/${ctx.orderMainId}/comments`, {
      token: ctx.tokens.CUSTOMER,
      body: { content, isFixNote: false },
    });
    assert(res.status === 201 && res.json?.data?.content === content, `Expected 201, got ${res.status}`);
  });

  await runTest('TC-44', 'Orders', 'PATCH /api/orders/:id/status', 'ADMIN', 'Tạo đơn thứ 2 và Admin đổi trạng thái sang CANCELLED', async () => {
    assert(ctx.tempOrderType?.id, 'Thiếu orderType');
    const createRes = await apiRequest('POST', '/api/orders', {
      token: ctx.tokens.CUSTOMER,
      body: { title: `Đơn hủy test ${RUN_TAG}`, orderTypeId: ctx.tempOrderType.id },
    });
    assert(createRes.status === 201, `Tạo đơn 2 thất bại (${createRes.status})`);
    ctx.orderCancelId = createRes.json.data.id;

    const statusRes = await apiRequest('PATCH', `/api/orders/${ctx.orderCancelId}/status`, {
      token: ctx.tokens.ADMIN,
      body: { status: 'CANCELLED', note: 'Hủy đơn kiểm thử tự động' },
    });
    assert(statusRes.status === 200 && statusRes.json?.data?.status === 'CANCELLED', `Expected 200 CANCELLED, got ${statusRes.status}`);
  });

  // =========================================================================
  // 7. SCORES
  // =========================================================================
  console.log('\n📌 7. Scores — Nhật ký điểm chất lượng Designer');
  await runTest('TC-45', 'Scores', 'GET /api/scores', 'DESIGNER', 'Xác minh có bản ghi trừ -5 điểm từ bước QC trả fix', async () => {
    assert(ctx.orderMainId, 'Thiếu orderMainId');
    const res = await apiRequest('GET', `/api/scores?orderId=${ctx.orderMainId}`, { token: ctx.tokens.DESIGNER });
    assert(res.status === 200 && Array.isArray(res.json?.data?.logs), `Expected 200, got ${res.status}`);
    const penalty = res.json.data.logs.find((l) => l.points === -5);
    assert(penalty, 'Không tìm thấy bản ghi trừ -5 điểm cho đơn hàng test');
    ctx.scoreLogId = penalty.id;
    return `scoreLogId=${penalty.id}`;
  });

  // =========================================================================
  // 8. COMPLAINTS
  // =========================================================================
  console.log('\n📌 8. Complaints — Khiếu nại điểm phạt');
  await runTest('TC-46', 'Complaints', 'POST /api/complaints', 'DESIGNER', 'Designer gửi khiếu nại cho điểm phạt -5', async () => {
    assert(ctx.scoreLogId, 'Thiếu scoreLogId từ TC-45');
    const res = await apiRequest('POST', '/api/complaints', {
      token: ctx.tokens.DESIGNER,
      body: {
        scoreLogId: ctx.scoreLogId,
        content: `Khiếu nại kiểm thử tự động ${RUN_TAG}: đã làm đúng mô tả ban đầu`,
      },
    });
    assert(res.status === 201 && res.json?.data?.status === 'PENDING', `Expected 201 PENDING, got ${res.status}: ${res.json?.message}`);
    ctx.complaintId = res.json.data.id;
  });

  await runTest('TC-47', 'Complaints', 'GET /api/complaints', 'DESIGNER', 'Designer xem danh sách khiếu nại của mình', async () => {
    assert(ctx.complaintId, 'Thiếu complaintId từ TC-46');
    const res = await apiRequest('GET', '/api/complaints?limit=20', { token: ctx.tokens.DESIGNER });
    assert(res.status === 200 && Array.isArray(res.json?.data?.complaints), `Expected 200, got ${res.status}`);
    assert(res.json.data.complaints.some((c) => c.id === ctx.complaintId), 'Không tìm thấy đơn khiếu nại vừa tạo');
  });

  await runTest('TC-48', 'Complaints', 'PATCH /api/complaints/:id/resolve', 'DESIGNER', 'Designer tự duyệt khiếu nại bị chặn 403 (RBAC)', async () => {
    assert(ctx.complaintId, 'Thiếu complaintId từ TC-46');
    const res = await apiRequest('PATCH', `/api/complaints/${ctx.complaintId}/resolve`, {
      token: ctx.tokens.DESIGNER,
      body: { status: 'ACCEPTED', resolvedResponse: 'Hack' },
    });
    assert(res.status === 403 && res.json?.success === false, `Expected 403, got ${res.status}`);
  });

  await runTest('TC-49', 'Complaints', 'PATCH /api/complaints/:id/resolve', 'ADMIN', 'Admin chấp thuận khiếu nại và xác minh hoàn +5 điểm', async () => {
    assert(ctx.complaintId, 'Thiếu complaintId từ TC-46');
    const beforePts = (await fetchUserProfile(ctx.tokens.DESIGNER)).qualityPoints;

    const res = await apiRequest('PATCH', `/api/complaints/${ctx.complaintId}/resolve`, {
      token: ctx.tokens.ADMIN,
      body: { status: 'ACCEPTED', resolvedResponse: 'Chấp thuận hoàn điểm (test)' },
    });
    assert(res.status === 200 && res.json?.data?.status === 'ACCEPTED', `Expected 200 ACCEPTED, got ${res.status}`);

    const afterPts = (await fetchUserProfile(ctx.tokens.DESIGNER)).qualityPoints;
    const expectedPts = Math.min(100, beforePts + 5);
    assert(afterPts === expectedPts, `qualityPoints sai sau hoàn điểm: trước=${beforePts}, sau=${afterPts}`);
    return `qualityPoints: ${beforePts} -> ${afterPts}`;
  });

  // =========================================================================
  // 9. UPLOAD & CLEANUP
  // =========================================================================
  console.log('\n📌 9. Upload (Cloudflare R2) & Dọn dẹp');
  await runTest('TC-50', 'Upload', 'POST /api/upload', 'ADMIN', 'Gọi upload không đính kèm file trả về 400', async () => {
    const res = await apiRequest('POST', '/api/upload', { token: ctx.tokens.ADMIN });
    assert(res.status === 400 && res.json?.success === false, `Expected 400, got ${res.status}`);
  });

  await runTest('TC-51', 'Upload', 'POST /api/upload', 'ADMIN', 'Upload ảnh mẫu sample.png lên Cloudflare R2', async () => {
    let buffer;
    try {
      buffer = await fs.readFile(SAMPLE_IMAGE_PATH);
    } catch {
      skip(`Không tìm thấy file ảnh mẫu tại ${SAMPLE_IMAGE_PATH}`);
    }

    const formData = new FormData();
    formData.append('file', new Blob([buffer], { type: 'image/png' }), 'sample.png');
    formData.append('folder', 'api-tests');

    const res = await apiRequest('POST', '/api/upload', {
      token: ctx.tokens.ADMIN,
      formData,
      curlFormFields: [`file=@load-test/fixtures/sample.png`, `folder=api-tests`],
    });
    if (res.status === 500 && /R2|credentials|ENOTFOUND|network|fetch/i.test(JSON.stringify(res.json))) {
      skip(`R2 chưa cấu hình hoặc không thể kết nối mạng: ${res.json?.message || res.status}`);
    }
    assert(res.status === 201 && res.json?.data?.url, `Expected 201 + url, got ${res.status}: ${res.json?.message}`);
    return `url=${res.json.data.url}`;
  });

  await runTest('TC-52', 'OrderTypes', 'DELETE /api/order-types/:id', 'ADMIN', 'Dọn dẹp loại đơn test (xóa hoặc vô hiệu hóa)', async () => {
    assert(ctx.tempOrderType?.id, 'Không có loại đơn test để dọn');
    const delRes = await apiRequest('DELETE', `/api/order-types/${ctx.tempOrderType.id}`, { token: ctx.tokens.ADMIN });
    if (delRes.status === 200) {
      return 'Đã xóa hoàn toàn';
    }
    const patchRes = await apiRequest('PATCH', `/api/order-types/${ctx.tempOrderType.id}`, {
      token: ctx.tokens.ADMIN,
      body: { isActive: false },
    });
    assert(patchRes.status === 200 && patchRes.json?.data?.isActive === false, `Không thể xóa hoặc vô hiệu hóa (${delRes.status}/${patchRes.status})`);
    return 'Đã chuyển isActive=false (đang có đơn tham chiếu)';
  });

  let cleanupInfo = null;
  if (CLEANUP_DB) {
    console.log('\n🧹 Đang dọn sạch toàn bộ dữ liệu test phát sinh trên DB...');
    cleanupInfo = await cleanupTestDataFromDb();
    console.log(
      `  ✅ Đã xóa: ${cleanupInfo.orders} order, ${cleanupInfo.topups} topup, ${cleanupInfo.scoreLogs} scoreLog, ${cleanupInfo.complaints} complaint, ${cleanupInfo.comments} comment & khôi phục coinBalance/qualityPoints.`
    );
  }

  const totalDurationMs = Math.round(performance.now() - suiteStart);
  await generateReport(totalDurationMs, cleanupInfo);
  await generateCurlLogs();

  const passed = results.filter((r) => r.status === 'PASS').length;
  const failed = results.filter((r) => r.status === 'FAIL').length;
  const skipped = results.filter((r) => r.status === 'SKIP').length;

  console.log('\n===============================================================');
  console.log(`📊 KẾT QUẢ TỔNG HỢP: ${passed} PASS | ${failed} FAIL | ${skipped} SKIP / ${results.length} TC`);
  console.log(`⏱️  Tổng thời gian: ${(totalDurationMs / 1000).toFixed(2)}s`);
  console.log(`📄 Báo cáo tổng hợp: ${REPORT_PATH}`);
  console.log(`🧾 Log cURL chi tiết: ${CURL_LOG_PATH}`);
  console.log('===============================================================\n');

  if (failed > 0) {
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error('\n💥 Lỗi không mong muốn khi chạy bộ test:', err);
  process.exitCode = 1;
});
