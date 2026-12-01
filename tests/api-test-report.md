# Báo cáo Kết quả Kiểm thử API Tự động (`BE-nodejs`)

- **Thời gian chạy:** 2026-12-01T04:15:48.441Z
- **Base URL:** `http://localhost:3000`
- **Run Tag:** `tmx46ooo0`
- **Tổng số test case:** 52
- **PASS:** 51 | **FAIL:** 1 | **SKIP:** 0
- **Tổng thời gian:** 27.12s
- **Dọn dẹp DB:** CLEANED (xóa 2 order, 2 topup, 2 scoreLog, 1 complaint, 4 comment; khôi phục coinBalance & qualityPoints)
- **Log cURL chi tiết:** `tests/api-curl-logs.md`

## Chi tiết theo Checklist

| Mã TC | Nhóm | Endpoint | Vai trò | Kịch bản | Trạng thái | Thời gian | Ghi chú |
| :--- | :--- | :--- | :--- | :--- | :---: | ---: | :--- |
| `TC-01` | Health | `GET /api/health` | Public | Kiểm tra server đang hoạt động | ✅ PASS | 27ms | appEnv=dev |
| `TC-02` | Auth | `POST /api/auth/login` | ADMIN | Đăng nhập bằng username admin | ✅ PASS | 338ms | OK |
| `TC-03` | Auth | `POST /api/auth/login` | FULFILL | Đăng nhập bằng email fulfill@gmail.com | ✅ PASS | 150ms | OK |
| `TC-04` | Auth | `POST /api/auth/login` | DESIGNER | Đăng nhập bằng username designer | ✅ PASS | 168ms | OK |
| `TC-05` | Auth | `POST /api/auth/login` | CUSTOMER | Đăng nhập bằng username customer | ✅ PASS | 147ms | OK |
| `TC-06` | Auth | `POST /api/auth/login` | Public | Đăng nhập sai mật khẩu trả về 401 | ✅ PASS | 152ms | OK |
| `TC-07` | Auth | `POST /api/auth/register` | Public | Đăng ký tài khoản test mới hợp lệ | ✅ PASS | 382ms | OK |
| `TC-08` | Auth | `POST /api/auth/register` | Public | Đăng ký trùng username/email trả về 409 | ✅ PASS | 72ms | OK |
| `TC-09` | Auth | `POST /api/auth/register` | Public | Đăng ký sai validation trả về 400 | ✅ PASS | 5ms | OK |
| `TC-10` | Auth | `GET /api/auth/me` | Public | Gọi /me không có token trả về 401 | ✅ PASS | 2ms | OK |
| `TC-11` | Auth | `GET /api/auth/me` | CUSTOMER (test) | Lấy thông tin user test vừa đăng ký | ✅ PASS | 165ms | OK |
| `TC-12` | Auth | `POST /api/auth/change-password` | CUSTOMER (test) | Đổi mật khẩu và đăng nhập lại thành công | ✅ PASS | 588ms | OK |
| `TC-13` | Users | `GET /api/users` | ADMIN | Lấy danh sách users lọc role=DESIGNER | ✅ PASS | 231ms | OK |
| `TC-14` | Users | `GET /api/users/:id` | ADMIN | Lấy chi tiết user test | ✅ PASS | 74ms | OK |
| `TC-15` | Users | `POST /api/users` | CUSTOMER | Customer tạo user bị chặn 403 (RBAC) | ✅ PASS | 2ms | OK |
| `TC-16` | Users | `POST /api/users` | ADMIN | Admin tạo mới user vai trò DESIGNER | ✅ PASS | 374ms | OK |
| `TC-17` | Users | `PATCH /api/users/:id` | ADMIN | Admin cập nhật thông tin user test | ✅ PASS | 173ms | OK |
| `TC-18` | Users | `DELETE /api/users/:id` | ADMIN | Admin xóa 2 user test tạm | ✅ PASS | 224ms | Đã xóa 2 user test |
| `TC-19` | OrderTypes | `GET /api/order-types` | CUSTOMER | Lấy danh sách loại đơn hàng | ✅ PASS | 147ms | 2 loại đơn |
| `TC-20` | OrderTypes | `POST /api/order-types` | CUSTOMER | Customer tạo loại đơn bị chặn 403 (RBAC) | ✅ PASS | 2ms | OK |
| `TC-21` | OrderTypes | `POST /api/order-types` | ADMIN | Admin tạo loại đơn test mới (coinCost: 5) | ✅ PASS | 289ms | OK |
| `TC-22` | OrderTypes | `GET /api/order-types/:id` | ADMIN | Lấy chi tiết loại đơn test vừa tạo | ✅ PASS | 171ms | OK |
| `TC-23` | OrderTypes | `PATCH /api/order-types/:id` | ADMIN | Admin cập nhật giá coin thành 3 | ✅ PASS | 154ms | OK |
| `TC-24` | Topups | `POST /api/topups` | CUSTOMER | Customer tạo phiếu nạp 20 coin | ✅ PASS | 696ms | OK |
| `TC-25` | Topups | `GET /api/topups` | CUSTOMER | Customer xem danh sách phiếu nạp | ✅ PASS | 312ms | OK |
| `TC-26` | Topups | `GET /api/topups/:id` | CUSTOMER | Customer xem chi tiết phiếu nạp | ✅ PASS | 260ms | OK |
| `TC-27` | Topups | `PATCH /api/topups/:id/review` | CUSTOMER | Customer tự duyệt phiếu nạp bị chặn 403 (RBAC) | ✅ PASS | 4ms | OK |
| `TC-28` | Topups | `PATCH /api/topups/:id/review` | ADMIN | Admin duyệt APPROVED và xác minh cộng +20 coin | ✅ PASS | 1019ms | coinBalance: 67 -> 87 |
| `TC-29` | Topups | `PATCH /api/topups/:id/review` | ADMIN | Tạo phiếu nạp 10 coin và Admin từ chối REJECTED | ✅ PASS | 1147ms | OK |
| `TC-30` | Orders | `POST /api/orders` | CUSTOMER | Customer tạo đơn hàng mới và xác minh trừ -3 coin | ✅ PASS | 1637ms | orderCode=ORD-20261201-003, coin: 87 -> 84 |
| `TC-31` | Orders | `GET /api/orders` | CUSTOMER | Customer lấy danh sách đơn hàng | ✅ PASS | 389ms | OK |
| `TC-32` | Orders | `GET /api/orders/:id` | ADMIN | Lấy chi tiết đơn hàng | ✅ PASS | 427ms | OK |
| `TC-33` | Orders | `PATCH /api/orders/:id/assign` | CUSTOMER | Customer chia đơn bị chặn 403 (RBAC) | ✅ PASS | 4ms | OK |
| `TC-34` | Orders | `PATCH /api/orders/:id/assign` | FULFILL | Fulfill chia đơn cho Designer -> IN_PROGRESS | ✅ PASS | 1045ms | OK |
| `TC-35` | Orders | `PATCH /api/orders/:id/submit` | DESIGNER | Designer nộp bài lần 1 -> PENDING_REVIEW | ✅ PASS | 694ms | OK |
| `TC-36` | Orders | `PATCH /api/orders/:id/qc-review` | FULFILL | Fulfill QC trả fix nội bộ -> NEED_FIX & trừ -5 điểm | ✅ PASS | 1567ms | qualityPoints: 100 -> 95 |
| `TC-37` | Orders | `PATCH /api/orders/:id/submit` | DESIGNER | Designer sửa và nộp bài lần 2 -> PENDING_REVIEW | ✅ PASS | 681ms | OK |
| `TC-38` | Orders | `PATCH /api/orders/:id/qc-review` | FULFILL | Fulfill QC duyệt đạt -> CUSTOMER_REVIEW | ✅ PASS | 1091ms | OK |
| `TC-39` | Orders | `PATCH /api/orders/:id/customer-review` | CUSTOMER | Khách hàng yêu cầu sửa -> CUSTOMER_FIX | ✅ PASS | 863ms | OK |
| `TC-40` | Orders | `PATCH /api/orders/:id/submit` | DESIGNER | Designer nộp bài lần 3 -> PENDING_REVIEW | ✅ PASS | 806ms | OK |
| `TC-41` | Orders | `PATCH /api/orders/:id/qc-review` | FULFILL | Fulfill QC duyệt đạt lần 2 -> CUSTOMER_REVIEW | ✅ PASS | 756ms | OK |
| `TC-42` | Orders | `PATCH /api/orders/:id/customer-review` | CUSTOMER | Khách hàng nghiệm thu hoàn thành -> COMPLETED | ✅ PASS | 951ms | OK |
| `TC-43` | Orders | `POST /api/orders/:id/comments` | CUSTOMER | Gửi bình luận vào đơn hàng | ✅ PASS | 684ms | OK |
| `TC-44` | Orders | `PATCH /api/orders/:id/status` | ADMIN | Tạo đơn thứ 2 và Admin đổi trạng thái sang CANCELLED | ✅ PASS | 1839ms | OK |
| `TC-45` | Scores | `GET /api/scores` | DESIGNER | Xác minh có bản ghi trừ -5 điểm từ bước QC trả fix | ✅ PASS | 689ms | scoreLogId=5b27c12f-30f6-4bde-a9ae-b2b2dbbed2ff |
| `TC-46` | Complaints | `POST /api/complaints` | DESIGNER | Designer gửi khiếu nại cho điểm phạt -5 | ✅ PASS | 997ms | OK |
| `TC-47` | Complaints | `GET /api/complaints` | DESIGNER | Designer xem danh sách khiếu nại của mình | ✅ PASS | 604ms | OK |
| `TC-48` | Complaints | `PATCH /api/complaints/:id/resolve` | DESIGNER | Designer tự duyệt khiếu nại bị chặn 403 (RBAC) | ✅ PASS | 4ms | OK |
| `TC-49` | Complaints | `PATCH /api/complaints/:id/resolve` | ADMIN | Admin chấp thuận khiếu nại và xác minh hoàn +5 điểm | ✅ PASS | 1563ms | qualityPoints: 95 -> 100 |
| `TC-50` | Upload | `POST /api/upload` | ADMIN | Gọi upload không đính kèm file trả về 400 | ✅ PASS | 2ms | OK |
| `TC-51` | Upload | `POST /api/upload` | ADMIN | Upload ảnh mẫu sample.png lên Cloudflare R2 | ❌ FAIL | 134ms | Expected 201 + url, got 500: write EPROTO 00C8410B02000000:error:0A000410:SSL routines:ssl3_read_bytes:ssl/tls alert handshake failure:../deps/openssl/openssl/ssl/record/rec_layer_s3.c:918:SSL alert number 40  |
| `TC-52` | OrderTypes | `DELETE /api/order-types/:id` | ADMIN | Dọn dẹp loại đơn test (xóa hoặc vô hiệu hóa) | ✅ PASS | 177ms | Đã xóa hoàn toàn |
