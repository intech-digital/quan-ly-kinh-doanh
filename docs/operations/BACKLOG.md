# Backlog tiếp quản và phân tích

Đối chiếu theo title với Issue/Milestone đã có trước khi tạo, không tạo trùng. Manifest: `backlog.json`; chạy lại bằng `node scripts/sync-github-backlog.js` khi có GitHub CLI và quyền phù hợp. Không chạy script trong CI.

## Milestone

- [Phase 01 - Legacy System Handover](https://github.com/intech-digital/quan-ly-kinh-doanh/milestone/1)
- [Phase 02 - Legacy System Analysis](https://github.com/intech-digital/quan-ly-kinh-doanh/milestone/2)
- [Phase 03 - Business Requirements](https://github.com/intech-digital/quan-ly-kinh-doanh/milestone/3)
- [Phase 04 - Target Architecture](https://github.com/intech-digital/quan-ly-kinh-doanh/milestone/4)

## Issue

| Issue | Ưu tiên | Milestone | Trạng thái khi đồng bộ |
|---|---|---|---|
| [#1 Hoàn thành tiếp nhận quyền Vercel và Redis](https://github.com/intech-digital/quan-ly-kinh-doanh/issues/1) | P0 | Phase 01 - Legacy System Handover | open |
| [#2 Kiểm tra chiến lược sao lưu và khôi phục](https://github.com/intech-digital/quan-ly-kinh-doanh/issues/2) | P0 | Phase 01 - Legacy System Handover | open |
| [#3 Rà soát và xử lý thông tin xác thực đã chia sẻ](https://github.com/intech-digital/quan-ly-kinh-doanh/issues/3) | P0 | Phase 01 - Legacy System Handover | open |
| [#4 Phân tích chi tiết kiến trúc hệ thống hiện tại](https://github.com/intech-digital/quan-ly-kinh-doanh/issues/4) | P1 | Phase 02 - Legacy System Analysis | open |
| [#5 Phân tích luồng đăng nhập và phân quyền](https://github.com/intech-digital/quan-ly-kinh-doanh/issues/5) | P1 | Phase 02 - Legacy System Analysis | open |
| [#6 Phân tích nghiệp vụ quản lý khách hàng](https://github.com/intech-digital/quan-ly-kinh-doanh/issues/6) | P1 | Phase 02 - Legacy System Analysis | open |
| [#7 Phân tích nghiệp vụ cơ hội kinh doanh](https://github.com/intech-digital/quan-ly-kinh-doanh/issues/7) | P1 | Phase 02 - Legacy System Analysis | open |
| [#8 Phân tích nghiệp vụ báo giá](https://github.com/intech-digital/quan-ly-kinh-doanh/issues/8) | P1 | Phase 02 - Legacy System Analysis | open |
| [#9 Phân tích KPI và báo cáo kinh doanh](https://github.com/intech-digital/quan-ly-kinh-doanh/issues/9) | P1 | Phase 02 - Legacy System Analysis | open |
| [#10 Phân tích Database và Data Dictionary](https://github.com/intech-digital/quan-ly-kinh-doanh/issues/10) | P1 | Phase 02 - Legacy System Analysis | open |
| [#11 Kiểm tra bảo mật và phân quyền liên công ty](https://github.com/intech-digital/quan-ly-kinh-doanh/issues/11) | P1 | Phase 02 - Legacy System Analysis | open |
| [#12 Khảo sát ERP và khả năng tích hợp API](https://github.com/intech-digital/quan-ly-kinh-doanh/issues/12) | P1 | Phase 02 - Legacy System Analysis | open |
| [#13 Khảo sát yêu cầu của phòng kinh doanh](https://github.com/intech-digital/quan-ly-kinh-doanh/issues/13) | P1 | Phase 03 - Business Requirements | open |
| [#14 Hoàn thiện báo cáo As-Is Assessment](https://github.com/intech-digital/quan-ly-kinh-doanh/issues/14) | P1 | Phase 02 - Legacy System Analysis | open |
| [#15 Thiết kế Target Architecture](https://github.com/intech-digital/quan-ly-kinh-doanh/issues/15) | P2 | Phase 04 - Target Architecture | open |
| [#16 Thiết kế phương án chuyển đổi sang Core Platform](https://github.com/intech-digital/quan-ly-kinh-doanh/issues/16) | P2 | Phase 04 - Target Architecture | open |
| [#17 Xử lý dependency Nodemailer có lỗ hổng high](https://github.com/intech-digital/quan-ly-kinh-doanh/issues/17) | P0 | Phase 01 - Legacy System Handover | open |
| [#18 Thay xác thực cron dựa trên User-Agent bằng secret kiểm chứng](https://github.com/intech-digital/quan-ly-kinh-doanh/issues/18) | P0 | Phase 01 - Legacy System Handover | open |

## Label

- `priority:P0`: Ưu tiên tiếp nhận và rủi ro khẩn cấp
- `priority:P1`: Ưu tiên phân tích và bảo trì
- `priority:P2`: Thiết kế và định hướng tiếp theo
- `type:security`: Bảo mật và quyền truy cập
- `type:bug`: Lỗi cần tái hiện và sửa
- `type:documentation`: Tài liệu và bàn giao
- `type:technical-debt`: Nợ kỹ thuật và dependency
- `type:research`: Khảo sát và phân tích
- `type:feature`: Chức năng mới
- `area:frontend`: Giao diện HTML/CSS/JavaScript
- `area:backend`: Node.js API
- `area:database`: Redis, JSON và mô hình dữ liệu
- `area:erp`: ERP/Odoo và tích hợp
- `area:iot`: IoT tương lai
- `area:ai`: AI và dữ liệu nhân sự

Các Issue có mục tiêu, phạm vi, checklist, tiêu chí hoàn thành và ưu tiên; chưa đóng tự động. Hai việc bổ sung từ audit là Nodemailer và xác thực cron. Không áp dụng thay đổi chính sách cấp Organization.
