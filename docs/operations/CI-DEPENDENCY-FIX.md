# Sửa lỗi dependency-audit CI — 2026-12-15

## Nguyên nhân và thay đổi

Hai lượt CI ban đầu thất bại tại `npm audit --omit=dev --audit-level=high`, exit code 1, do Nodemailer 6.10.1 có dependency finding high. Cú pháp, smoke test Ubuntu/Windows và Gitleaks đều PASS. Banner GitHub về token installation không phải lỗi của workflow.

Theo yêu cầu sửa CI của chủ hệ thống, nâng Nodemailer lên **10.6.7**, pin chính xác trong package.json và cập nhật integrity/resolved trong lockfile. Không dùng audit fix --force, không bỏ qua audit, không hạ ngưỡng high hoặc thay workflow để che lỗi.

## Tương thích và kiểm chứng

- Changelog major 10 yêu cầu Node >=20 và cung cấp build CommonJS/ESM; ứng dụng đã dùng Node 24.22.1 và `require('nodemailer')` hoạt động. Xem [changelog chính thức](https://github.com/nodemailer/nodemailer/blob/master/CHANGELOG.md).
- Major 9 siết TLS certificate validation khi fetch remote content; ứng dụng dùng SMTP user/password và HTML template nội bộ, không sử dụng OAuth2 hoặc remote attachments trong luồng notification. Không vô hiệu TLS validation.
- `tests/mail.test.js` kiểm tra import CommonJS, MIME/template tiếng Việt và envelope bằng stream transport, cấu hình SMTP 465/587, giải mã credential để verify, gửi HTML, từ chối đăng nhập và từ chối recipient. SMTP peer giả dùng Duplex trong bộ nhớ; không mở socket, không gửi email thật. Test cấu hình TLS không thay thế kiểm thử handshake/certificate Production.
- Bộ chặn fetch/TCP/TLS vẫn bật trong các test; smoke HTTP hiện có tiếp tục kiểm chứng Local/Test offline. Không thay code nghiệp vụ hoặc production configuration.
- `npm ci --ignore-scripts`, `npm run check`, `npm test`, `npm run security:check` và `npm run audit` được chạy trước push. Kết quả Local: **24 passed, 0 failed, 0 skipped** (17 smoke hiện có + 7 kiểm tra tương thích mail), audit **0 vulnerabilities**. CI phải được kiểm tra trực tiếp theo SHA/PR trước khi kết luận PASS.

## Repository và triển khai

Chủ sở hữu đã chuyển repository sang **Public** sau bàn giao và xác nhận giữ trạng thái này. Điều đó không thay đổi yêu cầu loại secret/dữ liệu thật khỏi Git. Báo cáo bàn giao cũ được giữ như snapshot lịch sử, có chú thích để tránh nhầm với hiện trạng.

Không deploy Vercel, không gọi Redis/SMTP/Anthropic Production. Khi lên kế hoạch deploy riêng, cần đối chiếu runtime Node của hosting, cấu hình TLS/mailbox và kiểm tra vận hành theo phê duyệt. Issue #18 về xác thực cron và các finding khác không thuộc bản sửa dependency này.
