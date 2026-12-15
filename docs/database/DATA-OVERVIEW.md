# Tổng quan dữ liệu

## Storage hiện tại

Phân tích từ `_lib.js`: Redis REST pipeline, namespace mặc định `qlkd:`. Alias URL/token là KV_* trước UPSTASH_*; không đổi namespace Production trong tiếp quản. JSON Local mô phỏng `{s:{},h:{},z:{}}`, mang key đã prefix; database mới mặc định `.data/sandbox/dev-db.json`, không nhập database legacy cũ tự động.

| Key Redis trước prefix | Kiểu | Nội dung |
|---|---|---|
| rev / epoch | string number | Revision đồng bộ và epoch reset |
| docs | hash path → JSON | Khách hàng, cơ hội, cấu hình |
| chg | sorted set path → rev | Lần thay đổi gần nhất từng document, cả tombstone |
| pw | hash staff key → scrypt string | Password hash/salt, tách khỏi docs |
| files | hash id → JSON | Base64, name/type/size/by/at/unit |
| mailcred | hash system/u:key → JSON | Email/host/port và enc AES-256-GCM |
| mailrun | hash | Lần gửi/result và slot gần nhất |
| care | hash staff key → JSON | Các tóm tắt nhân sự tự duyệt gửi BGĐ |
| aiq:ngày:staff | string counter | Quota AI theo ngày UTC+7; chưa thấy TTL |

## Documents và quan hệ

| Path | Field/ý nghĩa chính |
|---|---|
| customers/id | name, unit, bu, sale, industry, region, contact/phone/email; UI thêm address, taxCode, nguồn src/srcDetail, log, createdAt/updatedAt |
| deals/id | name, cid (customer id), unit/bu/team/sale, stage, value, stageAt, nextDate/next, close, crmId, log; hợp đồng trúng: wonDate, contractValue, svc; báo giá/file refs do UI lưu trong doc |
| cfg/staff | members: key/username/name/role/co/bu/active/pv/mustChange/email; không chứa password hash |
| cfg/units | list công ty/phạm vi nghiệp vụ, lines/locs |
| cfg/app | Cảnh báo, website và các thiết lập UI |
| cfg/targets | Chỉ tiêu theo năm, tên sale và tháng |
| cfg/mail | Lịch, loại cảnh báo, recipients/cc/template và tuỳ chọn báo cáo |
| cfg/careDone | Trạng thái xử lý tóm tắt chăm sóc nhân sự |

Đây là Data Overview từ source, chưa phải Data Dictionary có ràng buộc nghiệp vụ hoàn chỉnh. Không có database migration hoặc FK; `deal.cid` tham chiếu customer theo quy ước, nhiều liên kết sale dùng tên nên cần phân tích rename/đồng danh.

## CRM và dữ liệu mẫu

CRM là object phẳng `{ "customers/id": {...}, "deals/id": {...}, "cfg/app": {...} }`, không phải arrays customers/deals. Dữ liệu gốc được giữ Local và loại khỏi Git; không công bố tên, email, số điện thoại hoặc cơ hội trong tài liệu. Fixture viết mới hoàn toàn, 2 customer + 2 deal + cfg/app, email thuộc example.invalid. Không tự chép fixture vào file thật. Production thiếu CRM trả 503, không dùng sample.

## Sao lưu/khôi phục và giới hạn

`GET /api/backup` chỉ xuất `docs`. `POST /api/backup` không nhập `cfg/staff`; reset giữ staff hiện hữu và chỉ director có quyền. Vì thiếu `pw`, `files`, `mailcred`, `care`, quota và metadata riêng, xuất qua UI không đủ khôi phục toàn bộ hệ thống. Cần inventory key, snapshot provider, encryption/key custody, retention, RPO/RTO và diễn tập restore trong môi trường riêng. Chưa truy cập hoặc thử restore Production.

JSON Local không có transaction, lock nhiều tiến trình hoặc replication; chỉ dùng phát triển. Đọc JSON lỗi hiện dừng và giữ nguyên file thay vì âm thầm tạo DB rỗng. Không chạy hai server cùng ghi một DEV_DB_FILE.
