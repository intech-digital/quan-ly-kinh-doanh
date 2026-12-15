# Kiến trúc hiện tại — As-Is

Ngày đánh giá: 2026-12-15. Phạm vi: source nhận bàn giao và Local cô lập; không truy cập runtime Production.

## Thành phần và luồng

```mermaid
flowchart LR
  UI[HTML/CSS/JS + localStorage session] -->|HTTP /api/*| API[Node CommonJS handlers]
  API --> AUTH[_lib: HMAC / scrypt / RBAC]
  AUTH -->|Production REST pipeline| Redis[Upstash Redis]
  AUTH -->|Local/Test offline| JSON[JSON sandbox hoặc database tạm]
  API --> CRM[CRM file riêng theo môi trường]
  API -->|Production có cấu hình| SMTP[Nodemailer / SMTP]
  API -->|Production có cấu hình| AI[Anthropic API]
```

**Phân tích từ source:** `public/index.html` chứa CSS, UI, routing theo hash và adapter `window.claude.use('db'/'assets')`; đây là adapter nội bộ gọi API, không phải dependency SDK Claude. `AUTH` quản lý login/setup/password/backup/CRM/email/AI. Polling `/api/rev` mặc định 5 giây khi hiển thị, 30 giây khi tab ẩn; `/api/data` đồng bộ tài liệu theo rev, epoch và trang 500 paths.

API export CommonJS handler bọc `L.wrap`; `_lib.js` ký session HMAC SHA-256, băm mật khẩu scrypt, kiểm tra vai trò/công ty, lưu tài liệu. Redis pipeline gồm các cấu trúc string/hash/sorted-set. Không thấy SQL, ORM, Express, React hoặc TypeScript trong ứng dụng. Dependency runtime duy nhất là Nodemailer, đã nâng từ 6.10.1 lên 10.6.7 khi xử lý lỗi audit CI sau bàn giao; ứng dụng vẫn dùng CommonJS, không thay routing hoặc nghiệp vụ.

Production được mô tả bởi `vercel.json`: CRM include `data/**`, notify include `public/mailtpl.js`; cron `/api/notify` lúc `0 1 * * *` UTC (08:00 Asia/Saigon). Không sửa file này. Chưa kiểm chứng cron, domain, gói dịch vụ, function limits hoặc backup của nền tảng.

## Local sau chuẩn hóa

`dev-server.js` lắng nghe 127.0.0.1, chỉ đọc `.env.development.local`, ép Local/Test trước khi require API. `lib/runtime.js` chọn JSON sandbox, chặn kết nối tích hợp. CRM Local luôn dùng fixture, không đọc CRM thật dù file thật có sẵn. Test giữ cwd/database trong thư mục tạm và chặn fetch/TCP/TLS outbound.

**Đã kiểm chứng:** HTTP trang chủ/assets, API xác thực, tài liệu giả, backup/import không reset, phân quyền cơ bản, session invalidation, persistence sau restart, lỗi CRM thiếu, email dry-run và AI offline. Chi tiết PASS/FAIL trong báo cáo bàn giao.

## Giới hạn cần phân tích tiếp

- File HTML lớn ghép UI và nghiệp vụ; chưa có test trình duyệt/end-to-end hoặc đo hiệu năng.
- Pipeline ghi Redis không phải transaction xuyên toàn bộ `rev/docs/chg`; cần kiểm tra concurrent updates và lost update.
- JSON Local không mô phỏng đầy đủ Redis, chưa có TTL; không dùng làm backend Production.
- Phân quyền dựa tên sale và unit/bu; cần kiểm tra toàn bộ ma trận vai trò, cfg và file cũ thiếu unit.
- Có host SMTP tùy chỉnh, API AI và cron; cần đánh giá SSRF, quota, xác thực scheduler, quyền riêng tư AI.
- Chưa được cung cấp SLA, topology Production, người sở hữu dịch vụ, số người dùng, lưu lượng và sơ đồ tích hợp ERP đang vận hành.
