# Quy tắc làm việc trong repository INTECH

## Bối cảnh và source

Đây là Legacy Sales Management System đang được tiếp quản, không phải Enterprise Platform mới. Hiện dùng HTML/CSS/JavaScript thuần (`public/index.html`, `public/mailtpl.js`), Node.js CommonJS (`api/`), Upstash Redis REST trên Vercel và JSON Local. Nodemailer gửi SMTP, Anthropic phục vụ AI. `lib/runtime.js` kiểm soát offline và đường dẫn database; `dev-server.js` là HTTP adapter Local.

## Lệnh bắt buộc

Node 24.22.1; `npm ci --ignore-scripts`, `npm run setup:local`, `npm run dev`. PowerShell có thể dùng `npm.cmd`. Trước khi báo hoàn thành: `npm run check`, `npm test`, `npm run security:check`, `npm run audit`; ghi chính xác PASS/FAIL/NOT RUN/BLOCKED. Nodemailer hiện pin 10.6.7 sau yêu cầu sửa CI của chủ hệ thống. Không giấu finding audit; thay đổi major phải có đánh giá tương thích và test phù hợp, không dùng audit fix --force. CI phải được kiểm tra trực tiếp trên GitHub trước khi nói thành công.

## Quy tắc thay đổi

- Giữ CommonJS, `'use strict'`, cách dùng `L.wrap`, `L.fail`, cấu trúc document/path hiện tại. UI giữ JavaScript thuần; tránh đổi formatting hàng loạt trong HTML lớn.
- Giữ routing, tên field, vai trò, công ty và nghiệp vụ ngoài phạm vi yêu cầu. Không di chuyển file ảnh hưởng includeFiles/Vercel.
- Đọc source và tài liệu liên quan trước khi sửa; thay đổi nhỏ, có test phù hợp với rủi ro. Không viết lại bằng React/.NET trong công việc bảo trì thường lệ.
- GitHub Flow với branch feature/fix/chore/docs/refactor, Conventional Commits, Pull Request theo template. Không force push hoặc rewrite lịch sử đã có.

## Dữ liệu và Production

- Không in secret/token/password hoặc dữ liệu khách hàng/nhân viên ra chat, terminal, log, tài liệu hay Issue. Báo cáo chỉ dùng file, dòng, loại rủi ro, mức độ.
- Không commit `.env*` trừ `.env.example`, `.data/`, `.vercel/`, `.secret-*`, CRM thật, log/backup, script triển khai legacy. `.gitignore` không bảo vệ file đã tracked; kiểm tra cả lịch sử.
- Không xóa/ghi đè file dữ liệu hoặc cấu hình gốc. Test dùng thư mục tạm riêng, tài khoản giả và bộ chặn mạng; không dùng `.data/dev-db.json` của người vận hành.
- Local chỉ đọc `.env.development.local`; không nạp `.env.local` kéo từ Vercel. Không bỏ guard Redis/SMTP/AI. `MAIL_VERIFY` không được vô hiệu hóa offline guard.
- Không ghi Production Redis, gửi email thật, gọi AI thật, deploy hoặc liên kết Vercel khi chưa có phê duyệt rõ ràng cho thao tác đó. Không tự thu hồi secret Production.
- Nếu phát hiện secret trong Git history: dừng push, ghi nhận vị trí không có giá trị, đề xuất xử lý và xin quyết định; không tự rewrite lịch sử.

## Hướng phát triển

Đọc `docs/ROADMAP.md`. React/TypeScript, ASP.NET Core .NET LTS, Modular Monolith, PostgreSQL và các dịch vụ ERP/IoT/AI là định hướng tương lai. Chưa được triển khai trong repository này; không trình bày như hiện trạng. Ghi tài liệu tiếng Việt và phân biệt kiểm chứng runtime, phân tích source, rủi ro cần xác minh và đề xuất.
