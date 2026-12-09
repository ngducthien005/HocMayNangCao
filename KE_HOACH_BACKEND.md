# Kế hoạch xây dựng và hoàn thiện Backend Modular Monolith (`d:\DA_HMNC`)

Tài liệu này tổng hợp **công nghệ thực tế đang sử dụng** trong đồ án và **lộ trình triển khai hoàn chỉnh Backend** để kết nối thông suốt giữa Cơ sở dữ liệu (`PostgreSQL + pgvector`) và Giao diện người dùng (`Next.js`) theo kiến trúc **Modular Monolith**.

---

## Phần 1 — Bối cảnh & Công nghệ sử dụng thực tế

Hiện tại, đồ án đã có sẵn lược đồ CSDL khởi tạo tại `backend/db/init.sql`, toàn bộ giao diện Frontend tại `frontend/src/` (kèm hợp đồng API tại `frontend/src/lib/api.ts`) và bộ khung Backend tại `backend/app/`.

| Thành phần | Công nghệ & Thư viện thực tế | Vai trò trong hệ thống |
| :--- | :--- | :--- |
| **Kiến trúc hệ thống** | **Modular Monolith** (1 ứng dụng FastAPI chia 6 domain module + `shared/`) | Tách ranh giới nghiệp vụ rõ ràng nhưng triển khai đơn giản, tối ưu chi phí và debug cho đồ án. |
| **Giao diện (Frontend)** | **Next.js 15.1.3** (App Router), **React 19**, **TypeScript 5**, **Tailwind CSS v4**, **Lucide React** | Cổng sinh viên kiểu HUCE (Tổng quan, Bảng điểm, CTĐT, TKB/Lịch thi, Học phí, Hồ sơ), Lộ trình AI, Widget chat AI góc phải và Admin Portal. |
| **Máy chủ (Backend)** | **Python 3.11+**, **FastAPI 0.115.6**, **Uvicorn**, **SQLAlchemy 2.0.36**, **psycopg 3.2.3**, **Pydantic v2** | Cung cấp REST API `/api/v1`, validate DTO, xử lý nghiệp vụ và điều phối AI/Rule Engine. |
| **Bảo mật & Tài liệu** | **JWT HS256** (`python-jose`), **bcrypt** (`passlib`), **PII Anonymizer** (`regex`), **PyMuPDF**, **python-docx** | Xác thực theo MSSV, phân quyền RBAC (`student`/`admin`), ẩn danh PII trước khi gọi LLM, đọc văn bản `.pdf`/`.docx`/`.txt`. |
| **AI (LLM & Embedding)** | **Google Gemini REST API** (`gemini-2.5-flash`, `text-embedding-004`) qua `httpx` + `MockAIClient` | Sinh câu trả lời RAG kèm trích dẫn, hỗ trợ SSE streaming, tạo vector 768 chiều và diễn giải lộ trình từ Rule Engine. |
| **CSDL & Vector Search** | **PostgreSQL 16** + extension **`pgvector`** (chỉ mục **HNSW** `vector_cosine_ops`) | Lưu dữ liệu quan hệ cổng sinh viên và lưu vector 768 chiều cho truy xuất ngữ nghĩa RAG trên cùng 1 CSDL. |
| **Đóng gói & Kiểm thử** | **Docker**, **Docker Compose**, Python **`unittest`** / API Integration Test | Đóng gói đồng bộ 3 service (`postgres`, `backend`, `frontend`) và kiểm thử tự động Rule Engine, PII, API. |

---

## Phần 2 — Kiến trúc Modular Monolith & Quy tắc phân lớp

### 2.1. Cấu trúc thư mục chuẩn

```text
backend/app/
├── main.py                         # Khởi tạo FastAPI, CORS, /health, gắn router 6 module
├── shared/                         # Hạ tầng dùng chung toàn ứng dụng
│   ├── config.py                   # Pydantic Settings đọc biến môi trường (.env)
│   ├── database.py                 # SQLAlchemy Engine, SessionLocal, get_db()
│   ├── security.py                 # JWT HS256, verify_password, get_current_user, require_role
│   ├── pii.py                      # Bộ lọc ẩn danh PII (email, SĐT, CCCD, MSSV, họ tên)
│   └── ai_client.py                # Protocol AIClient, GeminiAIClient (httpx), MockAIClient
└── modules/
    ├── auth/                       # Xác thực MSSV, cấp JWT, phân quyền RBAC
    ├── portal/                     # Hồ sơ, bảng điểm, CPA, TKB, lịch thi, học phí, thông báo
    ├── curriculum/                 # Khung CTĐT, danh sách học phần, quan hệ tiên quyết
    ├── roadmap/                    # Rule Engine xác định + LLM diễn giải lộ trình (FR2, FR3)
    ├── knowledge/                  # Admin nạp/cập nhật/xóa tài liệu + pgvector Hybrid Search (FR5)
    └── rag_chat/                   # Hỏi đáp RAG, streaming SSE, trích dẫn, lịch sử & feedback (FR1, FR4, FR6)
```

