# Checklist Kịch bản Kiểm thử API (`BE-nodejs`)

> Tài liệu checklist chuẩn hóa cho toàn bộ 9 nhóm API của **Design Order & Workflow Management System**.  
> Chạy tự động toàn bộ checklist bằng lệnh: `pnpm run test:api` (trong thư mục `BE-nodejs`).

---

## 1. Health Check
| Mã TC | Endpoint | Vai trò | Kịch bản kiểm thử | Kết quả mong đợi |
| :--- | :--- | :--- | :--- | :--- |
| `TC-01` | `GET /api/health` | Public | Kiểm tra trạng thái hoạt động của server | `200`, `success: true`, có `data.appEnv`, `data.timestamp`, `data.uptime` |

## 2. Auth — Đăng ký, Đăng nhập, Profile, Đổi mật khẩu
| Mã TC | Endpoint | Vai trò | Kịch bản kiểm thử | Kết quả mong đợi |
| :--- | :--- | :--- | :--- | :--- |
| `TC-02` | `POST /api/auth/login` | `ADMIN` | Đăng nhập bằng username `admin` | `200`, có `data.token` và `data.user.role === 'ADMIN'` |
| `TC-03` | `POST /api/auth/login` | `FULFILL` | Đăng nhập bằng email `fulfill@gmail.com` | `200`, có `data.token` và `data.user.role === 'FULFILL'` |
| `TC-04` | `POST /api/auth/login` | `DESIGNER` | Đăng nhập bằng username `designer` | `200`, có `data.token` và `data.user.role === 'DESIGNER'` |
| `TC-05` | `POST /api/auth/login` | `CUSTOMER` | Đăng nhập bằng username `customer` | `200`, có `data.token` và `data.user.role === 'CUSTOMER'` |
| `TC-06` | `POST /api/auth/login` | Public | Đăng nhập sai mật khẩu | `401`, `success: false` |
| `TC-07` | `POST /api/auth/register` | Public | Đăng ký tài khoản test mới hợp lệ | `201`, `data.user.role === 'CUSTOMER'`, có `data.token` |
| `TC-08` | `POST /api/auth/register` | Public | Đăng ký trùng `username`/`email` vừa tạo | `409`, `success: false` |
| `TC-09` | `POST /api/auth/register` | Public | Đăng ký thiếu trường bắt buộc / email sai định dạng | `400`, `success: false`, có `errors` |
| `TC-10` | `GET /api/auth/me` | Public | Gọi `/me` không gửi JWT token | `401`, `success: false` |
| `TC-11` | `GET /api/auth/me` | `CUSTOMER` (test) | Lấy thông tin user vừa đăng ký | `200`, `data.username` khớp user test |
| `TC-12` | `POST /api/auth/change-password` | `CUSTOMER` (test) | Đổi mật khẩu cho user test và đăng nhập lại bằng mật khẩu mới | `200`, đăng nhập lại bằng mật khẩu mới thành công (`200`) |

## 3. Users — Quản lý tài khoản & RBAC
| Mã TC | Endpoint | Vai trò | Kịch bản kiểm thử | Kết quả mong đợi |
| :--- | :--- | :--- | :--- | :--- |
| `TC-13` | `GET /api/users` | `ADMIN` | Lấy danh sách users (có filter `role=DESIGNER`) | `200`, `data.users` là mảng, toàn bộ có `role === 'DESIGNER'`, có `data.meta` |
| `TC-14` | `GET /api/users/:id` | `ADMIN` | Lấy chi tiết user test | `200`, `data.id` khớp user test |
| `TC-15` | `POST /api/users` | `CUSTOMER` | Customer cố tình gọi API tạo user (kiểm tra RBAC) | `403`, `success: false` |
| `TC-16` | `POST /api/users` | `ADMIN` | Admin tạo mới một user vai trò `DESIGNER` | `201`, `data.role === 'DESIGNER'`, `data.qualityPoints === 100` |
| `TC-17` | `PATCH /api/users/:id` | `ADMIN` | Admin cập nhật `fullName` và `description` cho user mới tạo | `200`, `data.fullName` đã thay đổi đúng |
| `TC-18` | `DELETE /api/users/:id` | `ADMIN` | Admin xóa các user test tạm (dọn dẹp) | `200`, `success: true` |

