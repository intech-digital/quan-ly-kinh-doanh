# Quản lý Kinh doanh — INTECH

Legacy Sales Management System cho INTECH Service và INSTI: khách hàng, cơ hội kinh doanh, chăm sóc, báo giá đính kèm, KPI, báo cáo và cảnh báo. Repository dùng để tiếp quản, bảo trì và phân tích hệ thống cũ; chưa chuyển sang Enterprise Platform.

Repository hiện **Public** theo lựa chọn của chủ sở hữu sau bàn giao. Các file cấu hình riêng tư, database và dữ liệu thật vẫn phải nằm ngoài Git.

## Stack và kiến trúc hiện tại

Frontend HTML/CSS/JavaScript thuần tại `public/index.html`; backend Node.js CommonJS tại `api/`; Production dùng Upstash Redis qua REST và Vercel Functions. Email dùng Nodemailer/SMTP; AI gọi Anthropic. Local dùng JSON và chặn Redis/SMTP/AI bên ngoài.

Trình duyệt gọi `/api/*`, giữ session ký HMAC trong localStorage, đồng bộ tài liệu theo `rev/epoch` bằng polling. Backend áp dụng vai trò và công ty. Đây là phân tích từ source, không phải xác nhận toàn bộ phân quyền Production.

```text
api/                         API và thư viện legacy
public/                      Giao diện hiện tại và template email
lib/runtime.js               Chế độ Local/Test và đường dẫn sandbox
data/du-lieu-crm.example.json Dữ liệu hoàn toàn giả
scripts/                     Khởi tạo Local, syntax và repository guard
tests/                       Smoke test HTTP trong thư mục tạm
docs/                        Kiến trúc, nghiệp vụ, API, dữ liệu, bảo mật, vận hành
.github/                     CI, Issue và Pull Request template
.env.example                 Danh mục biến môi trường, không có secret thật
dev-server.js                HTTP adapter chỉ lắng nghe 127.0.0.1
vercel.json                  Cấu hình gốc, không thay đổi trong tiếp quản
```

## Cài đặt và chạy Local

