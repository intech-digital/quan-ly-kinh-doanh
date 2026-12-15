# Báo cáo tiếp quản và thiết lập repository INTECH

Ngày thực hiện: **2026-12-15**, múi giờ Asia/Saigon. Workspace: `C:\Intech_2026\Quan-ly-kinh-doanh`.

> Báo cáo này giữ kết quả tại thời điểm bàn giao ban đầu. Sau đó chủ sở hữu chuyển repository sang Public và yêu cầu sửa CI: đã nâng Nodemailer lên 10.6.7; cập nhật hiện tại tại [CI-DEPENDENCY-FIX.md](CI-DEPENDENCY-FIX.md). Các trạng thái FAIL/Private bên dưới mô tả snapshot bàn giao, không phải trạng thái hiện tại.

**Kết quả:** đã thiết lập và push baseline an toàn, chuẩn hóa Local, tài liệu, test, CI và backlog. Chưa đủ điều kiện nghiệm thu sạch bảo mật: dependency audit **FAIL** và branch protection **BLOCKED** theo gói GitHub. Không báo toàn bộ nhiệm vụ PASS.

## 1. Hiện trạng ban đầu và môi trường

- Source chưa có `.git`, history, remote, AGENTS hoặc test framework. Có HTML/CSS/JS thuần, Node CommonJS handlers, dev-server JSON, cấu hình Vercel, CRM xuất từ Odoo, Nodemailer và tích hợp Anthropic.
- Có lockfile v3, Nodemailer 6.10.1; README cũ mô tả không cần dependency là chưa đúng với chức năng email. `engines` cũ cho phép Node 18 đã không còn là baseline phù hợp.
- Có dữ liệu riêng tư/config triển khai ở `.env.local`, `.data/`, `.vercel/`, CRM và log/script triển khai. Đã kiểm kê và cách ly khỏi Git, giữ nguyên tại Local.
- Đã kiểm chứng: Node **v24.22.1**, npm **11.19.1**, Git **2.55.0.windows.5**. PowerShell chặn npm.ps1; dùng npm.cmd, không thay execution policy.
- Cài CLI portable ngoài workspace, đối chiếu SHA-256 với checksum release chính thức: GitHub CLI **2.107.0**, Gitleaks **8.30.1**. Không thay Git global identity. Git dùng user.name/user.email đã cấu hình sẵn.
- GitHub CLI ban đầu chưa đăng nhập; người dùng đã hoàn tất device flow chính thức. Xác minh membership Organization trạng thái active, role admin và quyền tạo Private repo. Repo đích chưa tồn tại trước khi tạo.

## 2. Repository, branch, commit và tag

| Hạng mục | Kết quả đã kiểm chứng |
|---|---|
| URL | https://github.com/intech-digital/quan-ly-kinh-doanh |
| Owner | intech-digital |
| Visibility | **PRIVATE** |
| Default branch | **main** |
| Remote origin | https://github.com/intech-digital/quan-ly-kinh-doanh.git |
| Quyền của phiên thao tác | ADMIN |
| Description | INTECH Sales Management System - Legacy application baseline for maintenance and future Enterprise Platform integration. |
| Code/documentation snapshot đã clone và test | `d9a305c3f30101532022b48c7eb2d420ec445835` |
| Annotated tag | `legacy-baseline-2026-12-15` |
| Commit tag trỏ tới | `cb99c806d179e2b477ac2fc8312c0ec0d25b74b8` — source gốc đã loại file riêng tư |
| Tag object | `14499980a08e6d14b01fc805c7923347258d9d66` |

Các commit đã push trước báo cáo này, từ cũ đến mới:

| SHA | Nội dung |
|---|---|
| cb99c80 | chore: establish sanitized legacy sales system baseline |
| fb379e7 | chore: standardize isolated local development and security guards |
| c98d88c | test: add isolated application smoke tests |
| 8612880 | ci: configure GitHub Actions continuous integration |
| d9a305c | docs: document legacy system architecture handover and backlog |