## 4. Order Types — Loại đơn hàng & Bảng giá Coin
| Mã TC | Endpoint | Vai trò | Kịch bản kiểm thử | Kết quả mong đợi |
| :--- | :--- | :--- | :--- | :--- |
| `TC-19` | `GET /api/order-types` | `CUSTOMER` | Lấy danh sách loại đơn hàng đang kích hoạt | `200`, `data` là mảng |
| `TC-20` | `POST /api/order-types` | `CUSTOMER` | Customer cố tình tạo loại đơn hàng mới (kiểm tra RBAC) | `403`, `success: false` |
| `TC-21` | `POST /api/order-types` | `ADMIN` | Admin tạo loại đơn hàng test mới (`coinCost: 5`) | `201`, `data.coinCost === 5` |
| `TC-22` | `GET /api/order-types/:id` | `ADMIN` | Lấy chi tiết loại đơn hàng test vừa tạo | `200`, `data.id` khớp |
| `TC-23` | `PATCH /api/order-types/:id` | `ADMIN` | Admin cập nhật giá coin thành `3` | `200`, `data.coinCost === 3` |

## 5. Topups — Nạp Coin & Duyệt phiếu nạp
| Mã TC | Endpoint | Vai trò | Kịch bản kiểm thử | Kết quả mong đợi |
| :--- | :--- | :--- | :--- | :--- |
| `TC-24` | `POST /api/topups` | `CUSTOMER` | Customer tạo phiếu nạp `20` coin | `201`, `data.status === 'PENDING'`, `data.amount === 20` |
| `TC-25` | `GET /api/topups` | `CUSTOMER` | Customer xem danh sách phiếu nạp của mình | `200`, có phiếu vừa tạo trong `data.topups` |
| `TC-26` | `GET /api/topups/:id` | `CUSTOMER` | Customer xem chi tiết phiếu nạp | `200`, `data.id` khớp |
| `TC-27` | `PATCH /api/topups/:id/review` | `CUSTOMER` | Customer cố tình tự duyệt phiếu nạp (kiểm tra RBAC) | `403`, `success: false` |
| `TC-28` | `PATCH /api/topups/:id/review` | `ADMIN` | Admin duyệt `APPROVED` phiếu nạp `20` coin | `200`, `data.status === 'APPROVED'`, `coinBalance` của Customer tăng `+20` |
| `TC-29` | `PATCH /api/topups/:id/review` | `ADMIN` | Tạo phiếu nạp `10` coin và Admin từ chối `REJECTED` | `200`, `data.status === 'REJECTED'`, `coinBalance` của Customer không đổi |

## 6. Orders — Vòng đời Đơn hàng E2E, Phân quyền & Bình luận
| Mã TC | Endpoint | Vai trò | Kịch bản kiểm thử | Kết quả mong đợi |
| :--- | :--- | :--- | :--- | :--- |
| `TC-30` | `POST /api/orders` | `CUSTOMER` | Customer tạo đơn hàng với loại đơn test (`3` coin) | `201`, `data.status === 'CREATED'`, `coinBalance` của Customer giảm `-3` |
| `TC-31` | `GET /api/orders` | `CUSTOMER` | Customer lấy danh sách đơn hàng | `200`, tìm thấy đơn vừa tạo trong `data.orders` |
| `TC-32` | `GET /api/orders/:id` | `ADMIN` | Lấy chi tiết đơn hàng vừa tạo | `200`, `data.id` khớp |
| `TC-33` | `PATCH /api/orders/:id/assign` | `CUSTOMER` | Customer cố tình chia đơn cho Designer (kiểm tra RBAC) | `403`, `success: false` |
| `TC-34` | `PATCH /api/orders/:id/assign` | `FULFILL` | Fulfill chia đơn cho `DESIGNER` kèm `deadlineAt` | `200`, `data.status === 'IN_PROGRESS'`, `data.assigneeId` khớp Designer |
| `TC-35` | `PATCH /api/orders/:id/submit` | `DESIGNER` | Designer nộp bài lần 1 với link Drive | `200`, `data.status === 'PENDING_REVIEW'` |
| `TC-36` | `PATCH /api/orders/:id/qc-review` | `FULFILL` | Fulfill QC trả fix nội bộ (`action: REJECT`) | `200`, `data.status === 'NEED_FIX'`, `qualityPoints` của Designer giảm `-5` |
| `TC-37` | `PATCH /api/orders/:id/submit` | `DESIGNER` | Designer sửa và nộp bài lần 2 | `200`, `data.status === 'PENDING_REVIEW'` |
| `TC-38` | `PATCH /api/orders/:id/qc-review` | `FULFILL` | Fulfill QC duyệt đạt (`action: APPROVE`) | `200`, `data.status === 'CUSTOMER_REVIEW'` |
| `TC-39` | `PATCH /api/orders/:id/customer-review` | `CUSTOMER` | Khách hàng yêu cầu sửa (`action: REJECT`) | `200`, `data.status === 'CUSTOMER_FIX'` |
| `TC-40` | `PATCH /api/orders/:id/submit` | `DESIGNER` | Designer nộp bài lần 3 sau khi khách yêu cầu sửa | `200`, `data.status === 'PENDING_REVIEW'` |
| `TC-41` | `PATCH /api/orders/:id/qc-review` | `FULFILL` | Fulfill QC duyệt đạt lần 2 (`action: APPROVE`) | `200`, `data.status === 'CUSTOMER_REVIEW'` |
| `TC-42` | `PATCH /api/orders/:id/customer-review` | `CUSTOMER` | Khách hàng nghiệm thu hoàn thành (`action: APPROVE`) | `200`, `data.status === 'COMPLETED'` |
| `TC-43` | `POST /api/orders/:id/comments` | `CUSTOMER` | Gửi bình luận vào đơn hàng | `201`, `data.content` khớp |
| `TC-44` | `PATCH /api/orders/:id/status` | `ADMIN` | Tạo đơn thứ 2 và Admin đổi trạng thái thủ công sang `CANCELLED` | `200`, `data.status === 'CANCELLED'` |