Yêu cầu Node.js **24.22.1** (dòng 24 LTS), npm và Git. Phiên bản đã kiểm chứng tại máy tiếp quản: npm 11.19.1, Git 2.55.0. Node được thống nhất trong `.nvmrc`, `engines` và CI; [lịch hỗ trợ chính thức](https://github.com/nodejs/Release/blob/main/schedule.json).

```sh
git clone https://github.com/intech-digital/quan-ly-kinh-doanh.git
cd quan-ly-kinh-doanh
npm ci --ignore-scripts
npm run setup:local
npm run dev
```

Trên PowerShell nếu execution policy chặn `npm.ps1`, dùng `npm.cmd` cho các lệnh npm; không cần thay đổi policy. Mở **http://127.0.0.1:3000**. Script khởi tạo tạo `.env.development.local` bằng secret ngẫu nhiên và không ghi đè file đã có. Đọc `SETUP_CODE` trong editor, nhập vào màn hình Khởi tạo hệ thống cùng tên/tài khoản/mật khẩu **giả**. Sau đó đăng nhập và vào **Cài đặt → Sao lưu & nhập dữ liệu → Nạp dữ liệu CRM**.

Local luôn trả fixture gồm 2 khách hàng, 2 cơ hội và cấu hình cảnh báo; chữ mô tả số lượng CRM cũ trên UI chưa đổi. Database sandbox là `.data/sandbox/dev-db.json`, email xem trước là `.data/sandbox/outbox.json`. File `.data/dev-db.json` và CRM thật cũ được giữ nguyên. Không sao chép CRM thật để chạy thử.

`dev-server.js` chỉ đọc `.env.development.local`, **không đọc `.env.local`**. Nó ép `APP_MODE=local/test`, bỏ qua Redis/AI credentials, chặn SMTP cả khi `MAIL_VERIFY` được kế thừa và từ chối chạy trong Vercel/Production. Không đặt biến Vercel vào cấu hình Local. Danh mục biến và mặc định: [.env.example](.env.example); chi tiết: [Local Development](docs/operations/LOCAL-DEVELOPMENT.md).

## Kiểm thử và CI

```sh
npm run check
npm test
npm run security:check
npm run audit
```

Test dùng `node:test`, server cổng ngẫu nhiên, database trong thư mục tạm, tài khoản giả và chặn kết nối ra ngoài. Không dùng `.data/` của người vận hành. Có kiểm tra đăng nhập, phân quyền cơ bản, đọc/ghi/backup/import giả, file đính kèm, mất CRM, password/session, email dry-run và AI offline.

CI chỉ kiểm tra cú pháp, test trên Ubuntu/Windows, quét lịch sử Git bằng Gitleaks và dependency audit; quyền `contents: read`, không có Production secret hoặc deploy. Nodemailer đã được nâng từ 6.10.1 lên **10.6.7**, pin phiên bản và cập nhật lockfile để sửa lỗi dependency-audit. Có test tương thích CommonJS, template/MIME tiếng Việt, cấu hình SMTP, xác thực và gửi/nhận lỗi qua SMTP giả hoàn toàn trong bộ nhớ. Không bỏ qua hoặc hạ ngưỡng audit. Xem [Security Audit](docs/security/SECURITY-AUDIT.md) và [ghi nhận sửa CI](docs/operations/CI-DEPENDENCY-FIX.md).

## Quy trình phát triển

GitHub Flow: `main` ổn định; làm việc ở `feature/*`, `fix/*`, `chore/*`, `docs/*`, `refactor/*`, tạo Pull Request, kiểm tra CI và merge sau khi đánh giá. Dùng Conventional Commits: `feat:`, `fix:`, `chore:`, `docs:`, `test:`, `refactor:`, `ci:`, `perf:`. Template yêu cầu phạm vi, ảnh UI với dữ liệu giả, kiểm chứng, bảo mật và migration/rollback. Không force push. Không yêu cầu số người duyệt khiến developer duy nhất bị khóa; trạng thái bảo vệ nhánh xem báo cáo bàn giao.

## Bảo mật và giới hạn vận hành

Không commit `.env*` trừ example, `.secret-*`, `.vercel/`, `.data/`, CRM thật, backup, log triển khai hoặc script triển khai cũ. `.gitignore` không loại được file đã tracked; chạy repository guard và Gitleaks trước push, đồng thời đọc diff kiểm tra dữ liệu thật. Quét sạch không bảo đảm tuyệt đối an toàn.

Backup `/api/backup` chỉ gồm `docs`; **thiếu password hash, file đính kèm, hộp thư mã hóa, chăm sóc nhân sự và metadata riêng**. Chưa phải phương án disaster recovery. Không đổi `AUTH_SECRET` Production tùy tiện vì dùng cho cả session và mã hóa hộp thư. Không ghi Production Redis, gửi email thật, gọi AI thật hoặc deploy/link Vercel trong đợt tiếp quản này.

## Tài liệu và định hướng

- [Kiến trúc As-Is](docs/architecture/AS-IS.md), [chức năng](docs/business/FEATURE-INVENTORY.md), [API](docs/api/API-INVENTORY.md), [dữ liệu](docs/database/DATA-OVERVIEW.md).
- [Bảo mật](docs/security/SECURITY-AUDIT.md), [checklist bàn giao](docs/operations/SYSTEM-HANDOVER.md), [backlog](docs/operations/BACKLOG.md), [quy tắc Coding Agent](AGENTS.md).
- [Roadmap](docs/ROADMAP.md): React/TypeScript, ASP.NET Core .NET, Modular Monolith, PostgreSQL, ERP/IoT/AI là **định hướng tương lai**, chưa triển khai.