Báo cáo này được thêm bằng commit tài liệu riêng sau khi kiểm chứng remote; lấy SHA bằng `git log -1 -- docs/operations/EXECUTION-REPORT.md`. HEAD cuối cùng được nêu trong phản hồi bàn giao. Không có force push, rewrite history hoặc repository cá nhân thay thế.

Tag cố ý trỏ source ban đầu đã lọc, trước hardening Local/Test; không trỏ ngẫu nhiên tới commit tài liệu. Không deploy tag legacy vì còn các hành vi cũ đã nêu trong Security Audit.

## 3. Kiểm tra dữ liệu nhạy cảm

**PASS theo phạm vi kiểm tra:** không phát hiện credential thật hoặc giá trị CRM trong source/lịch sử đã push. Không xem đây là bảo đảm tuyệt đối.

- Gitleaks workspace phát hiện JWT tại `.env.local:2`; giữ nguyên file Local, không in token và không tự thu hồi.
- Trước baseline quét staged; trước push quét toàn history `--all` và tree source xuất riêng; đều không có finding. Scanner dùng `--redact=100`.
- Đối chiếu chương trình trên **57 Git blobs** tại snapshot d9a305c với giá trị env riêng tư và tập tên/người phụ trách/liên hệ/email/phone từ CRM: **0 match**; chỉ báo metadata, không in dữ liệu.
- Guard xác nhận không có đường dẫn riêng tư ở tracked files hoặc lịch sử. Không có secret/dữ liệu thật trong fixture hoặc backlog.
- Đối chiếu SHA-256 **9/9 tệp riêng tư gốc giữ nguyên**. UI (`index.html`, `mailtpl.js`, `logo.png`) và `vercel.json`, `.vercelignore` cũng giữ nguyên byte.
- README trên GitHub có cùng blob SHA với Local tại snapshot được kiểm tra; đã clone toàn repository Private từ GitHub và kiểm tra lại trên clone.

File/tập file bị loại khỏi Git, vẫn ở Local nếu đã tồn tại: `.env.local`, `.env.development.local` mới sinh, `.secret-da-dat`, `.secret-ok`, mọi `.secret-*`, `.tmp-secret*`, `.vercel/`, `.data/`, `data/du-lieu-crm.json`, log/backup/export, `deploy-log.txt`, `dua-len-vercel.bat`, `node_modules/`, private keys và build/test artifacts. Chỉ cho phép `.env.example` và `data/*.example.json` ở các nhóm tương ứng. `.gitignore` không thay thế kiểm tra tracked/history.

## 4. Những file được sửa và tạo

**Sửa từ source ban đầu:** `.gitignore`, `README.md`, `package.json`, `package-lock.json`, `dev-server.js`, `api/_lib.js`, `api/_mail.js`, `api/ai.js`, `api/crm.js`, `api/notify.js`.

**Tạo mới có trong Git:**

- `.env.example`, `.nvmrc`, `.gitattributes`, `AGENTS.md`.
- `lib/runtime.js`, `data/du-lieu-crm.example.json`.
- `scripts/setup-local.js`, `scripts/check-syntax.js`, `scripts/check-repository.js`, `scripts/sync-github-backlog.js`.
- `tests/smoke.test.js`, `tests/helpers/block-network.cjs`.
- `.github/workflows/ci.yml`, `.github/pull_request_template.md`, `.github/ISSUE_TEMPLATE/work-item.yml`.
- `docs/architecture/AS-IS.md`, `docs/business/FEATURE-INVENTORY.md`, `docs/api/API-INVENTORY.md`, `docs/database/DATA-OVERVIEW.md`, `docs/security/SECURITY-AUDIT.md`.
- `docs/operations/LOCAL-DEVELOPMENT.md`, `SYSTEM-HANDOVER.md`, `BACKLOG.md`, `backlog.json`, `EXECUTION-REPORT.md`, và `docs/ROADMAP.md`.

