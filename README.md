# Web Quản lý Sinh viên tích hợp Trợ lý AI

[![CI](https://github.com/ngducthien005/HocMayNangCao/actions/workflows/ci.yml/badge.svg)](https://github.com/ngducthien005/HocMayNangCao/actions/workflows/ci.yml)
[![CD](https://github.com/ngducthien005/HocMayNangCao/actions/workflows/cd.yml/badge.svg)](https://github.com/ngducthien005/HocMayNangCao/actions/workflows/cd.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

Hệ thống **Cổng thông tin sinh viên** tích hợp **Trợ lý AI Học vụ** xây dựng theo kiến trúc **Hybrid Polyglot**: **C# ASP.NET Core 10 + YARP Gateway**, **Python FastAPI + Google Gemini + `pgvector`** và **Next.js 15 (Static Export)**.

- **Trang web đang chạy (Production):** <https://sinhvienql.io.vn/>
- **API Gateway:** `https://api.sinhvienql.io.vn/api/v1`

---

## Tính năng chính

### Cổng Thông tin Sinh viên & Quản trị (`.NET 10`)
- **Xác thực & Phân quyền:** Đăng nhập bằng MSSV/tài khoản quản trị, JWT `HS256`, RBAC (`student` / `admin`), giới hạn tốc độ đăng nhập (rate limit), đổi mật khẩu.
- **Khung CTĐT đa khóa (`CNTT-K66..K69`):** Quản lý chương trình đào tạo, học phần và ràng buộc tiên quyết bằng **thuật toán DFS chống chu trình**.
- **Bảng điểm & CPA:** Theo dõi điểm quá trình/cuối kỳ, tự động tính điểm tổng kết, hệ 4, CPA tích lũy (xử lý học lại theo điểm cao nhất) và biểu đồ GPA qua từng học kỳ.
- **Thời khóa biểu 15 tiết & Lịch thi:** Lưới lịch tuần (Sáng/Chiều/Tối gồm Tiết 13–15), validate khung tiết/ca thi, chống trùng phòng học & giảng viên (`409 Conflict`), lọc tùy chọn `?semester=`.
- **Học phí & Thông báo:** Theo dõi công nợ học phí (`paid` / `partial` / `unpaid`) và thông báo đào tạo ghim nổi bật.
- **Phân hệ Quản trị Admin (18 API):** CRUD thông báo, sinh viên (transaction rollback khi lỗi), bảng điểm, TKB/lịch thi, học phí và kho tài liệu AI.

### Trợ lý AI Học vụ (`Python FastAPI` + `pgvector` + `Gemini`)
- **Chatbot RAG có trích dẫn nguồn:** Tìm kiếm ngữ nghĩa HNSW trên `pgvector` cho **6 bộ quy chế** chính thức, hỗ trợ upload/xóa PDF/DOCX/TXT và phản hồi 👍/👎 kèm trạng thái xử lý (`resolve`).
- **5 AI Tools cá nhân hóa:** Tự động gọi dữ liệu thực của sinh viên đang đăng nhập (`get_my_academic_transcript`, `get_my_schedules`, `get_my_tuitions`, `recommend_my_roadmap`, `search_regulations`).
- **SSE Streaming & Ẩn danh PII:** Phản hồi streaming mượt mà qua `/rag/ask/stream`, ẩn danh thông tin nhạy cảm trước khi gửi tới Gemini API.
- **Gợi ý lộ trình học tập & What-If:** Kết hợp Rule Engine đảm bảo tiên quyết/ưu tiên học lại môn điểm F/mở khóa học phần với giải thích cá nhân hóa.

---

## Kiến trúc Hybrid Polyglot (Gateway qua `.NET` + YARP)

Hệ thống gồm **2 dịch vụ Backend** dùng chung **PostgreSQL 16 (`pgvector`)** và **JWT `HS256`**, cùng **Frontend Next.js 15**:

```text
HocMayNangCao/
├── .github/workflows/
│   ├── ci.yml                      # 4 jobs: core-api, backend, frontend, docker
│   └── cd.yml                      # 3 jobs: GHCR publish, VPS deploy, Cloudflare R2 deploy
├── docker-compose.yml              # Môi trường phát triển local
├── docker-compose.prod.yml         # Triển khai production trên VPS
├── backend/
│   ├── core-api/                   # C# ASP.NET Core 10 Web API + YARP Reverse Proxy (:8000)
│   │   ├── src/CoreApi/
│   │   │   ├── Program.cs          # JWT HS256, SnakeCase JSON, CORS, Rate Limiter, YARP proxy
│   │   │   ├── Shared/             # AppSettings, AppDbContext, PasswordHasher, JwtTokenService
│   │   │   └── Modules/
│   │   │       ├── Auth/           # Đăng nhập MSSV, JWT, RBAC, đổi mật khẩu
│   │   │       ├── Curriculum/     # Khung CTĐT, CRUD học phần, tiên quyết & DFS chống chu trình
│   │   │       └── Portal/         # Hồ sơ, bảng điểm, CPA, TKB 15 tiết, học phí & Admin
│   │   └── tests/CoreApi.Tests/    # xUnit unit & integration tests (PostgreSQL)
│   └── ai-service/                 # Python FastAPI AI Service (:8001)
│       ├── db/init.sql             # Schema PostgreSQL + pgvector + seed data
│       ├── db/migrations/          # Script SQL cập nhật đa khóa CTĐT
│       ├── db/seed_docs/           # 6 bộ văn bản quy chế JSON
│       ├── alembic/                # Migrations cho knowledge & rag_chat
│       ├── app/
│       │   ├── main.py             # Entry point (knowledge, rag_chat, roadmap)
│       │   ├── shared/             # DB, config, AI client, Core API client, PII, security
│       │   └── modules/            # knowledge, rag_chat (5 tools + SSE), roadmap (Rule Engine)
│       └── tests/                  # Unit & integration tests Python AI Service
└── frontend/                       # Next.js 15 (App Router, Static Export) + Tailwind CSS v4
    ├── src/app/                    # 7 trang: /, /academics, /admin, /assistant, /login, /profile, /roadmap
    ├── src/components/             # PortalShell, Biểu đồ, Lưới TKB 15 tiết, Chat AI & 4 Tab Admin
    ├── src/lib/                    # api.ts, scheduleUtils.ts, demoData.ts
    └── tests/                      # Unit tests logic frontend
```

### Luồng định tuyến qua YARP Gateway

Frontend chỉ giao tiếp qua một endpoint duy nhất (`NEXT_PUBLIC_API_URL`, local mặc định `http://localhost:8000/api/v1`):

| Đường dẫn API | Dịch vụ xử lý | Vai trò |
| :--- | :--- | :--- |
| `/api/v1/auth/*`, `/api/v1/curriculum/*`, `/api/v1/portal/*` | `core-api` (`.NET 10` `:8000`) | Xác thực JWT, CTĐT/DFS, Cổng SV & 18 API Admin |
| `/api/v1/rag/*`, `/api/v1/knowledge/*`, `/api/v1/roadmap/*` | `ai-service` (`FastAPI` `:8001`) qua YARP | Chatbot RAG/SSE, Kho quy chế `pgvector`, Lộ trình AI |
| `ai-service` → `core-api` (`CORE_API_URL`) | Gọi nội bộ kèm Bearer JWT | Lấy bảng điểm, TKB, học phí & CTĐT khi chạy AI Tools / Roadmap |

---

## Chạy nhanh bằng Docker Compose (Local)

```bash
cp .env.example .env
docker compose up --build
```

- **Frontend:** `http://localhost:3000`
- **Core API & Swagger (khi bật `ENABLE_SWAGGER=true`):** `http://localhost:8000/docs`

### Tài khoản mẫu (Seed Data)

- **Sinh viên:** MSSV `21010001` / mật khẩu `password123`
- **Quản trị viên:** `admin` / mật khẩu `password123`

---

## Kiểm thử (Tất cả 3 phân hệ)

### 1. Core API (`.NET 10`)

```bash
cd backend/core-api
dotnet restore CoreApi.sln
dotnet build CoreApi.sln -c Release --no-restore

# Chạy riêng unit test (không cần PostgreSQL)
dotnet test tests/CoreApi.Tests/CoreApi.Tests.csproj -c Release --no-build --filter "FullyQualifiedName~CoreRulesTests" --verbosity normal

# Chạy đầy đủ unit + integration tests (cần PostgreSQL local)
dotnet test CoreApi.sln -c Release --no-build --verbosity normal
```

### 2. AI Service (`Python FastAPI`)

```bash
cd backend/ai-service
python -m compileall -q app tests
ruff check --select E9,F63,F7,F82 app tests
python -m unittest discover -s tests -v
```

### 3. Frontend (`Next.js 15`)

```bash
cd frontend
npm ci
npx tsc --noEmit
npm test
npm run build
```

---

## CI/CD & Triển khai Production

### CI ([`.github/workflows/ci.yml`](.github/workflows/ci.yml))
Tự động chạy khi `push` lên `main`/`develop` hoặc mở Pull Request vào `main` (**4 jobs**):
- **`core-api`:** Restore, build (`Release`) và chạy toàn bộ xUnit unit + integration tests `.NET 10` với PostgreSQL `pgvector:pg16`.
- **`backend`:** Kiểm tra cú pháp (`compileall`, `ruff`), chạy `unittest`, khởi tạo schema `init.sql` và smoke test `/health` của FastAPI.
- **`frontend`:** Chạy `npm ci`, `npx tsc --noEmit`, `npm test` và build production static export (`npm run build`).
- **`docker`:** Kiểm tra cấu hình `docker-compose.yml`, `docker-compose.prod.yml` và build thử cả **3 Docker images** (`core-api`, `ai-service`, `frontend`).

### CD ([`.github/workflows/cd.yml`](.github/workflows/cd.yml))
Tự động chạy khi `push` lên `main` hoặc tạo tag `v*.*.*` (**3 jobs**):
- **`publish`:** Build và đẩy 2 image backend **`core-api`** & **`ai-service`** lên GitHub Container Registry (`ghcr.io`).
- **`deploy`:** Khi `DEPLOY_ENABLED=true`, kết nối SSH tới VPS (`DEPLOY_PATH`, mặc định `/opt/da_hmnc`), pull image mới, chạy `docker compose -f docker-compose.prod.yml up -d --wait --remove-orphans`, chạy `alembic upgrade head` và `python -m app.modules.knowledge.backfill`.
- **`deploy-frontend-r2`:** Khi `R2_DEPLOY_ENABLED=true`, build static export `frontend/out` (với `NEXT_PUBLIC_API_URL`) và đồng bộ lên **Cloudflare R2** (`sinhvienql-frontend`) phục vụ qua `https://sinhvienql.io.vn/`.

Các biến & secret cần cấu hình tại `Settings -> Secrets and variables -> Actions` (environment `production`):
- **Variables:** `DEPLOY_ENABLED`, `DEPLOY_PATH`, `SSH_PORT`, `R2_DEPLOY_ENABLED`, `R2_ENDPOINT`, `R2_BUCKET`, `NEXT_PUBLIC_API_URL`.
- **Secrets:** `SSH_HOST`, `SSH_USER`, `SSH_PRIVATE_KEY`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`.

---

## Thành viên thực hiện

| Thành viên | Họ tên | Vai trò & Phụ trách chính |
| :---: | :---: | :--- |
| **TV1** | **Thiện** | Tech Lead, DevOps (Docker, CI/CD, VPS, Cloudflare R2), CSDL PostgreSQL + `pgvector` (13 bảng), Auth JWT/RBAC, YARP Gateway & Khung CTĐT đa khóa. |
| **TV2** | **Đồng** | AI Engineer — Phân hệ AI (`Python FastAPI`), RAG `pgvector` HNSW, 6 bộ quy chế, 5 AI Tools, SSE, Ẩn danh PII, Rule Engine Lộ trình & What-If. |
| **TV3** | **Hải** | Core Backend Developer (`.NET 10`) — Đồ thị tiên quyết DFS chống chu trình, Module Portal (25 endpoints SV/Admin), `PortalRules` (CPA, TKB 15 tiết, chống trùng lịch) & xUnit Tests. |
| **TV4** | **Đức** | Frontend Developer (`Next.js 15`) — Giao diện Sinh viên (CPA, TKB 15 tiết, Chat AI SSE, What-If), 4 Tab Quản trị Admin & Design System. |

---

## Giấy phép

Dự án được phát hành theo giấy phép [MIT](LICENSE).
