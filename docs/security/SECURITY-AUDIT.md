# Rà soát bảo mật ban đầu

Ngày 2026-12-15. Rà soát workspace, source, dependency và Git history được tạo từ source đã lọc; không phải pentest hoặc chứng nhận Production. Không ghi giá trị secret/dữ liệu thật. PASS của scanner không bảo đảm tuyệt đối không còn dữ liệu nhạy cảm.

## Đã kiểm chứng và đã xử lý trong baseline chuẩn hóa

| Vị trí | Phát hiện | Mức độ / xử lý |
|---|---|---|
| `.env.local:2` | Token dạng JWT do nền tảng tạo; Gitleaks phát hiện | Cao: giữ nguyên Local, loại toàn bộ `.env*` trừ example khỏi Git; không tải/in giá trị, không tự thu hồi |
| `data/du-lieu-crm.json` | Dữ liệu khách hàng/cơ hội, email/điện thoại/người phụ trách | Cao: giữ nguyên file Local, loại khỏi Git; fixture hoàn toàn giả |
| `.data/dev-db.json` | Database vận hành Local, có thể chứa nghiệp vụ/tài khoản | Cao: giữ nguyên, không đọc bản ghi để làm fixture; test ghi thư mục tạm, dev mới dùng sandbox khác |
| `.vercel/`, `.secret-*`, `deploy-log.txt`, `dua-len-vercel.bat` | Trạng thái nền tảng, marker và vật liệu triển khai có thể chứa thông tin nội bộ | Cao: giữ nguyên, cách ly bằng ignore, không chạy script triển khai |
| `.gitignore` cũ | Thiếu ngoại lệ env example, CRM và script/marker khác | Cao: bổ sung quy tắc; xác nhận không tracked trong cả baseline và lịch sử sau chuẩn hóa |
| `_lib.js`, `ai.js`, `_mail.js`, `notify.js` | Local có thể dùng integration credentials kế thừa; SMTP bật nếu MAIL_VERIFY | Cao: Local/Test ép offline; Redis/AI bỏ credential, SMTP chặn tại transport; notification chỉ outbox sandbox |
| `dev-server.js` | Không đọc env, lắng nghe mọi interface, MIME JS/PNG sai, routing/path/body chưa chặt | Trung bình: env Local riêng, loopback, whitelist API, chặn path/symlink ngoài public, MIME đúng, JSON/body limit, bắt lỗi async |
| `_lib.js` | Local secret cố định, database lỗi bị coi như DB mới | Cao: bỏ secret cố định khỏi phiên bản chuẩn hóa; setup sinh secret riêng; DB lỗi trả lỗi và không ghi đè |
| `_lib.js` | Log/response lỗi nội bộ có thể lộ message chi tiết | Trung bình: chỉ log metadata lỗi chung; giữ thông báo lỗi kiểm soát theo status |

Bản source gốc đã lọc được lưu tại tag baseline; tag vẫn thể hiện hành vi legacy trước hardening, bao gồm fallback secret phát triển công khai. Đây không phải credential Production. Không dùng tag đó để deploy mới. Phiên bản chuẩn hóa bỏ fallback cố định. Original fingerprints lưu riêng ngoài repository để đối chiếu file riêng tư không đổi.

## Finding và trạng thái sau sửa CI