**Tạo Local và ignore:** `.env.development.local` có secret ngẫu nhiên, không in giá trị. Bản sao source ban đầu, fingerprints và kết quả scan đã redacted nằm ngoài repository trong thư mục công cụ tiếp quản của người vận hành. Không tự xóa file gốc hoặc backup.

Cấu trúc repository cuối cùng:

```text
quan-ly-kinh-doanh/
├── api/                    # Giữ routing và cấu trúc legacy
├── public/                 # Giữ nguyên UI
├── lib/runtime.js
├── data/du-lieu-crm.example.json
├── docs/
│   ├── architecture/AS-IS.md
│   ├── business/FEATURE-INVENTORY.md
│   ├── api/API-INVENTORY.md
│   ├── database/DATA-OVERVIEW.md
│   ├── security/SECURITY-AUDIT.md
│   ├── operations/          # Local, handover, backlog, report
│   └── ROADMAP.md
├── scripts/                # Setup, syntax, repo guard, backlog sync
├── tests/                  # node:test + outbound network blocker
├── .github/                # CI, PR/Issue templates
├── .env.example
├── .gitignore
├── .gitattributes
├── .nvmrc
├── .vercelignore
├── package.json
├── package-lock.json
├── dev-server.js
├── vercel.json
├── README.md
└── AGENTS.md
```

## 5. Local và kiểm thử

| Kiểm tra | Trạng thái | Bằng chứng / giới hạn |
|---|---|---|
| Cài dependency bằng npm ci | PASS | Workspace và clone mới từ GitHub; dùng --ignore-scripts |
| Setup Local | PASS | Sinh file riêng; chạy lần hai giữ nguyên, không ghi đè |
| npm run dev | PASS | Cổng kiểm chứng do OS chọn, loopback; trang chủ HTTP 200 và `/api/data` 200, anonymous docs rỗng; đã dừng đúng server do nhiệm vụ tạo |
| Cú pháp JS và inline HTML | PASS | 25 file/script ở snapshot cuối code, gồm CJS blocker |
| Repository guard | PASS | Kiểm tra tracked/history filenames và token patterns |
| Smoke test | PASS | **17 passed, 0 failed, 0 skipped, 0 cancelled** gồm test cha và 16 trường hợp con |
| Clone sạch không có dữ liệu/env cũ | PASS | npm ci, syntax, guard, cùng 17 test và setup idempotent |
| npm audit | **FAIL** | 1 dependency mức high: Nodemailer 6.10.1; 22 advisory, 5 high tại ngày rà soát; bản fix npm đề xuất 10.6.7 là major |
| Kiểm thử UI bằng trình duyệt | NOT RUN | Đã kiểm HTTP/inline syntax, chưa nghiệm thu tương tác tất cả màn hình |
| SMTP/Anthropic/Redis thật | NOT RUN | Không thực hiện theo ràng buộc nhiệm vụ; test chặn outbound fetch/TCP/TLS |
| Backup/restore Production | NOT RUN | Chỉ test backup/import giả không reset trong thư mục tạm |

Smoke gồm khởi động/assets, từ chối file riêng tư/path traversal, JSON lỗi, metadata và API bảo vệ, setup code/tài khoản đầu tiên, login đúng/sai, token giả, fixture khi thiếu CRM thật, đọc/ghi/update, backup/import không reset, sale/viewer/cross-company, file upload/download, AI offline/care, SMTP verify skip và dry-run, password revocation, persistence sau restart, mất sample, Production không thay CRM bằng sample, DB hỏng được giữ nguyên, chặn SMTP trực tiếp và Production thiếu Redis không fallback JSON.

Test dùng `mkdtemp` dưới OS temp và thông tin giả; không ghi `.data/` của người dùng. Local dev mới dùng `.data/sandbox/dev-db.json`, không chạm `.data/dev-db.json` cũ. UI chưa đổi nên mô tả số CRM lịch sử vẫn giữ nguyên, còn API Local dùng 2 khách hàng/2 cơ hội giả.

## 6. GitHub Actions và bảo vệ nhánh