## 7. Scores — Nhật ký điểm chất lượng Designer
| Mã TC | Endpoint | Vai trò | Kịch bản kiểm thử | Kết quả mong đợi |
| :--- | :--- | :--- | :--- | :--- |
| `TC-45` | `GET /api/scores` | `DESIGNER` | Lấy lịch sử điểm chất lượng lọc theo `orderId` của đơn bị trả fix (`TC-36`) | `200`, tìm thấy bản ghi `scoreLog` có `points === -5` |

## 8. Complaints — Khiếu nại điểm phạt
| Mã TC | Endpoint | Vai trò | Kịch bản kiểm thử | Kết quả mong đợi |
| :--- | :--- | :--- | :--- | :--- |
| `TC-46` | `POST /api/complaints` | `DESIGNER` | Designer gửi khiếu nại cho bản ghi trừ điểm `-5` (`TC-45`) | `201`, `data.status === 'PENDING'` |
| `TC-47` | `GET /api/complaints` | `DESIGNER` | Designer xem danh sách khiếu nại của mình | `200`, tìm thấy đơn khiếu nại vừa tạo |
| `TC-48` | `PATCH /api/complaints/:id/resolve` | `DESIGNER` | Designer cố tình tự duyệt khiếu nại (kiểm tra RBAC) | `403`, `success: false` |
| `TC-49` | `PATCH /api/complaints/:id/resolve` | `ADMIN` | Admin chấp thuận khiếu nại (`status: ACCEPTED`) | `200`, `data.status === 'ACCEPTED'`, `qualityPoints` của Designer được hoàn `+5` |

## 9. Upload — Tải ảnh lên Cloudflare R2 & Dọn dẹp
| Mã TC | Endpoint | Vai trò | Kịch bản kiểm thử | Kết quả mong đợi |
| :--- | :--- | :--- | :--- | :--- |
| `TC-50` | `POST /api/upload` | `ADMIN` | Gọi upload không đính kèm file (validation) | `400`, `success: false` |
| `TC-51` | `POST /api/upload` | `ADMIN` | Upload ảnh mẫu `sample.png` lên Cloudflare R2 | `201`, có `data.url` hợp lệ *(hoặc ghi nhận rõ nếu R2 chưa cấu hình / mất mạng)* |
| `TC-52` | `DELETE /api/order-types/:id` | `ADMIN` | Xóa loại đơn hàng test (hoặc vô hiệu hóa nếu đã gắn với đơn) | `200` (hoặc `400`/`409` nếu đang có đơn tham chiếu — sẽ chuyển sang `PATCH isActive: false`) |
