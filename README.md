# Quản lý Kinh doanh – INTECH Service & INSTI

Ứng dụng web quản lý khách hàng, cơ hội kinh doanh, chăm sóc khách hàng đến khi Trúng/Mất, dashboard tình trạng sale và cảnh báo quá hạn/đến hạn.
Kiến trúc giống phần mềm Quản lý Mua hàng: một trang web (`public/index.html`) và máy chủ riêng trên Vercel (`api/`), đăng nhập bằng tài khoản nhân viên, phân quyền theo vai trò và công ty.

## Cấu trúc

```
public/index.html      Giao diện (menu trái, đăng nhập, các màn hình)
api/_lib.js            Lưu trữ (Upstash Redis), mật khẩu, phiên đăng nhập, phân quyền
api/login.js           Đăng nhập
api/setup.js           Tạo tài khoản Giám đốc đầu tiên
api/password.js        Đổi / đặt lại mật khẩu
api/data.js            Đọc, ghi dữ liệu (lọc theo công ty, kiểm tra quyền)
api/rev.js             Kiểm tra dữ liệu mới (trình duyệt hỏi 5 giây một lần)
api/backup.js          Sao lưu / nhập dữ liệu
api/crm.js             Trả dữ liệu CRM Odoo ban đầu (data/du-lieu-crm.json)
dev-server.js          Chạy thử trên máy, không cần Redis
```

Không cần cài thư viện nào (chỉ Node 18+).

## Triển khai lên Vercel

1. Đưa thư mục này lên một repo GitHub (riêng tư).
2. Vào vercel.com → **Add New → Project** → chọn repo → Framework Preset: **Other** → Deploy.
3. Trong project trên Vercel: **Storage → Create / Connect → Upstash (Redis)** → nối vào project.
   Vercel tự thêm biến `KV_REST_API_URL` và `KV_REST_API_TOKEN`.
4. **Settings → Environment Variables**, thêm:
   - `AUTH_SECRET`: một chuỗi ngẫu nhiên dài (ví dụ chạy `openssl rand -hex 32`). Bắt buộc.
   - `SETUP_CODE`: (tuỳ chọn) mã phải nhập khi tạo tài khoản Giám đốc đầu tiên, để người lạ không chiếm quyền trước.
5. **Deployments → Redeploy** để nhận biến mới.
6. Mở link của ứng dụng:
   - Màn hình **Khởi tạo hệ thống** hiện ra: tạo tài khoản Giám đốc.
   - Vào **Cài đặt → Sao lưu & nhập dữ liệu → Nạp dữ liệu CRM** (79 khách hàng, 101 cơ hội lấy từ CRM ngày 01/12/2026).
   - Vào **Cài đặt → Tài khoản nhân viên** để tạo tài khoản cho từng sale.

Có thể gắn tên miền riêng trong **Settings → Domains** (ví dụ `kinhdoanh.intechgroup.vn`).

## Chạy thử trên máy

```
node dev-server.js
```
Mở http://localhost:3000. Dữ liệu lưu ở `.data/dev-db.json`.

## Vai trò

| Vai trò | Quyền |
|---|---|
| Giám đốc | Toàn quyền, quản lý mọi tài khoản, xoá dữ liệu cũ khi khôi phục |
| Admin | Như Giám đốc nhưng không sửa được tài khoản Giám đốc |
| Trưởng phòng KD | Sửa mọi khách hàng, cơ hội trong công ty mình |
| Nhân viên KD | Tạo cơ hội, khách hàng; chỉ sửa cơ hội mình phụ trách; không xoá |
| Chỉ xem | Chỉ xem |

Công ty: **ISV** chỉ thấy dữ liệu ISV, **INSTI** chỉ thấy INSTI, **BGĐ** thấy tất cả. Giám đốc và Admin luôn thấy tất cả.
Việc lọc và kiểm tra quyền làm ở máy chủ, nên một tài khoản ISV không đọc được dữ liệu INSTI kể cả khi dùng công cụ trình duyệt.

