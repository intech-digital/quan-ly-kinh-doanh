# Roadmap INTECH

## Vai trò của hệ thống hiện tại

Quan-ly-kinh-doanh là **Legacy Sales Management System**. Tiếp tục duy trì, bảo vệ và phân tích làm cơ sở cho Enterprise Platform. Chưa có dự án React, TypeScript, .NET, PostgreSQL, IoT hoặc Python trong baseline này.

## Các giai đoạn đề xuất

1. **Phase 01 — Legacy System Handover:** source/repository an toàn, quyền sở hữu dịch vụ, backup/restore, credential handling. Đã có baseline và công cụ Local; các mục Production cần xác minh riêng.
2. **Phase 02 — Legacy System Analysis:** kiến trúc, auth/RBAC, khách hàng/cơ hội/báo giá, KPI, data dictionary, đa công ty, technical debt và khả năng tích hợp ERP. Hoàn thiện As-Is bằng workshop và bằng chứng.
3. **Phase 03 — Business Requirements:** khảo sát kinh doanh và phòng ban, ưu tiên use cases, non-functional requirements, SLA, ownership dữ liệu, điều kiện nghiệm thu và quy tắc phân quyền.
4. **Phase 04 — Target Architecture:** quyết định ranh giới module, hợp đồng API/integration, chuyển đổi dữ liệu, vận hành và rollout có rollback; dùng ADR sau khi có yêu cầu.

## Định hướng dài hạn, chưa triển khai

| Thành phần | Công nghệ/kiến trúc dự kiến |
|---|---|
| Enterprise Portal | React, TypeScript |
| Core Backend | ASP.NET Core .NET LTS, Modular Monolith |
| Business Database | PostgreSQL, schema riêng theo module |
| ERP Integration | Adapter và Background Worker |
| IoT Communication | MQTT |
| IoT Backend | C# và .NET Worker Service |
| IoT Database | PostgreSQL hoặc TimescaleDB |
| AI Integration | C# AI Gateway; Python cho AI/ML khi có nhu cầu |
| Infrastructure | Docker, CI/CD, Monitoring, Backup |

Repository tương lai có thể là `intech-digital/enterprise-platform`, `iot-platform`, `iot-firmware`, `technical-documentation`. **Không tạo những repository này trong đợt tiếp quản**. Chưa quyết định module boundary, lịch migration, sizing/hạ tầng hoặc chọn model AI. Định hướng không thay thế kế hoạch kinh doanh được duyệt; không rewrite hệ thống legacy trước khi chốt yêu cầu.
