# Web Quản lý Sinh viên tích hợp Trợ lý AI (Modular Monolith)

Hệ thống kết hợp **Cổng thông tin sinh viên** (tham khảo mô hình `sinhvien.huce.edu.vn`) và **Trợ lý AI** (Chatbot RAG hỏi đáp quy chế có trích dẫn nguồn + Gợi ý lộ trình học tập cá nhân hóa).

## Kiến trúc Modular Monolith

Toàn bộ Backend chạy trong **1 ứng dụng Python FastAPI duy nhất** nhưng được chia thành **6 domain module độc lập** kèm lớp dùng chung `app/shared/`:

```text
d:\DA_HMNC\
├── docker-compose.yml              # PostgreSQL (pgvector) + Backend + Frontend
├── backend/
│   ├── db/init.sql                 # Schema PostgreSQL + pgvector + dữ liệu mẫu
│   ├── app/
│   │   ├── main.py                 # Entry point, gắn router của 6 module
│   │   ├── shared/                 # DB session, config, security, ai_client, pii
│   │   └── modules/
│   │       ├── auth/               # Đăng nhập MSSV, JWT, RBAC
│   │       ├── portal/             # Hồ sơ, bảng điểm, CPA, TKB, lịch thi, thông báo, học phí
│   │       ├── curriculum/         # Khung CTĐT, môn học, môn tiên quyết
│   │       ├── roadmap/            # Rule Engine gợi ý lộ trình + LLM diễn giải (FR2, FR3)
│   │       ├── rag_chat/           # Chatbot RAG, stream, trích dẫn, lịch sử & 👍/👎 (FR1, FR4, FR6)
│   │       └── knowledge/          # Admin nạp/cập nhật/xóa tài liệu quy chế & pgvector (FR5)
│   └── tests/                      # Unit test Rule Engine & PII anonymizer
└── frontend/                       # Next.js (App Router) + Tailwind CSS
```

### Nguyên tắc ranh giới (Module Boundaries)
1. Mỗi module tự đóng gói `router.py`, `schemas.py`, `service.py`, `repository.py`, `models.py`.
2. **Không truy vấn chéo bảng trực tiếp:** ví dụ `roadmap` cần bảng điểm và môn tiên quyết thì chỉ gọi qua hàm public của `portal.service` và `curriculum.service`.
3. Mọi lời gọi LLM / Embedding đi qua `shared/ai_client.py` và bộ lọc ẩn danh PII (`shared/pii.py`).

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
cd backend
python -m unittest discover -s tests -v
```