## Mật khẩu & phiên

- Mật khẩu lưu dạng băm scrypt, không bao giờ gửi về trình duyệt.
- Phiên đăng nhập 12 giờ, ký bằng `AUTH_SECRET`. Đặt lại mật khẩu sẽ đăng xuất các phiên cũ của người đó.
- Quên mật khẩu: Giám đốc hoặc Admin bấm **Đặt mật khẩu** ở Tài khoản nhân viên; người dùng phải đổi ở lần đăng nhập kế tiếp.

## Cảnh báo

- **Quá hạn**: hạn việc tiếp theo đã qua, hoặc quá ngày chốt dự kiến.
- **Đến hạn**: việc tiếp theo trong vòng N ngày (mặc định 3).
- **Đứng lâu**: không chuyển giai đoạn quá N ngày (mặc định 30).
- **Chưa có việc tiếp theo / chưa giao sale**.

Đổi N tại **Cài đặt → Cài đặt cảnh báo**.


## File báo giá đính kèm

File báo giá được lưu cùng cơ sở dữ liệu Redis (khóa `files`), tối đa 3 MB mỗi file, mọi định dạng (PDF, Excel, Word, ảnh…). Chỉ người đã đăng nhập mới mở được file; nhân viên ISV/INSTI chỉ mở được file của công ty mình. Lưu ý: phần Sao lưu dữ liệu chưa bao gồm file đính kèm.


## Email cảnh báo định kỳ

1. **Hộp thư gửi:** trong ứng dụng vào **Cài đặt → Cài đặt cảnh báo & website → Hộp thư gửi đi dùng chung**: nhập email và **mật khẩu ứng dụng** (Gmail / Google Workspace: tạo tại https://myaccount.google.com/apppasswords, cần bật xác minh 2 bước) → **Lưu & kiểm tra kết nối**. Mật khẩu được mã hóa trên máy chủ.
   - Mỗi tài khoản có thể cài **hộp thư riêng** trong **Đổi mật khẩu & email**: khi người đó bấm gửi, email gửi từ hộp thư của họ.
   - (Tùy chọn) vẫn có thể đặt biến môi trường `SMTP_USER` / `SMTP_PASS` trên Vercel làm hộp thư dự phòng.
2. Chọn ngày, giờ, nội dung, người nhận → **Lưu lịch gửi**; bấm **Gửi thử cho tôi** để kiểm tra (tài khoản của bạn cần có email trong Đăng ký tài khoản).
3. **Hẹn giờ nhiều lần/ngày:** gói Vercel miễn phí chỉ tự chạy 1 lần lúc 8:00. Tạo tài khoản miễn phí tại https://cron-job.org → *Create cronjob* → dán **địa chỉ hẹn giờ** (sao chép trong màn hình cài đặt email) → lịch *Every hour* → Save.

## Trợ lý AI chăm sóc nhân sự

- Nút "💬 Trợ lý" ở góc phải dưới; mỗi ngày lần đầu đăng nhập, trợ lý tự hỏi thăm sức khỏe, công việc, khó khăn và trả lời cách dùng phần mềm.
- Cuộc trò chuyện không lưu trên máy chủ. Nhân sự bấm "Gửi BGĐ" → AI tóm tắt → nhân sự sửa/duyệt → lưu; BGĐ/Admin xem ở mục "Chăm sóc nhân sự".
- Cần khóa API Anthropic: Vercel → Project → Settings → Environment Variables → thêm `ANTHROPIC_API_KEY` (Production), rồi chạy lại `dua-len-vercel.bat`. Chưa có khóa thì nút Trợ lý tự ẩn.
- Tùy chọn: `AI_MODEL` (mặc định `claude-haiku-5-5`), `AI_DAILY_LIMIT` (mặc định 150 lượt/người/ngày).
