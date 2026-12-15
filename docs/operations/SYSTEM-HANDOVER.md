# Checklist tiếp nhận hệ thống

Ngày lập 2026-12-15. PASS = có bằng chứng; FAIL = đã chạy và phát hiện lỗi; NOT RUN = chưa thực thi; BLOCKED = thiếu quyền/gói hoặc phụ thuộc ngoài phạm vi. Không đánh dấu tiếp nhận Production chỉ vì có source Local.

## Source và vận hành phát triển

- [x] Xác định workspace, Node/npm/Git, lockfile và dependency.
- [x] Xác nhận source nhận bàn giao chưa có Git history, remote hoặc AGENTS.
- [x] Kiểm kê dữ liệu riêng tư, quét secret, giữ nguyên file gốc và tạo baseline đã lọc.
- [x] Tách môi trường Local offline, dữ liệu mẫu giả, database test tạm.
- [x] Tạo README, AGENTS, As-Is, danh mục chức năng/API/dữ liệu và audit.
- [x] Smoke test đã chạy bằng Node test runner, kết nối ra ngoài bị chặn.
- [x] Dependency audit Local sạch sau sửa CI: Nodemailer pin 10.6.7, 0 vulnerabilities; kiểm thử tương thích SMTP bằng stream giả trong bộ nhớ. Kết quả CI theo PR sửa #17; không deploy Production.
- [ ] Đầy đủ kiểm thử UI, quyền mọi vai trò, concurrency: **NOT RUN**.

Kết quả GitHub, commit/tag, CI, branch protection và danh sách Issue/Milestone được ghi trong [báo cáo thực thi](EXECUTION-REPORT.md); không tự đánh dấu tại checklist nếu chưa có bằng chứng.

## Tiếp nhận tài nguyên Production — cần phối hợp chủ hệ thống

- [ ] Xác minh owner/admin Vercel project, domain/DNS, gói/billing, log retention.
- [ ] Xác minh owner/admin Upstash Redis, namespace, region, quota, người chịu trách nhiệm.
- [ ] Inventory secret qua secret store, không chuyển giá trị qua chat hoặc repository.
- [ ] Xác minh SMTP mailbox owner, quyền gửi, MFA và cơ chế app password.
- [ ] Xác minh Anthropic owner/billing/model/quota và quyền riêng tư nội dung nhân sự.
- [ ] Xác minh scheduler Vercel/cron bên ngoài, lịch gửi và secret xác thực; xử lý nhánh tin user-agent.
- [ ] Chốt backup đầy đủ, retention, encryption/key custody, RPO/RTO; diễn tập restore trên môi trường riêng.
- [ ] Kế hoạch rotation thông tin từng chia sẻ sau xác minh, gồm tái mã hóa hộp thư khi đổi AUTH_SECRET.

Các mục trên **NOT RUN trong nhiệm vụ này**; không ghi dữ liệu, gửi email, gọi AI hoặc deploy để “kiểm tra”. Chưa được cung cấp hồ sơ quyền sở hữu dịch vụ, quy trình recovery và phê duyệt vận hành.

## Nghiệp vụ và quyền

- [ ] Phòng kinh doanh xác nhận khách hàng, pipeline/chăm sóc, báo giá, hợp đồng, KPI, chỉ tiêu và công thức báo cáo.
- [ ] Chốt ma trận role/co/bu và quyền đọc cfg/file legacy thiếu unit.
- [ ] Chốt nguồn dữ liệu Odoo, ánh xạ field, duplicate handling và quản lý thay đổi.
- [ ] Chốt retention dữ liệu nhân sự/AI và quy trình duyệt báo cáo.
- [ ] Hoàn thiện As-Is Assessment với người phụ trách và bằng chứng nghiệp vụ.