[CI đã kiểm chứng](https://github.com/intech-digital/quan-ly-kinh-doanh/actions/runs/49463560482), commit d9a305c, đã completed:

| Job | Kết quả thực tế |
|---|---|
| syntax-and-smoke (ubuntu-latest) | PASS |
| syntax-and-smoke (windows-latest) | PASS |
| secret-scan toàn Git history | PASS |
| dependency-audit | **FAIL**, bước npm run audit |
| Kết quả workflow chung | **FAIL** |

Workflow chỉ CI, không deploy, không Production secret; quyền contents:read, actions checkout/setup-node pin SHA; Gitleaks tải bản cố định và đối chiếu checksum. Không hạ mức audit hoặc continue-on-error để che finding.

**BLOCKED — branch protection:** đã thử GET/PUT protection của main, GitHub trả **HTTP 403** do gói **Free** không hỗ trợ tính năng đó cho repo Private. Không đổi visibility hoặc nâng gói. Cấu hình dự kiến yêu cầu 4 status checks, PR với **0 approving review**, không force push/xóa nhánh, không bắt admin bị khóa. Cần Organization xem xét GitHub Team hoặc gói hỗ trợ tương ứng; [giới hạn chính thức](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches). Trong khi chưa có bảo vệ kỹ thuật, áp dụng GitHub Flow theo README.

## 7. Backlog, milestone và quy trình

Đã tạo và kiểm tra **15 label theo yêu cầu, 4 milestone, 18 Issue**, tất cả Issue ở trạng thái open, chưa tự đánh dấu hoàn thành. Script đồng bộ đọc danh sách có sẵn và đối chiếu title để tránh tạo trùng. Chi tiết URL/tên/ưu tiên: [BACKLOG.md](BACKLOG.md).

- Milestone 1 — Phase 01 - Legacy System Handover: 5 Issue.
- Milestone 2 — Phase 02 - Legacy System Analysis: 10 Issue.
- Milestone 3 — Phase 03 - Business Requirements: 1 Issue.
- Milestone 4 — Phase 04 - Target Architecture: 2 Issue.

Issue **#1–#16** tương ứng toàn bộ danh sách yêu cầu ban đầu. **#17** xử lý Nodemailer high; **#18** xử lý xác thực cron tin User-Agent. Mỗi Issue có mục tiêu, phạm vi, checklist, tiêu chí hoàn thành, ưu tiên và milestone. Không chứa secret/dữ liệu thật. Có PR/Issue template, GitHub Flow và Conventional Commits; không áp dụng thay đổi chính sách Organization.

## 8. Rủi ro còn lại và công việc kế tiếp

Ưu tiên **P0**: xác nhận owner/quyền Vercel/Redis; lập backup/restore đầy đủ; inventory credential đã chia sẻ và kế hoạch rotation được duyệt; xử lý dependency high (#17) và cron authentication (#18). Không tự thay AUTH_SECRET vì ảnh hưởng session, cron và giải mã hộp thư.

**P1**: phân tích đầy đủ auth/RBAC liên công ty/bu, cfg và file legacy thiếu unit, mustChange tại API, rate limit/setup race, concurrent writes và validation/merge; xác nhận khách hàng/cơ hội/báo giá/KPI/Data Dictionary với phòng kinh doanh; đánh giá retention AI/nhân sự và ERP integration. Xem [Security Audit](../security/SECURITY-AUDIT.md).

**P2**: thiết kế Target Architecture và kế hoạch chuyển Core Platform sau khi yêu cầu được xác nhận. React/TypeScript, ASP.NET Core .NET LTS, Modular Monolith, PostgreSQL, ERP/IoT/AI chỉ là định hướng trong Roadmap. Không khởi tạo dự án hoặc repository tương lai.

Không đủ thông tin để kết luận Production an toàn, backup đầy đủ hoặc tài khoản dịch vụ đã được bàn giao. Không có thao tác ghi Production Database, reset Database, gửi email thật, gọi AI thật, deploy Vercel, liên kết GitHub–Vercel hoặc thay cấu hình Production trong nhiệm vụ này.