### 2.2. Chuẩn 5 lớp bên trong mỗi module & Ranh giới giao tiếp

Mỗi domain module trong `backend/app/modules/<module>/` tuân thủ đúng 5 lớp:
1. `models.py`: Ánh xạ ORM SQLAlchemy cho các bảng thuộc quyền sở hữu của module.
2. `schemas.py`: Pydantic DTO cho Request/Response, khớp 1-1 với kiểu dữ liệu TypeScript ở `frontend/src/lib/api.ts`.
3. `repository.py`: Chỉ thực hiện truy vấn SQLAlchemy / `pgvector`, không chứa logic nghiệp vụ.
4. `service.py`: Xử lý nghiệp vụ, validate dữ liệu và là **public interface duy nhất** cho module khác gọi.
5. `router.py`: Khai báo endpoint FastAPI `/api/v1/...`, gắn kiểm tra JWT và RBAC (`Role.STUDENT`, `Role.ADMIN`).

**Quy tắc ranh giới bắt buộc:**
- **Không query chéo bảng trực tiếp:** Module `roadmap` phải gọi qua `PortalService` và `CurriculumService`; module `rag_chat` phải gọi qua `KnowledgeService.search_chunks()`.
- **Cô lập AI & Bảo mật:** Mọi lời gọi LLM / Embedding đi qua `shared/ai_client.py` và bắt buộc chạy qua `redact_pii()` (`shared/pii.py`) trước khi gửi ngữ cảnh sinh viên ra dịch vụ ngoài.

---

## Phần 3 — Đối chiếu 6 Domain Module (API ↔ DB ↔ FE ↔ Việc cần bổ sung)

| Module | Bảng DB chính | Endpoint hiện có (đã khớp FE) | Hạng mục cần hoàn thiện / bổ sung |
| :--- | :--- | :--- | :--- |
| **`auth`** | `users` | `POST /auth/login`, `GET /auth/me`, `POST /auth/users` | Chuyển mật khẩu seed từ `plain$` sang băm `bcrypt`; bổ sung `POST /auth/change-password` và làm mới phiên an toàn. |
| **`curriculum`** | `programs`, `courses`, `course_prerequisites` | `GET /curriculum/{program_code}`, `POST /curriculum/courses` | Bổ sung `POST /curriculum/prerequisites` (gắn môn tiên quyết) và API sửa/xóa học phần cho quản trị viên. |
| **`portal`** | `students`, `enrollments_grades`, `schedules`, `tuitions`, `announcements` | `GET /portal/dashboard`, `GET/PATCH /portal/profile`, `GET /portal/transcript`, `GET /portal/schedules`, `GET /portal/tuitions`, `GET/POST /portal/announcements`, `GET /portal/admin/students` | Mở rộng Admin FR9: nhập/cập nhật điểm (`POST/PATCH /portal/admin/grades`), quản lý TKB/lịch thi và cập nhật trạng thái thanh toán học phí. |
| **`knowledge`** | `documents`, `document_chunks` | `GET/POST /knowledge/documents`, `DELETE /knowledge/documents/{id}` | Kiểm soát kích thước & định dạng tệp upload (tối đa 10MB), chạy `backfill.py` tạo vector cho dữ liệu seed. |
| **`rag_chat`** | `chat_sessions`, `chat_messages` | `POST /rag/ask`, `POST /rag/ask/stream`, `GET/DELETE /rag/sessions`, `GET /rag/sessions/{id}/messages`, `POST /rag/messages/{id}/feedback`, `GET /rag/admin/feedback/low-quality` | Bổ sung cột/cờ `is_resolved` cho `chat_messages` và API `PATCH /rag/admin/feedback/{id}/resolve` để đồng bộ với nút rà soát ở trang Admin FR6. |
| **`roadmap`** | *(Đọc qua `portal` & `curriculum`)* | `POST /roadmap/recommend` | Sửa logic What-If để tôn trọng đúng danh sách `simulated_passed_codes` từ FE gửi lên (không tự gộp cứng `in_progress_codes`). |

---

## Phần 4 — Lộ trình triển khai Backend theo 5 bước

### Bước 1 — Xử lý ngay 3 điểm kỹ thuật tồn đọng trước khi chạy thật
- [ ] **Sửa phiên bản Uvicorn trong `backend/requirements.txt`:** đổi `uvicorn[standard]==0.132.1` thành `uvicorn[standard]==0.32.1` (khớp với `backend/pyproject.toml`) để `pip install` và `docker compose build` chạy thành công.
- [ ] **Sửa logic giả lập What-If trong `backend/app/modules/roadmap/service.py`:** thay dòng `simulated_set = set(payload.simulated_passed_codes) | set(transcript.in_progress_codes)` thành `simulated_set = set(payload.simulated_passed_codes)` để khi sinh viên bỏ chọn môn đang học trên FE thì Rule Engine phản ánh chính xác kịch bản trượt/chưa qua.
- [ ] **Tạo vector embedding cho dữ liệu quy chế mẫu:** cấu hình `.env` (`AI_PROVIDER=gemini`, `GEMINI_API_KEY=...`), khởi động PostgreSQL và chạy `backend/app/modules/knowledge/backfill.py` để điền vector 768 chiều cho các dòng `document_chunks` có sẵn từ `init.sql`.

