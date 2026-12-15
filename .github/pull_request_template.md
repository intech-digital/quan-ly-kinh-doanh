## Mục đích và phạm vi

Mô tả vấn đề, hành vi sau thay đổi; liên kết Issue. Liệt kê file/chức năng bị ảnh hưởng.

## Kiểm chứng

- Lệnh và kết quả test (PASS/FAIL/NOT RUN, giải thích nếu chưa chạy).
- Ảnh giao diện nếu có thay đổi UI; chỉ dùng dữ liệu giả.
- Database migration/khôi phục/rollback nếu có; ghi rõ nếu không áp dụng.
- Rủi ro bảo mật và ảnh hưởng phân quyền.

## Checklist nghiệm thu

- [ ] Phạm vi nghiệp vụ đã được đối chiếu với Issue.
- [ ] `npm run check`, `npm test`, `npm run security:check` đã chạy.
- [ ] `npm run audit` đã chạy, ghi rõ finding tồn đọng.
- [ ] Không chứa secret, dữ liệu thật, backup hoặc thông tin nhân viên.
- [ ] Test dùng database tạm, không gọi Redis/SMTP/AI thật.
- [ ] Tài liệu liên quan đã cập nhật.
- [ ] Không deploy hoặc thay đổi Production ngoài phạm vi được duyệt.
