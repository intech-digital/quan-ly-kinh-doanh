# Danh mục API

Base path `/api`; JSON trừ tải file. Phân tích từ source, cập nhật theo baseline chuẩn hóa. Phiên là HMAC custom, không phải JWT chuẩn; bearer trong `Authorization`, riêng tải file nhận token query `t`.

| Endpoint | Method và input chính | Quyền / kết quả |
|---|---|---|
| `/setup` | POST `{name,username,password,code}` | Chỉ khi chưa có staff, kiểm tra SETUP_CODE nếu đặt; trả session director |
| `/login` | POST `{username,password}` | Tài khoản active và password scrypt hợp lệ; trả token, exp, key, role, co |
| `/password` | POST `{self:true,oldPassword,password}` hoặc `{key,password,mustChange}` | Self hoặc admin/director; admin không reset director; tăng pv, trả session mới nếu tự đổi |
| `/rev` | Handler hiện không giới hạn method; UI dùng GET | Công khai `{rev,epoch}` để polling; không có docs |
| `/data` | GET `since,epoch,upto,offset` | Anonymous chỉ metadata và docs rỗng; authenticated lọc docs, phân trang 500 paths |
| `/data` | POST `{ops:[{op:'set'|'update'|'delete',path,data}]}` | Đăng nhập; tối đa 200 ops, doc 256 KiB; `canWrite` kiểm tra role/unit/bu |
| `/backup` | GET | director/admin; `{docs,more:false,upto}`; không backup toàn bộ Redis |
| `/backup` | POST `{docs,reset}` | director/admin nhập docs hợp lệ trừ cfg/staff; reset chỉ director, xóa docs/chg và tăng epoch. **Không chạy reset trong tiếp quản** |
| `/crm` | GET | director/admin; Local/Test fixture; Production file riêng, thiếu file trả 503 `crm_unavailable` |
| `/file` | POST `{name,type,data}` với base64 | Đăng nhập trừ viewer; tối đa 3 MiB; trả id/size/type |
| `/file` | GET `id,t` | Token query còn hạn; kiểm tra unit nếu file có unit; trả binary với MIME an toàn |
| `/mailcfg` | GET | Đăng nhập; metadata hộp thư hệ thống/cá nhân, không trả mật khẩu |
| `/mailcfg` | POST `{scope,email,password,host,port,clear}` | Trừ viewer; scope system cần admin/director; mã hóa AES-GCM; verify bị chặn offline |
| `/notify` | GET `key` hoặc cron bearer | Scheduler; hiện còn nhánh tin user-agent cần xử lý, xem Security Audit |
| `/notify` | POST `{mode:'info'|'test'|'now',keys?}` | director/admin; offline chỉ ghi outbox, sent=0/dry=true |
| `/ai` | GET hoặc GET `care=1` | Đăng nhập: `{ready}`; care chỉ admin/director trả list |
| `/ai` | POST `{action:'chat',messages}` | Đăng nhập, quota theo ngày UTC+7; offline trả 503, không gọi provider |
| `/ai` | POST `{action:'care',text}` | Đăng nhập, lưu tối đa 20 tóm tắt/nhân sự; text giới hạn 3000 ký tự |

## Quy ước lỗi và đồng bộ

`L.wrap` đặt `Cache-Control: no-store`; lỗi dạng `{error,code}`, thường 400/401/403/404/405/413/429/503. Lỗi nội bộ trả 500 chung, không đưa message/stack gốc ra response hoặc log. Local adapter từ chối JSON lỗi, giới hạn body 5 MiB và không route các thư viện `_lib`/`_mail` như API.

`epoch` khác thì client full pull; `rev` tăng sau batch ghi; `chg` giữ đường dẫn và score revision. Xóa doc trả null khi đồng bộ incremental. Schema hiện linh hoạt, không có OpenAPI/JSON schema hoặc validation đủ tất cả field. Smoke test chứng minh một tập trường hợp; chưa kiểm chứng mọi method, pagination lớn, race/concurrency hoặc Production transport.