### Bước 2 — Hoàn thiện nghiệp vụ cho 6 domain module
- [ ] **`auth`:** dùng `hash_password()` (`bcrypt`) cho toàn bộ tài khoản tạo mới và dữ liệu seed trong `init.sql`; bổ sung API đổi mật khẩu cho sinh viên.
- [ ] **`curriculum` & `portal` (Admin FR9):** bổ sung đầy đủ API quản trị (gắn môn tiên quyết, nhập/cập nhật điểm theo từng kỳ và tự động tính lại CPA/tín chỉ đạt, cập nhật lịch thi và học phí).
- [ ] **`knowledge` (FR5):** giữ nguyên pipeline `Upload -> Extract (PyMuPDF/python-docx) -> Chunk (size 750, overlap 120) -> Embed (768d) -> pgvector`, bổ sung kiểm tra dung lượng tệp tối đa 10MB và MIME/phần mở rộng hợp lệ.
- [ ] **`rag_chat` (FR1, FR4, FR6):** bổ sung trạng thái `is_resolved` trên DB để lưu vết các câu trả lời kém đã được quản trị viên rà soát và xử lý.
- [ ] **`roadmap` (FR2–FR3):** đảm bảo mọi thay đổi từ bước 1 đều được phản ánh qua Rule Engine trước khi gọi `GeminiAIClient` diễn giải.

### Bước 3 — Nâng cấp chất lượng kỹ thuật và vận hành
- [ ] **Quản lý migration bằng Alembic:** thiết lập `alembic/` cho Backend để quản lý thay đổi lược đồ bảng/cột (ví dụ thêm cột `is_resolved`) một cách có kiểm soát thay vì phụ thuộc hoàn toàn vào `init.sql`.
- [ ] **Logging & Xử lý lỗi tập trung:** thêm middleware ghi log `request_id` và thời gian xử lý mỗi request; chuẩn hóa JSON lỗi (`400`, `401`, `403`, `404`, `422`, `500`) kèm cơ chế timeout/retry an toàn khi gọi Gemini API.
- [ ] **Giới hạn tần suất (Rate Limiting):** áp dụng rate-limit theo `user_id` cho các endpoint tốn chi phí AI (`/api/v1/rag/ask`, `/api/v1/rag/ask/stream`, `/api/v1/roadmap/recommend`).
- [ ] **Nối SSE Streaming sang Frontend:** tích hợp FE đọc `EventSource` / `ReadableStream` từ endpoint `POST /api/v1/rag/ask/stream` đang có sẵn ở BE để hiển thị chữ chạy dần theo thời gian thực.

### Bước 4 — Kiểm thử tích hợp nối 3 tầng (DB ↔ BE ↔ FE)
- [ ] **Unit Test thuần (không cần DB):** duy trì và mở rộng `backend/tests/test_roadmap_engine.py` bao phủ kiểm tra môn tiên quyết, ưu tiên môn điểm F, giới hạn tín chỉ, giả lập What-If và ẩn danh PII.
- [ ] **API Integration Test (với PostgreSQL + pgvector):** dùng `pytest` + FastAPI `TestClient` kiểm tra đủ luồng:
  - Đăng nhập lấy JWT & chặn truy cập trái quyền (`401` / `403` RBAC).
  - CRUD hồ sơ, bảng điểm, lịch học, học phí, thông báo.
  - Upload tài liệu PDF/DOCX/TXT (FR5) -> Hỏi đáp RAG có trích dẫn (FR1) -> Đánh dấu `👎` (FR6) -> Xem & rà soát tại Admin.
  - Gợi ý lộ trình & What-If (FR2–FR3).
- [ ] **Kiểm thử đầu-cuối (E2E) nối Frontend thật:** chạy đồng thời 3 dịch vụ, đăng nhập trên `http://localhost:3000` với `21010001 / password123` (Sinh viên) và `admin / password123` (Quản trị), xác nhận nhãn **"Chế độ Demo cục bộ"** trên giao diện biến mất hoàn toàn.

### Bước 5 — Đóng gói & Tiêu chí nghiệm thu (Definition of Done)
- [ ] Chạy trọn bộ hệ thống bằng một lệnh `docker compose up --build` (PostgreSQL `pgvector` healthy -> FastAPI `:8000/docs` -> Next.js `:3000`).
- [ ] Toàn bộ `unittest`, Integration Test và `next build` đạt `0` lỗi; thời gian phản hồi RAG trung bình `< 5 giây`, không có gợi ý lộ trình vi phạm tiên quyết, và không lộ dữ liệu PII trong log/prompt gửi ra ngoài.