| ID | Vị trí / bằng chứng từ source | Mức độ | Trạng thái và bước tiếp theo |
|---|---|---|---|
| SEC-01 | Baseline dùng Nodemailer 6.10.1, audit ban đầu có 1 dependency high / 22 advisory | Cao, đã xử lý trong source | Chủ hệ thống yêu cầu sửa CI; đã nâng và pin 10.6.7, cập nhật lockfile. Audit Local: 0 vulnerabilities; bổ sung kiểm thử CommonJS/MIME/template/SMTP giả và giữ nguyên guard offline. Kết quả CI đối chiếu theo PR sửa #17. Không deploy hoặc xác thực SMTP Production; chi tiết [CI-DEPENDENCY-FIX](../operations/CI-DEPENDENCY-FIX.md) |
| SEC-02 | `api/notify.js`: GET chấp nhận chuỗi user-agent scheduler mà không cần secret | Cao | Phân tích source: có thể giả mạo header để kích hoạt luồng cron khi lịch/credentials cho phép. Chưa khai thác hoặc gọi Production. Cần thay bằng xác thực secret có kiểm chứng trong công việc riêng và phối hợp lịch cron hiện hành |
| SEC-03 | `api/backup.js`: chỉ HGETALL docs; restore bỏ cfg/staff | Cao | Đã xác minh trên dữ liệu giả: thiếu files/passwords/mailcred/care. Cần backup provider/khôi phục đầy đủ, RPO/RTO, diễn tập riêng |
| SEC-04 | `_lib.js canSee`: mọi cfg được xem bởi tài khoản đăng nhập; file cũ thiếu unit cho phép rộng hơn | Trung bình/cao tùy dữ liệu | Chưa duyệt đầy đủ quyền liên công ty/BGD/bu. Đã smoke một số tình huống sale/viewer/file; cần ma trận quyền và review cfg/staff/email |
| SEC-05 | `login.js` chỉ delay 600ms; `setup.js` kiểm tra staff rồi ghi, chưa có khóa nguyên tử | Trung bình | Chưa thấy rate limit bền vững hoặc chống race setup. Cần kiểm thử concurrency trên sandbox và yêu cầu setup code Production |
| SEC-06 | `mustChange` chủ yếu chặn tại UI; password tối thiểu 6 ký tự | Trung bình | Cần xác minh và bổ sung policy ở API trong thay đổi nghiệp vụ được thống nhất |
| SEC-07 | Token ở localStorage và query `t` khi tải file; query cron key; SMTP host tùy chỉnh | Trung bình/cao | Cần kiểm tra XSS/CSP, referrer/log, SSRF/egress và rotation. Không chia sẻ URL chứa token/key |
| SEC-08 | AUTH_SECRET dùng cả HMAC phiên, dẫn xuất AES-GCM hộp thư và cron key | Cao nếu đổi sai | Rotation phải tính giải mã/mã hóa lại mailcred và vô hiệu phiên; không tự thay secret Production |
| SEC-09 | Ghi `rev/docs/chg` không xuyên transaction; merge object tùy ý trong data.js | Trung bình/cao | Cần kiểm tra lost update, prototype pollution và validation schema bằng dữ liệu giả trong backlog phân tích |
| SEC-10 | AI care là nội dung nhân sự nhạy cảm, quota counter không TTL | Trung bình | Cần chính sách đồng ý, retention, quyền đọc và chi phí. Provider/model mặc định chưa được xác nhận bằng API thật |

Nguồn dependency: [advisory DoS của Nodemailer](https://github.com/advisories/GHSA-rcmh-qjqh-p98v), [raw option / file access và SSRF](https://github.com/advisories/GHSA-p6gq-j5cr-w38f). Mức độ ứng dụng thực tế cần đánh giá call path; finding của package không chứng minh mọi advisory đều khai thác được từ UI.

## Phương pháp kiểm tra và bằng chứng

- Kiểm kê mọi file ngoài dependencies; Gitleaks 8.30.1 `dir` trên workspace với `--redact=100` xác định token ở env. Không coi `.gitignore` là lý do bỏ quét file riêng tư.
- Trước baseline: quét staged và đối chiếu chuỗi tên/liên hệ từ CRM với candidate source bằng chương trình chỉ in vị trí, không in giá trị; không có overlap phát hiện trong candidate.
- Trước push: guard đường dẫn tracked + toàn bộ lịch sử, quét Gitleaks history `--all`, quét tree đã export và so sánh protected-file hashes. Báo cáo bàn giao ghi kết quả thực tế.
- Scanner không thay thế review thủ công, không đánh giá được mọi secret không có mẫu hoặc dữ liệu đính kèm nhị phân. Nếu phát hiện trong history về sau: dừng push, không tự rewrite, chủ hệ thống quyết định rotation và xử lý lịch sử.
- Không thu hồi token, không kết nối Production Redis, không gửi email thật, không gọi AI API thật, không deploy hoặc thay đổi cấu hình Production trong lần đánh giá này.
