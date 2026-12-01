# Tài liệu API, cURL, Response & Hướng dẫn Ghép Web Frontend

> Tài liệu chuẩn hóa cho **Design Order & Workflow Management System** (`BE-nodejs` — Express + Prisma + Neon PostgreSQL + Cloudflare R2, deploy Vercel Serverless).  
> Mọi lệnh `curl` bên dưới đều có thể copy chạy trực tiếp trên Terminal hoặc **Import → Raw text** vào Postman.

---

## Mục lục

1. [Cấu hình nhanh & Tài khoản mẫu](#1-cấu-hình-nhanh--tài-khoản-mẫu)
2. [Chuẩn Format Response & Enums hệ thống](#2-chuẩn-format-response--enums-hệ-thống)
3. [Health Check](#3-health-check)
4. [Auth — Đăng ký, Đăng nhập, Profile](#4-auth--đăng-ký-đăng-nhập-profile)
5. [Users — Quản lý tài khoản](#5-users--quản-lý-tài-khoản)
6. [Order Types — Loại đơn hàng & Bảng giá Coin](#6-order-types--loại-đơn-hàng--bảng-giá-coin)
7. [Topups — Nạp Coin & Duyệt phiếu nạp](#7-topups--nạp-coin--duyệt-phiếu-nạp)
8. [Orders — Vòng đời Đơn hàng & Bình luận](#8-orders--vòng-đời-đơn-hàng--bình-luận)
9. [Scores — Nhật ký điểm chất lượng Designer](#9-scores--nhật-ký-điểm-chất-lượng-designer)
10. [Complaints — Khiếu nại điểm phạt](#10-complaints--khiếu-nại-điểm-phạt)
11. [Upload — Tải ảnh lên Cloudflare R2](#11-upload--tải-ảnh-lên-cloudflare-r2)
12. [Hướng dẫn Ghép Web Frontend (React / Vite)](#12-hướng-dẫn-ghép-web-frontend-react--vite)

---

## 1. Cấu hình nhanh & Tài khoản mẫu

### Base URL

| Môi trường | Base URL |
| :--- | :--- |
| **Local Development** | `http://localhost:3000` |
| **Vercel Production / Staging** | `https://<ten-project-cua-ban>.vercel.app` |

> Toàn bộ endpoint đều có prefix `/api`.

### Biến shell để test nhanh bằng `curl`

```bash
export BASE_URL="http://localhost:3000"
# Hoặc URL Vercel sau khi deploy:
# export BASE_URL="https://your-be.vercel.app"

# Sau khi gọi /api/auth/login, gán JWT token vào biến:
export TOKEN="<paste_jwt_token_vao_day>"
```

### Authentication Header

Mọi API yêu cầu đăng nhập đều truyền JWT qua HTTP Header:

```http
Authorization: Bearer <TOKEN>
```

> Token có thời hạn **7 ngày** (`JWT_EXPIRES_IN = '7d'`).

### 4 Tài khoản mẫu (sau khi chạy `pnpm run db:seed`)

Mật khẩu chung: **`123456`**

| Role | `username` | `email` | Ghi chú |
| :--- | :--- | :--- | :--- |
| `ADMIN` | `admin` | `admin@gmail.com` | Quản trị toàn hệ thống, cấu hình giá coin, duyệt nạp coin & khiếu nại |
| `FULFILL` | `fulfill` | `fulfill@gmail.com` | Điều phối đơn, chia Designer, QC duyệt hoặc trả fix |
| `DESIGNER` | `designer` | `designer@gmail.com` | Nhận đơn, nộp link Drive kết quả, khiếu nại điểm (`qualityPoints: 100`) |
| `CUSTOMER` | `customer` | `customer@gmail.com` | Tạo đơn, nạp coin, duyệt/trả fix đơn (`coinBalance: 50`) |

---

## 2. Chuẩn Format Response & Enums hệ thống

### Response thành công (`200` / `201`)

```json
{
  "success": true,
  "data": {},
  "message": "Thông báo kết quả"
}
```

### Response thất bại (`400`, `401`, `403`, `404`, `409`, `500`)

```json
{
  "success": false,
  "message": "Dữ liệu đầu vào không hợp lệ",
  "errors": [
    {
      "field": "title",
      "message": "Tên sản phẩm / thiết kế là bắt buộc"
    }
  ]
}
```

### Danh sách mã lỗi HTTP thường gặp

| HTTP Code | Ý nghĩa |
| :---: | :--- |
| `200` | Thành công (`GET`, `PUT`, `PATCH`, `DELETE`, `POST /login`) |
| `201` | Tạo mới thành công (`POST`) |
| `400` | Sai validation đầu vào, không đủ coin, file quá 5MB hoặc sai định dạng |
| `401` | Thiếu token, token sai hoặc token đã hết hạn $\rightarrow$ FE redirect về trang Login |
| `403` | Không đủ quyền (sai `Role` hoặc truy cập đơn của người khác) / tài khoản bị khóa |
| `404` | Không tìm thấy bản ghi / sai route |
| `409` | Dữ liệu unique bị trùng (`username`, `email`, `orderType.code`) |
| `500` | Lỗi hệ thống server |

### Enums hệ thống

- **`Role`**: `ADMIN` | `FULFILL` | `DESIGNER` | `CUSTOMER`
- **`OrderStatus`**:
  - `CREATED`: Đơn mới tạo (chưa chia Designer)
  - `IN_PROGRESS`: Đã chia cho Designer, đang thực hiện
  - `PENDING_REVIEW`: Designer đã nộp bài, chờ Fulfill QC duyệt
  - `NEED_FIX`: Fulfill trả fix nội bộ (tự động trừ `-5` điểm Designer)
  - `CUSTOMER_REVIEW`: Fulfill đã duyệt đạt $\rightarrow$ chờ Khách hàng kiểm duyệt
  - `CUSTOMER_FIX`: Khách hàng yêu cầu sửa
  - `COMPLETED`: Khách nghiệm thu hoàn thành
  - `CANCELLED`: Đã hủy
- **`TopupStatus`**: `PENDING` | `APPROVED` | `REJECTED`
- **`ComplaintStatus`**: `PENDING` | `ACCEPTED` | `REJECTED`

---

## 3. Health Check

### `GET /api/health`
- **Quyền:** Public (không cần token)
- **Mục đích:** Kiểm tra server và xác nhận môi trường đang chạy (`dev` / `staging` / `prod`).

```bash
curl "$BASE_URL/api/health"
```

**Response `200`:**
```json
{
  "success": true,
  "message": "Server đang hoạt động",
  "data": {
    "appEnv": "prod",
    "nodeEnv": "production",
    "timestamp": "2026-12-01T02:30:00.000Z",
    "uptime": 12.345
  }
}
```

---

## 4. Auth — Đăng ký, Đăng nhập, Profile

### 4.1. Đăng ký tài khoản — `POST /api/auth/register`
- **Quyền:** Public
- **Body:**
  - `username` *(string, bắt buộc, 3–50 ký tự)*
  - `email` *(string, bắt buộc, email hợp lệ)*
  - `password` *(string, bắt buộc, 6–72 ký tự)*
  - `fullName` *(string, bắt buộc)*
  - `description` *(optional)*
  - *(Lưu ý: Đăng ký công khai luôn tạo với vai trò `CUSTOMER`. Để tạo `ADMIN`/`FULFILL`/`DESIGNER`, dùng `POST /api/users` bằng token Admin.)*

```bash
curl -X POST "$BASE_URL/api/auth/register" \
  -H "Content-Type: application/json" \
  -d '{
    "username": "khachhang01",
    "email": "khach01@gmail.com",
    "password": "password123",
    "fullName": "Nguyễn Văn Khách"
  }'
```

**Response `201`:**
```json
{
  "success": true,
  "data": {
    "user": {
      "id": "b1f2c3d4-1111-4222-8333-444455556666",
      "username": "khachhang01",
      "email": "khach01@gmail.com",
      "fullName": "Nguyễn Văn Khách",
      "role": "CUSTOMER",
      "description": null,
      "avatarUrl": null,
      "coinBalance": 0,
      "qualityPoints": 100,
      "isActive": true,
      "createdAt": "2026-12-01T02:30:00.000Z",
      "updatedAt": "2026-12-01T02:30:00.000Z"
    },
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
  },
  "message": "Đăng ký thành công"
}
```

---

### 4.2. Đăng nhập — `POST /api/auth/login`
- **Quyền:** Public
- **Body:**
  - `account` *(string, bắt buộc — chấp nhận **username** hoặc **email**)*
  - `password` *(string, bắt buộc)*

```bash
curl -X POST "$BASE_URL/api/auth/login" \
  -H "Content-Type: application/json" \
  -d '{
    "account": "admin",
    "password": "123456"
  }'
```

**Response `200`:**
```json
{
  "success": true,
  "data": {
    "user": {
      "id": "a0000000-0000-4000-8000-000000000001",
      "username": "admin",
      "email": "admin@gmail.com",
      "fullName": "Quản trị viên Hệ thống",
      "role": "ADMIN",
      "description": null,
      "avatarUrl": null,
      "coinBalance": 0,
      "qualityPoints": 100,
      "isActive": true,
      "createdAt": "2026-12-01T02:00:00.000Z",
      "updatedAt": "2026-12-01T02:00:00.000Z"
    },
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
  },
  "message": "Đăng nhập thành công"
}
```

---

### 4.3. Lấy thông tin tài khoản hiện tại — `GET /api/auth/me`
- **Quyền:** Mọi user đã đăng nhập

```bash
curl "$BASE_URL/api/auth/me" \
  -H "Authorization: Bearer $TOKEN"
```

**Response `200`:**
```json
{
  "success": true,
  "data": {
    "id": "a0000000-0000-4000-8000-000000000001",
    "username": "admin",
    "email": "admin@gmail.com",
    "fullName": "Quản trị viên Hệ thống",
    "role": "ADMIN",
    "description": null,
    "avatarUrl": null,
    "coinBalance": 0,
    "qualityPoints": 100,
    "isActive": true,
    "createdAt": "2026-12-01T02:00:00.000Z",
    "updatedAt": "2026-12-01T02:00:00.000Z"
  },
  "message": "Lấy profile thành công"
}
```

---

### 4.4. Đổi mật khẩu — `POST /api/auth/change-password`
- **Quyền:** Mọi user đã đăng nhập
- **Body:** `oldPassword` *(string)*, `newPassword` *(string, tối thiểu 6 ký tự)*

```bash
curl -X POST "$BASE_URL/api/auth/change-password" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "oldPassword": "123456",
    "newPassword": "newpassword123"
  }'
```

**Response `200`:**
```json
{
  "success": true,
  "data": {
    "message": "Đổi mật khẩu thành công"
  },
  "message": "Đổi mật khẩu thành công"
}
```

---

## 5. Users — Quản lý tài khoản

### 5.1. Danh sách users — `GET /api/users`
- **Quyền:** Mọi user đã đăng nhập *(Fulfill dùng `?role=DESIGNER&isActive=true` để lấy danh sách Designer khi chia đơn)*
- **Query params:**
  - `page` *(number, mặc định `1`)*
  - `limit` *(number, 1–100, mặc định `50`)*
  - `role` *(`ADMIN` | `FULFILL` | `DESIGNER` | `CUSTOMER`)*
  - `isActive` *(`true` | `false`)*
  - `search` *(tìm theo `username`, `fullName`, `email`)*

```bash
curl "$BASE_URL/api/users?role=DESIGNER&page=1&limit=20" \
  -H "Authorization: Bearer $TOKEN"
```

**Response `200`:**
```json
{
  "success": true,
  "data": {
    "users": [
      {
        "id": "d0000000-0000-4000-8000-000000000003",
        "username": "designer",
        "email": "designer@gmail.com",
        "fullName": "Nguyễn Văn Thiết Kế (Des)",
        "role": "DESIGNER",
        "description": null,
        "avatarUrl": null,
        "coinBalance": 0,
        "qualityPoints": 100,
        "isActive": true,
        "createdAt": "2026-12-01T02:00:00.000Z",
        "updatedAt": "2026-12-01T02:00:00.000Z"
      }
    ],
    "meta": {
      "page": 1,
      "limit": 20,
      "total": 1,
      "totalPages": 1
    }
  },
  "message": "Lấy danh sách user thành công"
}
```

---

### 5.2. Chi tiết user — `GET /api/users/:id`
- **Quyền:** Mọi user đã đăng nhập

```bash
curl "$BASE_URL/api/users/<USER_ID>" \
  -H "Authorization: Bearer $TOKEN"
```

**Response `200`:** Trả về object `user` giống mục 4.3.

---

### 5.3. Tạo tài khoản mới — `POST /api/users`
- **Quyền:** `ADMIN`
- **Body:** `username`, `email`, `password`, `fullName`, `role` *(mặc định `CUSTOMER`)*, `description?`, `coinBalance?`, `qualityPoints?`

```bash
curl -X POST "$BASE_URL/api/users" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "username": "designer02",
    "email": "des02@gmail.com",
    "password": "123456",
    "fullName": "Trần Thị Design",
    "role": "DESIGNER",
    "description": "Chuyên thiết kế 3D"
  }'
```

**Response `201`:** Trả về object `user` mới tạo.

---

### 5.4. Cập nhật user — `PATCH /api/users/:id` (hoặc `PUT /api/users/:id`)
- **Quyền:** `ADMIN` (sửa được mọi user & mọi trường) hoặc chính user đó (chỉ sửa được `fullName`, `email`, `description`, `avatarUrl`, `password`; không tự sửa được `role`, `coinBalance`, `qualityPoints`, `isActive`).

```bash
curl -X PATCH "$BASE_URL/api/users/<USER_ID>" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "fullName": "Trần Thị Design Pro",
    "isActive": true,
    "qualityPoints": 95
  }'
```

**Response `200`:** Trả về object `user` sau khi cập nhật.

---

### 5.5. Xóa user — `DELETE /api/users/:id`
- **Quyền:** `ADMIN`

```bash
curl -X DELETE "$BASE_URL/api/users/<USER_ID>" \
  -H "Authorization: Bearer $TOKEN"
```

**Response `200`:** Trả về object `user` đã xóa.

---

### 5.6. Upload Avatar cho user — `POST /api/users/:id/avatar`
- **Quyền:** Mọi user đã đăng nhập
- **Content-Type:** `multipart/form-data`, field tên **`avatar`** (JPEG/PNG/WebP/GIF, tối đa 5MB).

```bash
curl -X POST "$BASE_URL/api/users/<USER_ID>/avatar" \
  -H "Authorization: Bearer $TOKEN" \
  -F "avatar=@/path/to/avatar.png"
```

**Response `200`:** Trả về object `user` với `avatarUrl` mới từ Cloudflare R2.

---

## 6. Order Types — Loại đơn hàng & Bảng giá Coin

### 6.1. Danh sách loại đơn hàng — `GET /api/order-types`
- **Quyền:** Mọi user đã đăng nhập
- **Query params:** `includeInactive=true` *(chỉ có tác dụng với `ADMIN`; mặc định chỉ trả loại đang active)*

```bash
curl "$BASE_URL/api/order-types" \
  -H "Authorization: Bearer $TOKEN"
```

**Response `200`:**
```json
{
  "success": true,
  "data": [
    {
      "id": "ot-2d-uuid",
      "name": "Thiết kế 2D",
      "code": "2D",
      "coinCost": 1,
      "description": "Thiết kế đồ họa 2D, banner, poster (1 coin)",
      "isActive": true,
      "createdAt": "2026-12-01T02:00:00.000Z",
      "updatedAt": "2026-12-01T02:00:00.000Z"
    },
    {
      "id": "ot-3d-uuid",
      "name": "Thiết kế 3D",
      "code": "3D",
      "coinCost": 3,
      "description": "Thiết kế mô hình 3D, mockup sản phẩm phức tạp (3 coin)",
      "isActive": true,
      "createdAt": "2026-12-01T02:00:00.000Z",
      "updatedAt": "2026-12-01T02:00:00.000Z"
    }
  ],
  "message": "Lấy danh sách loại đơn hàng thành công"
}
```

---

### 6.2. Chi tiết loại đơn — `GET /api/order-types/:id`
- **Quyền:** Mọi user đã đăng nhập

```bash
curl "$BASE_URL/api/order-types/<ORDER_TYPE_ID>" \
  -H "Authorization: Bearer $TOKEN"
```

---

### 6.3. Tạo loại đơn mới — `POST /api/order-types`
- **Quyền:** `ADMIN`
- **Body:** `name`, `code` *(tự uppercase, unique)*, `coinCost` *(integer >= 0)*, `description?`, `isActive?`

```bash
curl -X POST "$BASE_URL/api/order-types" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Thiết kế Catalog",
    "code": "CATALOG",
    "coinCost": 5,
    "description": "Thiết kế trọn bộ catalog sản phẩm",
    "isActive": true
  }'
```

**Response `201`:** Trả về object `orderType` mới tạo.

---

### 6.4. Cập nhật loại đơn — `PATCH /api/order-types/:id` (hoặc `PUT`)
- **Quyền:** `ADMIN`

```bash
curl -X PATCH "$BASE_URL/api/order-types/<ORDER_TYPE_ID>" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "coinCost": 4,
    "isActive": true
  }'
```

---

### 6.5. Xóa loại đơn — `DELETE /api/order-types/:id`
- **Quyền:** `ADMIN`

```bash
curl -X DELETE "$BASE_URL/api/order-types/<ORDER_TYPE_ID>" \
  -H "Authorization: Bearer $TOKEN"
```

---

## 7. Topups — Nạp Coin & Duyệt phiếu nạp

### 7.1. Danh sách phiếu nạp — `GET /api/topups`
- **Quyền:** Mọi user đã đăng nhập *(phân quyền tự động: `CUSTOMER` chỉ thấy phiếu của mình; `ADMIN`/`FULFILL` thấy tất cả)*
- **Query params:** `page`, `limit`, `status` (`PENDING` | `APPROVED` | `REJECTED`), `userId`

```bash
curl "$BASE_URL/api/topups?status=PENDING&page=1&limit=20" \
  -H "Authorization: Bearer $TOKEN"
```

**Response `200`:**
```json
{
  "success": true,
  "data": {
    "topups": [
      {
        "id": "topup-uuid-1",
        "userId": "c0000000-0000-4000-8000-000000000004",
        "amount": 50,
        "proofImageUrl": "https://pub-xxx.r2.dev/proofs/bill.jpg",
        "note": "Chuyển khoản Vietcombank nạp 50 coin",
        "status": "PENDING",
        "reviewedBy": null,
        "reviewedAt": null,
        "adminNote": null,
        "createdAt": "2026-12-01T02:40:00.000Z",
        "user": {
          "id": "c0000000-0000-4000-8000-000000000004",
          "username": "customer",
          "fullName": "Công ty Khách Hàng Mẫu"
        },
        "reviewer": null
      }
    ],
    "meta": {
      "page": 1,
      "limit": 20,
      "total": 1,
      "totalPages": 1
    }
  },
  "message": "Lấy danh sách phiếu nạp thành công"
}
```

---

### 7.2. Chi tiết phiếu nạp — `GET /api/topups/:id`
- **Quyền:** Chủ phiếu (`CUSTOMER`) hoặc `ADMIN`

```bash
curl "$BASE_URL/api/topups/<TOPUP_ID>" \
  -H "Authorization: Bearer $TOKEN"
```

---

### 7.3. Tạo yêu cầu nạp coin — `POST /api/topups`
- **Quyền:** Mọi user đã đăng nhập (chủ yếu `CUSTOMER`)
- **Body:** `amount` *(integer > 0, bắt buộc)*, `proofImageUrl?` *(URL ảnh bill sau khi upload qua `/api/upload`)*, `note?`

```bash
curl -X POST "$BASE_URL/api/topups" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "amount": 50,
    "proofImageUrl": "https://pub-xxx.r2.dev/proofs/bill-01.jpg",
    "note": "CK Vietcombank lúc 09:30"
  }'
```

**Response `201`:**
```json
{
  "success": true,
  "data": {
    "id": "topup-uuid-1",
    "userId": "c0000000-0000-4000-8000-000000000004",
    "amount": 50,
    "proofImageUrl": "https://pub-xxx.r2.dev/proofs/bill-01.jpg",
    "note": "CK Vietcombank lúc 09:30",
    "status": "PENDING",
    "reviewedBy": null,
    "reviewedAt": null,
    "adminNote": null,
    "createdAt": "2026-12-01T02:40:00.000Z",
    "user": {
      "id": "c0000000-0000-4000-8000-000000000004",
      "username": "customer",
      "fullName": "Công ty Khách Hàng Mẫu",
      "email": "customer@gmail.com"
    }
  },
  "message": "Gửi yêu cầu nạp coin thành công, vui lòng chờ Admin duyệt"
}
```

---

### 7.4. Admin duyệt / từ chối phiếu nạp — `PATCH /api/topups/:id/review`
- **Quyền:** `ADMIN`
- **Nghiệp vụ:** Nếu `status = "APPROVED"`, hệ thống chạy transaction tự động cộng `+amount` vào `user.coinBalance`.
- **Body:** `status` *(`APPROVED` | `REJECTED`)*, `adminNote?`

```bash
curl -X PATCH "$BASE_URL/api/topups/<TOPUP_ID>/review" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "status": "APPROVED",
    "adminNote": "Đã nhận tiền chuyển khoản"
  }'
```

**Response `200`:** Trả về object `topupRequest` kèm `status: "APPROVED"`, `reviewedAt`, `reviewer`.

---

## 8. Orders — Vòng đời Đơn hàng & Bình luận

### 8.1. Danh sách đơn hàng — `GET /api/orders`
- **Quyền:** Mọi user đã đăng nhập *(phân quyền tự động: `CUSTOMER` chỉ thấy đơn của mình; `DESIGNER` chỉ thấy đơn được chia; `FULFILL` & `ADMIN` thấy toàn bộ)*
- **Query params:**
  - `page` *(mặc định `1`)*, `limit` *(1–100, mặc định `50`)*
  - `status` *(1 trong 8 trạng thái `OrderStatus`)*
  - `orderTypeId`
  - `assigneeId` *(chỉ `ADMIN`/`FULFILL`)*
  - `customerId` *(chỉ `ADMIN`/`FULFILL`)*
  - `search` *(tìm theo `orderCode`, `sellerSku`, `title`)*

```bash
curl "$BASE_URL/api/orders?status=CREATED&search=SKU&page=1&limit=20" \
  -H "Authorization: Bearer $TOKEN"
```

**Response `200`:**
```json
{
  "success": true,
  "data": {
    "orders": [
      {
        "id": "ord-uuid-1",
        "orderCode": "ORD-20261201-001",
        "sellerSku": "TSHIRT-BLK-001",
        "title": "Thiết kế áo thun Christmas Vintage",
        "orderTypeId": "ot-2d-uuid",
        "coinCost": 1,
        "customerId": "c0000000-0000-4000-8000-000000000004",
        "requirementDetail": "Phong cách retro, tông màu đỏ trầm & kem",
        "customerDriveLink": "https://drive.google.com/drive/folders/abc",
        "mockupImageUrl": "https://pub-xxx.r2.dev/mockups/tshirt.png",
        "assigneeId": null,
        "fulfillNote": null,
        "deadlineAt": null,
        "deliverableDriveLink": null,
        "deliverablePreviewUrl": null,
        "status": "CREATED",
        "fixCount": 0,
        "receivedAt": "2026-12-01T02:45:00.000Z",
        "completedAt": null,
        "createdAt": "2026-12-01T02:45:00.000Z",
        "updatedAt": "2026-12-01T02:45:00.000Z",
        "orderType": {
          "id": "ot-2d-uuid",
          "name": "Thiết kế 2D",
          "code": "2D",
          "coinCost": 1
        },
        "customer": {
          "id": "c0000000-0000-4000-8000-000000000004",
          "username": "customer",
          "fullName": "Công ty Khách Hàng Mẫu"
        },
        "assignee": null
      }
    ],
    "meta": {
      "page": 1,
      "limit": 20,
      "total": 1,
      "totalPages": 1
    }
  },
  "message": "Lấy danh sách đơn hàng thành công"
}
```

---

### 8.2. Chi tiết đơn hàng (kèm Comments) — `GET /api/orders/:id`
- **Quyền:** Chủ đơn (`CUSTOMER`), Designer được chia (`DESIGNER`), `FULFILL`, `ADMIN`

```bash
curl "$BASE_URL/api/orders/<ORDER_ID>" \
  -H "Authorization: Bearer $TOKEN"
```

**Response `200`:** Giống object `order` ở mục 8.1, kèm mảng `comments`:
```json
{
  "success": true,
  "data": {
    "id": "ord-uuid-1",
    "orderCode": "ORD-20261201-001",
    "status": "IN_PROGRESS",
    "comments": [
      {
        "id": "cmt-uuid-1",
        "orderId": "ord-uuid-1",
        "userId": "f0000000-0000-4000-8000-000000000002",
        "content": "Chú ý làm nét font chữ rõ hơn nhé",
        "attachmentUrl": null,
        "isFixNote": false,
        "createdAt": "2026-12-01T03:00:00.000Z",
        "user": {
          "id": "f0000000-0000-4000-8000-000000000002",
          "username": "fulfill",
          "fullName": "Điều phối viên Fulfill",
          "role": "FULFILL",
          "avatarUrl": null
        }
      }
    ]
  },
  "message": "Lấy chi tiết đơn hàng thành công"
}
```

---

### 8.3. Tạo đơn hàng mới (tự động trừ coin) — `POST /api/orders`
- **Quyền:** Mọi user đã đăng nhập (`CUSTOMER`, `FULFILL`, `ADMIN`)
- **Nghiệp vụ:**
  - Nếu là `CUSTOMER`: kiểm tra & trừ coin nguyên tử (`coinBalance >= orderType.coinCost`).
  - Nếu là `ADMIN` / `FULFILL`: tạo đơn trực tiếp không bắt trừ coin của tài khoản nhân sự (có thể truyền `customerId` nếu tạo hộ khách).
  - Tự sinh mã `ORD-YYYYMMDD-XXX`, status khởi tạo `CREATED`.
- **Body:**
  - `title` *(string, bắt buộc)*
  - `orderTypeId` *(string, bắt buộc — ID từ `GET /api/order-types`)*
  - `customerId?` *(chỉ dùng khi `ADMIN`/`FULFILL` tạo hộ khách)*
  - `sellerSku?` *(string)*
  - `requirementDetail?` *(string)*
  - `customerDriveLink?` *(URL hợp lệ hoặc chuỗi rỗng `""`)*
  - `mockupImageUrl?` *(URL hợp lệ hoặc chuỗi rỗng `""`)*

```bash
curl -X POST "$BASE_URL/api/orders" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "title": "Thiết kế áo thun Christmas Vintage",
    "orderTypeId": "<ORDER_TYPE_ID>",
    "sellerSku": "TSHIRT-BLK-001",
    "requirementDetail": "Phong cách retro, xuất file PNG 300DPI nền trong suốt",
    "customerDriveLink": "https://drive.google.com/drive/folders/sample",
    "mockupImageUrl": "https://pub-xxx.r2.dev/mockups/tshirt.png"
  }'
```

**Response `201`:** Trả về object `order` mới tạo kèm `orderType` và `customer`.

---

### 8.3b. Cập nhật thông tin đơn hàng — `PATCH /api/orders/:id` (hoặc `PUT`)
- **Quyền:** `ADMIN`, `FULFILL`, hoặc chủ đơn `CUSTOMER` *(chỉ sửa được khi đơn còn trạng thái `CREATED`)*
- **Body:** `title?`, `sellerSku?`, `requirementDetail?`, `customerDriveLink?`, `mockupImageUrl?`

```bash
curl -X PATCH "$BASE_URL/api/orders/<ORDER_ID>" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "title": "Thiết kế áo thun Christmas Vintage (Updated)",
    "requirementDetail": "Bổ sung thêm phiên bản màu trắng"
  }'
```

**Response `200`:** Trả về object `order` sau khi cập nhật.

---

### 8.3c. Xóa đơn hàng — `DELETE /api/orders/:id`
- **Quyền:** `ADMIN`

```bash
curl -X DELETE "$BASE_URL/api/orders/<ORDER_ID>" \
  -H "Authorization: Bearer $TOKEN"
```

**Response `200`:** Trả về object `order` đã xóa.

---

### 8.4. Fulfill chia đơn cho Designer — `PATCH /api/orders/:id/assign`
- **Quyền:** `ADMIN`, `FULFILL`
- **Nghiệp vụ:** Gán `assigneeId` (phải là user role `DESIGNER` đang active), cập nhật `deadlineAt`, `fulfillNote`, tự chuyển status $\rightarrow$ **`IN_PROGRESS`**.
- **Body:**
  - `assigneeId` *(string, bắt buộc)*
  - `deadlineAt?` *(chuỗi ngày `YYYY-MM-DD`, ISO DateTime, `""` hoặc `null`)*
  - `fulfillNote?` *(string)*

```bash
curl -X PATCH "$BASE_URL/api/orders/<ORDER_ID>/assign" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "assigneeId": "<DESIGNER_USER_ID>",
    "deadlineAt": "2026-12-03T17:00:00.000Z",
    "fulfillNote": "Ưu tiên đơn gấp, làm đúng tỷ lệ mockup"
  }'
```

**Response `200`:** Trả về object `order` đã cập nhật với `status: "IN_PROGRESS"`.

---

### 8.5. Designer nộp bài thiết kế — `PATCH /api/orders/:id/submit`
- **Quyền:** `DESIGNER` (được gán đơn), `FULFILL`, `ADMIN`
- **Nghiệp vụ:** Lưu link Drive nộp bài & ảnh preview, tự chuyển status $\rightarrow$ **`PENDING_REVIEW`**.
- **Body:**
  - `deliverableDriveLink` *(URL, bắt buộc)*
  - `deliverablePreviewUrl?` *(URL hoặc `""`)*

```bash
curl -X PATCH "$BASE_URL/api/orders/<ORDER_ID>/submit" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "deliverableDriveLink": "https://drive.google.com/file/d/result123/view",
    "deliverablePreviewUrl": "https://pub-xxx.r2.dev/previews/result.png"
  }'
```

**Response `200`:** Trả về object `order` với `status: "PENDING_REVIEW"`.

---

### 8.6. Fulfill QC duyệt hoặc trả Fix — `PATCH /api/orders/:id/qc-review`
- **Quyền:** `ADMIN`, `FULFILL`
- **Body:** `action` *(`APPROVE` | `REJECT`)*, `note?` *(ghi chú lỗi nếu `REJECT`)*
- **Nghiệp vụ:**
  - `APPROVE`: chuyển status $\rightarrow$ **`CUSTOMER_REVIEW`** (đẩy sang cho Khách duyệt).
  - `REJECT`: chuyển status $\rightarrow$ **`NEED_FIX`**, tăng `fixCount + 1`, tự tạo comment `[YÊU CẦU SỬA]` (`isFixNote: true`), tự trừ **`-5` điểm** vào `assignee.qualityPoints` và ghi vào bảng `score_logs`.

```bash
# Duyệt đạt:
curl -X PATCH "$BASE_URL/api/orders/<ORDER_ID>/qc-review" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "action": "APPROVE"
  }'

# Hoặc Trả Fix (kèm lý do):
curl -X PATCH "$BASE_URL/api/orders/<ORDER_ID>/qc-review" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "action": "REJECT",
    "note": "Sai chính tả dòng slogan dưới cùng, căn giữa lại bố cục"
  }'
```

**Response `200`:** Trả về object `order` sau khi cập nhật trạng thái.

---

### 8.7. Khách hàng nghiệm thu hoặc yêu cầu sửa — `PATCH /api/orders/:id/customer-review`
- **Quyền:** `CUSTOMER` (chủ đơn), `ADMIN`
- **Body:** `action` *(`APPROVE` | `REJECT`)*, `note?`
- **Nghiệp vụ:**
  - `APPROVE`: chuyển status $\rightarrow$ **`COMPLETED`**, lưu `completedAt`.
  - `REJECT`: chuyển status $\rightarrow$ **`CUSTOMER_FIX`**, tăng `fixCount + 1`, tự tạo comment `[KHÁCH YÊU CẦU SỬA]` (`isFixNote: true`).

```bash
# Nghiệm thu hoàn thành:
curl -X PATCH "$BASE_URL/api/orders/<ORDER_ID>/customer-review" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "action": "APPROVE"
  }'

# Hoặc Yêu cầu sửa:
curl -X PATCH "$BASE_URL/api/orders/<ORDER_ID>/customer-review" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "action": "REJECT",
    "note": "Đổi giúp mình màu chữ sang vàng gold nhé"
  }'
```

**Response `200`:** Trả về object `order` sau khi cập nhật.

---

### 8.8. Đổi trạng thái đơn thủ công — `PATCH /api/orders/:id/status`
- **Quyền:** `ADMIN`, `FULFILL`
- **Body:** `status` *(1 trong 8 `OrderStatus`)*, `note?`
- **Nghiệp vụ:** Nếu chuyển sang `CANCELLED` (từ đơn chưa `COMPLETED`/`CANCELLED`) và đơn có `customerId`, hệ thống tự động hoàn lại `+coinCost` vào `coinBalance` của khách hàng.

```bash
curl -X PATCH "$BASE_URL/api/orders/<ORDER_ID>/status" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "status": "CANCELLED",
    "note": "Khách báo hủy đơn"
  }'
```

---

### 8.9. Thêm bình luận / trao đổi trên đơn — `POST /api/orders/:id/comments`
- **Quyền:** Chủ đơn (`CUSTOMER`), Designer được chia (`DESIGNER`), `FULFILL`, `ADMIN`
- **Body:** `content` *(string, bắt buộc)*, `attachmentUrl?` *(URL hoặc `""`)*, `isFixNote?` *(boolean, mặc định `false`)*

```bash
curl -X POST "$BASE_URL/api/orders/<ORDER_ID>/comments" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "content": "Mình đã cập nhật lại màu chữ, nhờ Fulfill check lại ạ",
    "attachmentUrl": "https://pub-xxx.r2.dev/attachments/preview2.png",
    "isFixNote": false
  }'
```

**Response `201`:** Trả về object `comment` mới tạo kèm thông tin `user`.

---

## 9. Scores — Nhật ký điểm chất lượng Designer

### 9.1. Danh sách nhật ký điểm — `GET /api/scores`
- **Quyền:** Mọi user đã đăng nhập *(phân quyền tự động: `DESIGNER` chỉ thấy log điểm của chính mình; `ADMIN`/`FULFILL` thấy tất cả và lọc được theo `userId`)*
- **Query params:** `page`, `limit`, `userId`, `orderId`

```bash
curl "$BASE_URL/api/scores?page=1&limit=20" \
  -H "Authorization: Bearer $TOKEN"
```

**Response `200`:**
```json
{
  "success": true,
  "data": {
    "logs": [
      {
        "id": "score-uuid-1",
        "userId": "d0000000-0000-4000-8000-000000000003",
        "orderId": "ord-uuid-1",
        "points": -5,
        "reason": "Trả fix đơn ORD-20261201-001: Sai chính tả dòng slogan dưới cùng",
        "createdBy": "f0000000-0000-4000-8000-000000000002",
        "createdAt": "2026-12-01T03:15:00.000Z",
        "user": {
          "id": "d0000000-0000-4000-8000-000000000003",
          "username": "designer",
          "fullName": "Nguyễn Văn Thiết Kế (Des)",
          "qualityPoints": 95
        },
        "order": {
          "id": "ord-uuid-1",
          "orderCode": "ORD-20261201-001",
          "title": "Thiết kế áo thun Christmas Vintage"
        },
        "creator": {
          "id": "f0000000-0000-4000-8000-000000000002",
          "username": "fulfill",
          "fullName": "Điều phối viên Fulfill"
        },
        "complaints": []
      }
    ],
    "meta": {
      "page": 1,
      "limit": 20,
      "total": 1,
      "totalPages": 1
    }
  },
  "message": "Lấy danh sách nhật ký điểm thành công"
}
```

---

## 10. Complaints — Khiếu nại điểm phạt

### 10.1. Danh sách khiếu nại — `GET /api/complaints`
- **Quyền:** Mọi user đã đăng nhập *(`DESIGNER` chỉ thấy khiếu nại của mình; `ADMIN`/`FULFILL` thấy tất cả)*
- **Query params:** `page`, `limit`, `status` (`PENDING` | `ACCEPTED` | `REJECTED`), `userId`

```bash
curl "$BASE_URL/api/complaints?status=PENDING" \
  -H "Authorization: Bearer $TOKEN"
```

**Response `200`:**
```json
{
  "success": true,
  "data": {
    "complaints": [
      {
        "id": "cmp-uuid-1",
        "scoreLogId": "score-uuid-1",
        "userId": "d0000000-0000-4000-8000-000000000003",
        "content": "Trong brief ban đầu khách ghi đúng chữ này, mong Admin xem lại ạ",
        "status": "PENDING",
        "resolvedBy": null,
        "resolvedResponse": null,
        "resolvedAt": null,
        "createdAt": "2026-12-01T03:20:00.000Z",
        "scoreLog": {
          "id": "score-uuid-1",
          "points": -5,
          "reason": "Trả fix đơn ORD-20261201-001: ...",
          "order": {
            "id": "ord-uuid-1",
            "orderCode": "ORD-20261201-001",
            "title": "Thiết kế áo thun Christmas Vintage"
          }
        },
        "user": {
          "id": "d0000000-0000-4000-8000-000000000003",
          "username": "designer",
          "fullName": "Nguyễn Văn Thiết Kế (Des)",
          "qualityPoints": 95
        },
        "resolver": null
      }
    ],
    "meta": {
      "page": 1,
      "limit": 50,
      "total": 1,
      "totalPages": 1
    }
  },
  "message": "Lấy danh sách khiếu nại thành công"
}
```

---

### 10.2. Designer gửi khiếu nại điểm phạt — `POST /api/complaints`
- **Quyền:** `DESIGNER`, `ADMIN`
- **Body:** `scoreLogId` *(bắt buộc)*, `content` *(tối thiểu 5 ký tự)*
- **Lưu ý:** Mỗi `scoreLogId` chỉ gửi được 1 khiếu nại đang `PENDING` hoặc đã `ACCEPTED`.

```bash
curl -X POST "$BASE_URL/api/complaints" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "scoreLogId": "<SCORE_LOG_ID>",
    "content": "Trong brief gốc khách gửi đúng câu chữ đó, không phải lỗi của mình"
  }'
```

**Response `201`:** Trả về object `complaint` mới tạo.

---

### 10.3. Admin giải quyết khiếu nại — `PATCH /api/complaints/:id/resolve`
- **Quyền:** `ADMIN`
- **Body:** `status` *(`ACCEPTED` | `REJECTED`)*, `resolvedResponse?`
- **Nghiệp vụ:** Nếu `ACCEPTED`, hệ thống chạy transaction tự động cộng hoàn **`+5` điểm** vào `user.qualityPoints` và tạo thêm 1 bản ghi `+5` trong `score_logs`.

```bash
curl -X PATCH "$BASE_URL/api/complaints/<COMPLAINT_ID>/resolve" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "status": "ACCEPTED",
    "resolvedResponse": "Đã kiểm tra lại brief, xác nhận hoàn +5 điểm"
  }'
```

**Response `200`:** Trả về object `complaint` đã xử lý kèm `status`, `resolvedAt`, `resolver`.

---

## 11. Upload — Tải ảnh lên Cloudflare R2

### `POST /api/upload`
- **Quyền:** Mọi user đã đăng nhập
- **Content-Type:** `multipart/form-data`
- **Field file:** **`file`** *(chấp nhận JPEG, PNG, WebP, GIF — tối đa **5MB**)*
- **Query / Body tùy chọn:** `folder` *(vd: `mockups`, `proofs`, `previews`, `attachments`; mặc định `general`)*

```bash
curl -X POST "$BASE_URL/api/upload?folder=mockups" \
  -H "Authorization: Bearer $TOKEN" \
  -F "file=@/path/to/mockup.png"
```

**Response `201`:**
```json
{
  "success": true,
  "data": {
    "url": "https://pub-xxx.r2.dev/mockups/1764559000000-a1b2c3d4e5f60708.png"
  },
  "message": "Upload file thành công"
}
```

> **Cách dùng cho FE:** Upload ảnh trước qua `POST /api/upload` $\rightarrow$ lấy `data.url` $\rightarrow$ truyền vào `mockupImageUrl` (tạo đơn), `proofImageUrl` (nạp coin), `deliverablePreviewUrl` (nộp bài), hoặc `attachmentUrl` (bình luận).

---

## 12. Hướng dẫn Ghép Web Frontend (React / Vite)

### 12.1. Cấu hình biến môi trường bên `web/prototype`

Tạo file `.env` trong thư mục `web/prototype`:

```env
VITE_API_BASE_URL=http://localhost:3000/api
# Khi deploy lên Vercel:
# VITE_API_BASE_URL=https://<be-project>.vercel.app/api
```

### 12.2. Tạo helper `apiClient` dùng chung (`src/lib/api.ts`)

```ts
const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000/api';

export function getToken() {
  return localStorage.getItem('access_token');
}

export function setToken(token: string) {
  localStorage.setItem('access_token', token);
}

export function clearToken() {
  localStorage.removeItem('access_token');
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const token = getToken();
  const isFormData = options.body instanceof FormData;

  const headers: Record<string, string> = {
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers as Record<string, string>),
  };

  const res = await fetch(`${API_BASE}${path}`, { ...options, headers });
  const json = await res.json();

  if (res.status === 401) {
    clearToken();
    window.location.href = '/login';
    throw new Error(json.message || 'Phiên đăng nhập đã hết hạn');
  }

  if (!res.ok || !json.success) {
    throw new Error(json.message || 'Có lỗi xảy ra');
  }

  return json.data as T;
}

// Helper upload ảnh lên R2
export async function uploadImage(file: File, folder = 'general'): Promise<string> {
  const form = new FormData();
  form.append('file', file);
  const data = await apiRequest<{ url: string }>(`/upload?folder=${folder}`, {
    method: 'POST',
    body: form,
  });
  return data.url;
}
```

### 12.3. Bảng Mapping 1-1: Màn hình Prototype $\leftrightarrow$ API Backend

| Trang trong `web/prototype` | Hành động trên UI | API cần gọi |
| :--- | :--- | :--- |
| **`LoginPage`** | Đăng nhập | `POST /api/auth/login` (lưu `data.token` và `data.user`) |
| **App Init (Reload trang)** | Khôi phục phiên đăng nhập & cập nhật số dư coin / điểm | `GET /api/auth/me` |
| **`OrderTypesPage`** | Xem bảng giá / Thêm / Sửa / Xóa loại đơn | `GET / POST / PATCH / DELETE /api/order-types` |
| **`UsersPage`** | Xem DS user, tạo user, khóa/mở user | `GET / POST / PATCH / DELETE /api/users` |
| **`UsersPage` (Khách nạp coin)** | Khách gửi phiếu nạp (upload bill trước) | `POST /api/upload?folder=proofs` $\rightarrow$ `POST /api/topups` |
| **`UsersPage` (Admin duyệt nạp)** | Admin xem & duyệt/từ chối phiếu nạp | `GET /api/topups` $\rightarrow$ `PATCH /api/topups/:id/review` |
| **`OrdersPage` (Khách tạo đơn)** | Upload mockup $\rightarrow$ tạo đơn | `POST /api/upload?folder=mockups` $\rightarrow$ `POST /api/orders` |
| **`OrdersPage` (Fulfill chia đơn)** | Load DS Designer $\rightarrow$ chia đơn | `GET /api/users?role=DESIGNER&isActive=true` $\rightarrow$ `PATCH /api/orders/:id/assign` |
| **`OrdersPage` (Khách duyệt đơn)** | Nghiệm thu hoàn thành / Trả fix | `PATCH /api/orders/:id/customer-review` |
| **`DesignerPage`** | Xem đơn của tôi $\rightarrow$ Nộp link Drive | `GET /api/orders` $\rightarrow$ `PATCH /api/orders/:id/submit` |
| **`ReviewPage` (Fulfill QC)** | Lọc đơn `PENDING_REVIEW` $\rightarrow$ Duyệt / Trả fix | `GET /api/orders?status=PENDING_REVIEW` $\rightarrow$ `PATCH /api/orders/:id/qc-review` |
| **`OrderDetailPage`** | Xem chi tiết + chat comment | `GET /api/orders/:id`, `POST /api/orders/:id/comments` |
| **`ScoresPage`** | Xem lịch sử điểm, gửi/duyệt khiếu nại | `GET /api/scores`, `GET / POST /api/complaints`, `PATCH /api/complaints/:id/resolve` |

### 12.4. Lưu ý Đối chiếu Tên Trường (BE Prisma $\leftrightarrow$ Prototype `types.ts`)

Một số tên trường trên Backend dùng chuẩn rõ nghĩa hơn so với mock ở Prototype. Khi ghép `useStore.ts` sang API thật, chỉ cần map nhẹ các trường sau:

| Model | Trường ở Backend (API JSON) | Trường cũ ở Prototype (`types.ts`) |
| :--- | :--- | :--- |
| **`User`** | `fullName`, `avatarUrl`, `isActive` | `name`, `avatar`, `active` |
| **`TopupRequest`** | `proofImageUrl`, `user.fullName` | `proofImage`, `userName` |
| **`Order`** | `orderCode`, `customerDriveLink`, `mockupImageUrl`, `deadlineAt` | `code`, `driveLink`, `mockup`, `deadline` |
| **`Order` (quan hệ)** | `orderType.code`, `orderType.name`, `customer.fullName`, `assignee.fullName` | `orderTypeCode`, `orderTypeName`, `customerName`, `assigneeName` |
| **`OrderComment`** | `orderId`, `user.fullName`, `user.role` | `taskId`, `userName`, `userRole` |
| **`ScoreLog`** | `createdBy`, `creator.fullName`, `user.fullName` | `by`, `userName` |

> **Gợi ý gọn nhất khi ghép:** Nên cập nhật thẳng interface bên FE theo tên trường của BE (hoặc viết 1 hàm `mapOrderFromApi(raw)` duy nhất ở tầng service FE) để tránh lặp code.

### 12.5. Luồng Test End-to-End (E2E) đầy đủ cho FE & QA

1. **Admin đăng nhập** (`admin` / `123456`) $\rightarrow$ gọi `GET /api/order-types` lấy `id` loại `2D` (1 coin).
2. **Customer đăng nhập** (`customer` / `123456`):
   - Gọi `POST /api/topups` nạp thêm coin $\rightarrow$ Admin gọi `PATCH /api/topups/:id/review` (`APPROVED`) $\rightarrow$ `GET /api/auth/me` thấy `coinBalance` tăng.
   - Gọi `POST /api/orders` tạo đơn mới $\rightarrow$ thấy `coinBalance` bị trừ `1` coin, đơn ở trạng thái `CREATED`.
3. **Fulfill đăng nhập** (`fulfill` / `123456`):
   - Gọi `GET /api/users?role=DESIGNER` lấy `assigneeId`.
   - Gọi `PATCH /api/orders/:id/assign` $\rightarrow$ đơn chuyển `IN_PROGRESS`.
4. **Designer đăng nhập** (`designer` / `123456`):
   - Gọi `GET /api/orders` thấy đơn được chia.
   - Gọi `PATCH /api/orders/:id/submit` nộp link Google Drive $\rightarrow$ đơn chuyển `PENDING_REVIEW`.
5. **Fulfill QC:**
   - Gọi `PATCH /api/orders/:id/qc-review` với `action: "REJECT"` $\rightarrow$ đơn về `NEED_FIX`, `GET /api/scores` có log `-5đ`, Designer còn `95đ`.
   - Designer gửi khiếu nại `POST /api/complaints` $\rightarrow$ Admin duyệt `PATCH /api/complaints/:id/resolve` (`ACCEPTED`) $\rightarrow$ Designer hồi về `100đ`.
   - Designer nộp lại `PATCH /api/orders/:id/submit` $\rightarrow$ Fulfill duyệt `action: "APPROVE"` $\rightarrow$ đơn sang `CUSTOMER_REVIEW`.
6. **Customer nghiệm thu:**
   - Gọi `PATCH /api/orders/:id/customer-review` với `action: "APPROVE"` $\rightarrow$ đơn chuyển `COMPLETED` (hoàn tất vòng đời).
