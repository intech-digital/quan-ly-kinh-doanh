# Danh sách chức năng legacy

Các chức năng dưới đây được phân tích từ `public/index.html`, `public/mailtpl.js` và `api/`; không có nghĩa đã nghiệm thu nghiệp vụ với phòng kinh doanh.

| Nhóm | Chức năng tìm thấy | Kiểm chứng hiện tại |
|---|---|---|
| Tài khoản | Khởi tạo director đầu tiên, đăng nhập, đổi/reset mật khẩu, khóa active, mustChange, vai trò | Smoke xác thực/password; chưa toàn bộ UI |
| Phân quyền | director, admin, manager, sale, viewer; ISV/INSTI/BGD và bu | Smoke kiểm tra sale/viewer/cross-company cơ bản |
| Khách hàng | Thông tin liên hệ, nguồn/website/marketing, sale phụ trách, công ty/ngành/địa điểm, lịch sử chăm sóc | HTTP đọc/ghi giả; validation UI phân tích source |
| Cơ hội | Giá trị, khách hàng liên kết, sale/team/dịch vụ, việc tiếp theo, ngày chốt, lịch sử | HTTP ghi/đọc fixture; chuyển stage chưa kiểm thử UI |
| Pipeline | moi, khao_sat, bao_gia, cham_soc, thuong_thao, ket_thuc, trung, mat, khong_cs | Phân tích source |
| Báo giá | Giai đoạn báo giá và file đính kèm tối đa 3 MiB; chưa thấy module chứng từ/phiên bản báo giá riêng | Smoke upload/download và phân quyền file |
| Tổng quan | Dashboard pipeline/doanh số, theo khối/ngành hàng, cơ hội lớn, việc cần làm | Phân tích source |
| Báo cáo/KPI | Tổng hợp từng sale, doanh số hợp đồng trúng, khách hàng mới theo tháng/nguồn, chỉ tiêu năm/tháng | Phân tích source, chưa đối chiếu công thức với nghiệp vụ |
| Cảnh báo | Quá hạn/chậm, sắp đến hạn, đứng giai đoạn, thiếu hành động/sale | Phân tích source, chưa nghiệm thu mốc giờ và điều kiện |
| Email | Template dùng chung, lịch/người nhận, hộp thư hệ thống/cá nhân mã hóa, gửi thử/gửi ngay | Chỉ kiểm chứng dry-run; không gửi thật |
| AI/nhân sự | Chat không lưu nguyên cuộc trò chuyện ở backend; gửi tóm tắt đã duyệt, BGĐ xem care | Smoke care và chặn AI thật; chưa kiểm chứng provider |
| Dữ liệu | Nạp CRM JSON xuất từ Odoo, backup docs, import có/không reset | Smoke fixture, backup/import không reset |
| Cài đặt | units/lines/locs, staff, app, targets, mail, careDone | Phân tích source và một phần API |

Chưa tìm thấy tích hợp Odoo API trực tiếp: hiện chỉ nạp file xuất sẵn. ERP live, IoT/MQTT, PostgreSQL và enterprise portal chưa có trong source. Cần phòng kinh doanh xác nhận quy trình, quyền từng vai trò, công thức KPI, hợp đồng, báo giá, định nghĩa khách hàng mới và dữ liệu lịch sử trước khi mở rộng.
