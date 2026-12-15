# Phát triển Local an toàn

## Bắt đầu từ clone mới

1. Cài Node 24.22.1, Git, dùng npm đi kèm; có thể dùng `.nvmrc` với version manager.
2. Clone repository Private vào thư mục làm việc; không copy `.env.local`, `.vercel`, `.data` hoặc CRM thật từ Production.
3. Chạy `npm ci --ignore-scripts`. PowerShell bị chặn npm.ps1 thì dùng `npm.cmd`.
4. Chạy `npm run setup:local`; script tạo `.env.development.local` bằng `wx`, không ghi đè. Không in secret. Có thể chạy lại an toàn.
5. Mở file đó trong editor để lấy mã SETUP_CODE dành riêng cho Local, không dán vào Issue/chat/log. Chạy `npm run dev`, mở http://127.0.0.1:3000.
6. Ở màn hình Khởi tạo hệ thống, nhập tên giả, username giả, password thử nghiệm và mã Local. Lần sau đăng nhập bằng tài khoản đó.
7. Vào Cài đặt → Sao lưu & nhập dữ liệu → Nạp dữ liệu CRM. API chỉ đọc `data/du-lieu-crm.example.json`: 2 khách hàng + 2 cơ hội + cfg/app; không cần file CRM thật.

UI còn dòng mô tả số liệu CRM lịch sử, chưa thay giao diện trong nhiệm vụ này. Phản hồi API Local và fixture là số liệu giả mới.

## Cấu hình môi trường

`dev-server.js` đọc duy nhất `.env.development.local` qua `process.loadEnvFile`, rồi ép APP_MODE. Node giữ biến đã có trong process trước khi load file; tránh đặt AUTH_SECRET/DEV_DB_FILE/KV_PREFIX Production trong terminal chạy Local. APP_MODE do file không thể bật lại tích hợp khi chạy dev-server. Test bỏ qua toàn bộ file env và chỉ kế thừa allowlist biến OS.

| Biến | Local | Production / mặc định source |
|---|---|---|
| AUTH_SECRET | setup script sinh ngẫu nhiên; bắt buộc để chạy dev-server, giữ session sau restart | Bắt buộc cho session và mã hóa hộp thư |
| SETUP_CODE | setup script sinh; đọc trong editor để tạo tài khoản Local đầu tiên | Tùy chọn code theo source, nên bắt buộc khi khởi tạo |
| APP_MODE | local/test được server ép; không dùng để chạy Production | Không đặt local/test trên hosting |
| NODE_ENV, VERCEL | Không đặt production/VERCEL khi chạy dev-server; test dùng NODE_ENV=test | Nền tảng cấp, được dùng bảo vệ fallback Redis |
| PORT | 3000; test dùng 0 để OS chọn cổng | dev-server only |
| DEV_DB_FILE | .data/sandbox/dev-db.json; test là đường dẫn tạm tuyệt đối | Không dùng JSON trong Production |
| KV_REST_API_URL/TOKEN | Bị bỏ qua offline | Redis REST, ưu tiên hơn aliases UPSTASH_REDIS_REST_URL/TOKEN |
| KV_PREFIX | qlkd: mặc định, nằm trong JSON sandbox riêng | Giữ nguyên namespace của hệ thống đang chạy |
| SMTP_USER/PASS/HOST/PORT | Không kết nối; xem trước outbox | Hộp thư dự phòng; host smtp.gmail.com/port 465 mặc định |
| MAIL_VERIFY | Không vượt được chặn SMTP Local/Test | Legacy cho phép verify/send ngoài Vercel nếu được đặt |
| CRON_SECRET | Không cần để test UI; không chạy scheduler thật | Bearer scheduler tùy chọn |
| ANTHROPIC_API_KEY | Bỏ qua offline, ready=false, chat trả 503 | Optional bật AI |
| AI_MODEL / AI_DAILY_LIMIT | Không gọi provider | claude-haiku-5-5 / 150 mặc định source; chưa xác nhận model tồn tại |

APP_URL và MAIL_FROM xuất hiện trong comment legacy nhưng không có mã thực thi đọc chúng. VERCEL_OIDC_TOKEN trong file env cũ do nền tảng quản lý, không phải biến ứng dụng cần cho Local. Không sao chép nó vào example.

## Dữ liệu, email và lỗi thường gặp

- Database dev mới: `.data/sandbox/dev-db.json`; database cũ `.data/dev-db.json` được giữ nguyên và không tự migrate. Chỉ một server được ghi cùng file; không dùng dữ liệu khách hàng thật trong sandbox.
- Test luôn `mkdtemp` dưới thư mục tạm của OS, database/temp outbox riêng; không dùng sandbox cá nhân hoặc `.data/` đang có. Test kết thúc dọn đúng thư mục đã tạo.
- Email trong Local chỉ ghi outbox cạnh DEV_DB_FILE và trả `dry:true, sent:0`; địa chỉ giả nên dùng example.invalid. Lưu hộp thư qua UI không chứng minh SMTP đăng nhập thành công vì verify bị skip có chủ đích.
- Thiếu fixture trả 503 `crm_unavailable`; không đổi tên/xóa CRM thật để thử. Test chuẩn bị một cwd tạm không có CRM thật.
- JSON database hỏng trả 500 chung và giữ nguyên bytes. Dừng server và điều tra bằng bản sao riêng; không xóa hoặc reset file gốc.
- Cổng 3000 bận: chỉnh PORT trong file Local hoặc process. Server chỉ bind IPv4 loopback, dùng URL 127.0.0.1.
- Không nhập/reset dữ liệu thật để thử restore. Smoke test dùng import không reset trên database tạm.

## Kiểm chứng trước Pull Request

`npm run check` kiểm tra cả script inline trong HTML; `npm test` dùng Node test runner; `npm run security:check` kiểm tra tracked paths, historical paths và một số mẫu token. Chạy thêm `gitleaks git . --redact=100 --log-opts="--all"`, đọc diff và `npm run audit`. Không chạy audit fix --force. Finding dependency legacy phải được ghi rõ; test pass không đồng nghĩa audit pass.
