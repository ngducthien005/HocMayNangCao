# Web Quản lý Sinh viên tích hợp Trợ lý AI (Hybrid: C# .NET 10 + Python FastAPI)

Hệ thống kết hợp **Cổng thông tin sinh viên** (tham khảo mô hình `sinhvien.huce.edu.vn`) và **Trợ lý AI** (Chatbot RAG hỏi đáp quy chế có trích dẫn nguồn + Gợi ý lộ trình học tập cá nhân hóa).

## Kiến trúc Hybrid Polyglot (Gateway qua .NET + YARP)

Hệ thống tách thành **2 dịch vụ Backend** dùng chung PostgreSQL (`pgvector`) và JWT `HS256`:

```text
d:\DA_HMNC\
├── docker-compose.yml              # PostgreSQL (pgvector) + Core API (.NET 10) + AI Service (Python) + Frontend
├── backend/
│   ├── core-api/                   # C# ASP.NET Core 10 Web API + YARP Reverse Proxy (:8000)
│   │   ├── src/CoreApi/
│   │   │   ├── Program.cs          # JWT HS256, SnakeCase JSON, CORS, Swagger /docs, YARP proxy
│   │   │   ├── Shared/             # AppSettings, AppDbContext, PasswordHasher, JwtTokenService, Middleware
│   │   │   └── Modules/
│   │   │       ├── Auth/           # Đăng nhập MSSV, JWT, RBAC, đổi mật khẩu
│   │   │       ├── Curriculum/     # Khung CTĐT, CRUD học phần, tiên quyết & DFS chống chu trình
│   │   │       └── Portal/         # Hồ sơ, bảng điểm, CPA, TKB/lịch thi, thông báo, học phí & Admin FR9
│   │   └── tests/CoreApi.Tests/    # xUnit unit & integration tests (PostgreSQL)
│   └── ai-service/                 # Python FastAPI AI Service (:8001, entry point: app/main.py)
│       ├── db/init.sql             # Schema PostgreSQL + pgvector + dữ liệu mẫu
│       ├── alembic/                # Migrations (knowledge & rag_chat)
│       ├── app/
│       │   ├── main.py             # AI Service (chỉ mount roadmap, rag_chat, knowledge)
│       │   ├── shared/             # DB session, config, security, ai_client, core_api_client, pii, middleware
│       │   └── modules/            # Chỉ còn 3 module AI: roadmap, rag_chat, knowledge
│       └── tests/                  # Unit & integration tests Python AI Service
└── frontend/                       # Next.js (App Router) + Tailwind CSS (:3000)
```

### Luồng định tuyến qua YARP Gateway
- Frontend chỉ gọi duy nhất `http://localhost:8000/api/v1`:
  - `/api/v1/auth/*`, `/api/v1/curriculum/*`, `/api/v1/portal/*` → **C# ASP.NET Core 10 (`core-api`)** xử lý trực tiếp.
  - `/api/v1/rag/*`, `/api/v1/knowledge/*`, `/api/v1/roadmap/*` → **YARP** chuyển tiếp sang **Python FastAPI (`ai-service:8001`)** kèm header JWT gốc.
  - Khi xử lý `/api/v1/roadmap/recommend`, `ai-service` gọi HTTP nội bộ ngược sang `core-api` (`CORE_API_URL`) kèm Bearer token để lấy bảng điểm và khung CTĐT.

## Chạy nhanh bằng Docker Compose

```bash
cp .env.example .env
docker compose up --build
```

- Frontend: `http://localhost:3000`
- Backend API Docs (Swagger): `http://localhost:8000/docs`

## Tài khoản mẫu (Seed Data)
- **Sinh viên:** MSSV `21010001` / mật khẩu `password123`
- **Quản trị viên:** `admin` / mật khẩu `password123`

## Chạy kiểm thử Backend (không cần DB)

```bash
cd backend/ai-service
python -m unittest discover -s tests -v
```

## CI/CD (GitHub Actions)

Dự án sử dụng GitHub Actions trong thư mục `.github/workflows/`:

- **CI ([`.github/workflows/ci.yml`](.github/workflows/ci.yml))**: Tự động chạy khi `push` lên `main`/`develop` hoặc mở Pull Request vào `main`:
  - **Backend**: Kiểm tra cú pháp (`compileall`, `ruff`), chạy unit test (`unittest`) và kiểm tra khởi tạo schema `backend/ai-service/db/init.sql` + endpoint `/health` với PostgreSQL `pgvector:pg16`.
  - **Frontend**: Chạy `npm ci`, `npx tsc --noEmit` và `npm run build`.
  - **Docker**: Kiểm tra cấu hình `docker-compose.yml`, `docker-compose.prod.yml` và build thử cả 2 Docker image.
- **CD ([`.github/workflows/cd.yml`](.github/workflows/cd.yml))**: Tự động chạy khi `push` lên `main` hoặc tạo tag `v*.*.*`:
  - **Publish**: Build và đẩy image `backend` & `frontend` lên GitHub Container Registry (`ghcr.io`).
  - **Deploy (tùy chọn)**: Triển khai lên server qua SSH với [`docker-compose.prod.yml`](docker-compose.prod.yml) khi cấu hình biến và secret trong GitHub Repository (`Settings -> Secrets and variables -> Actions`, environment `production`):
    - **Variables**: `DEPLOY_ENABLED=true`, `DEPLOY_PATH` (mặc định `/opt/da_hmnc`), `SSH_PORT` (mặc định `22`), `NEXT_PUBLIC_API_URL` (URL API công khai cho frontend).
    - **Secrets**: `SSH_HOST`, `SSH_USER`, `SSH_PRIVATE_KEY` (cần tạo sẵn file `.env` trên server tại `DEPLOY_PATH` chứa `JWT_SECRET_KEY`, `POSTGRES_PASSWORD`, `GEMINI_API_KEY`, v.v.).
