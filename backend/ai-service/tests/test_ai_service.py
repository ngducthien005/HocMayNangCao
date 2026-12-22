import os
from pathlib import Path
import sys
import unittest
import uuid

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

try:
    from fastapi.testclient import TestClient
    import psycopg
    from sqlalchemy import create_engine
    from sqlalchemy.orm import sessionmaker

    from app.main import app
    from app.modules.knowledge.models import DocumentChunkModel, DocumentModel
    from app.modules.rag_chat.models import ChatMessageModel, ChatSessionModel
    from app.modules.roadmap import router as roadmap_router_module
    from app.shared.core_api_client import (
        CoreCourseDTO,
        CoreProgramCurriculumDTO,
        CoreTranscriptDTO,
    )
    from app.shared.database import get_db
    from app.shared.security import create_access_token

    HAS_DEPS = True
except ImportError:
    HAS_DEPS = False


class _FakeCoreApiClient:
    def __init__(self) -> None:
        self.received_auth_headers: list[str] = []

    async def get_student_transcript(self, auth_header: str) -> CoreTranscriptDTO:
        self.received_auth_headers.append(auth_header)
        return CoreTranscriptDTO(
            student_code="21010001",
            full_name="Nguyễn Minh Tuấn",
            program_id=1,
            program_code="CNTT-K66",
            cpa=2.42,
            earned_credits=10,
            total_required_credits=150,
            passed_codes=["IT1010", "MA1010", "MA1020"],
            failed_codes=["IT1020"],
            in_progress_codes=["IT2020"],
        )

    async def get_program_curriculum(
        self, program_code: str, auth_header: str
    ) -> CoreProgramCurriculumDTO:
        self.received_auth_headers.append(auth_header)
        return CoreProgramCurriculumDTO(
            id=1,
            code=program_code,
            name="Công nghệ thông tin (Kỹ sư)",
            total_required_credits=150,
            max_credits_per_term=22,
            min_credits_per_term=14,
            courses=[
                CoreCourseDTO(1, "IT1010", "Nhập môn Lập trình", 3, 1, True, "Cơ sở ngành", []),
                CoreCourseDTO(2, "MA1010", "Giải tích 1", 4, 1, True, "Đại cương", []),
                CoreCourseDTO(3, "IT1020", "Cấu trúc dữ liệu & Giải thuật", 3, 2, True, "Cơ sở ngành", ["IT1010"]),
                CoreCourseDTO(4, "MA1020", "Đại số tuyến tính", 3, 2, True, "Đại cương", []),
                CoreCourseDTO(5, "IT2010", "Cơ sở dữ liệu", 3, 3, True, "Cơ sở ngành", ["IT1020"]),
                CoreCourseDTO(6, "IT2020", "Lập trình hướng đối tượng", 3, 3, True, "Cơ sở ngành", ["IT1010"]),
                CoreCourseDTO(7, "IT3010", "Công nghệ phần mềm", 3, 4, True, "Chuyên ngành", ["IT2010", "IT2020"]),
            ],
        )


@unittest.skipUnless(HAS_DEPS, "Yêu cầu dependencies Python AI Service")
class TestPythonAiService(unittest.TestCase):
    def test_health_and_only_ai_routes_exposed(self) -> None:
        client = TestClient(app)
        resp = client.get("/health")
        self.assertEqual(resp.status_code, 200)
        body = resp.json()
        self.assertEqual(body["status"], "ok")
        self.assertEqual(body["service"], "ai-service")

        # Xác nhận các route auth/curriculum/portal đã được gỡ hoàn toàn khỏi Python
        self.assertEqual(
            client.post("/api/v1/auth/login", json={"username": "admin", "password": "password123"}).status_code,
            404,
        )
        self.assertEqual(client.get("/api/v1/portal/announcements").status_code, 404)
        self.assertEqual(client.get("/api/v1/curriculum/CNTT-K66").status_code, 404)

    def test_roadmap_recommend_delegates_to_core_api_over_http(self) -> None:
        original_client = roadmap_router_module._service.core_api_client
        fake_client = _FakeCoreApiClient()
        roadmap_router_module._service.core_api_client = fake_client
        try:
            client = TestClient(app)
            token = create_access_token("21010001", "student", 2)
            headers = {"Authorization": f"Bearer {token}"}

            # Bỏ chọn IT2020 và IT1020 -> IT1020 phải được ưu tiên học lại, IT2010 bị chặn
            resp = client.post(
                "/api/v1/roadmap/recommend",
                headers=headers,
                json={"simulated_passed_codes": [], "max_credits": 18},
            )
            self.assertEqual(resp.status_code, 200, resp.text)
            data = resp.json()
            self.assertEqual(data["program_code"], "CNTT-K66")
            self.assertEqual(len(fake_client.received_auth_headers), 2)
            self.assertTrue(all(h == f"Bearer {token}" for h in fake_client.received_auth_headers))

            rec_codes = [c["code"] for c in data["next_semester_courses"]]
            self.assertIn("IT1020", rec_codes)
            self.assertEqual(rec_codes[0], "IT1020")
            # What-If đúng: không tự gộp IT2020 khi FE gửi simulated_passed_codes=[]
            self.assertIn("IT2020", rec_codes)
            self.assertNotIn("IT2010", rec_codes)

            # Kiểm tra PII đã bị ẩn danh khỏi ai_explanation
            self.assertNotIn("Nguyễn Minh Tuấn", data["ai_explanation"])
            self.assertNotIn("21010001", data["ai_explanation"])

            # Giả lập đã qua IT1020 & IT2020 -> mở khóa IT2010
            resp_sim = client.post(
                "/api/v1/roadmap/recommend",
                headers=headers,
                json={"simulated_passed_codes": ["IT1020", "IT2020"], "max_credits": 18},
            )
            self.assertEqual(resp_sim.status_code, 200, resp_sim.text)
            sim_codes = [c["code"] for c in resp_sim.json()["next_semester_courses"]]
            self.assertIn("IT2010", sim_codes)
            self.assertNotIn("IT3010", sim_codes)
        finally:
            roadmap_router_module._service.core_api_client = original_client

    def test_knowledge_and_rag_chat_full_flow_on_postgres(self) -> None:
        raw_url = (
            os.getenv("TEST_DATABASE_URL")
            or os.getenv("DATABASE_URL")
            or "postgresql+psycopg://postgres:postgres@localhost:5432/student_portal_ai"
        )
        from sqlalchemy.engine import make_url

        base_url = make_url(raw_url)
        admin_url = base_url.set(drivername="postgresql", database="postgres").render_as_string(
            hide_password=False
        )
        test_db_name = f"ai_test_{uuid.uuid4().hex[:12]}"

        try:
            with psycopg.connect(admin_url, autocommit=True, connect_timeout=3) as conn:
                conn.execute(f'CREATE DATABASE "{test_db_name}"')
        except psycopg.OperationalError:
            self.skipTest("PostgreSQL không khả dụng để chạy integration test.")

        test_psycopg_url = base_url.set(drivername="postgresql", database=test_db_name).render_as_string(
            hide_password=False
        )
        test_sa_url = base_url.set(database=test_db_name).render_as_string(hide_password=False)
        engine = create_engine(test_sa_url, pool_pre_ping=True, future=True)

        try:
            with psycopg.connect(test_psycopg_url, autocommit=True) as conn:
                conn.execute("CREATE EXTENSION IF NOT EXISTS vector")

            for tbl in (
                DocumentModel.__table__,
                DocumentChunkModel.__table__,
                ChatSessionModel.__table__,
                ChatMessageModel.__table__,
            ):
                tbl.create(engine)

            SessionTesting = sessionmaker(
                bind=engine, autoflush=False, autocommit=False, expire_on_commit=False
            )

            def _override_get_db():
                db = SessionTesting()
                try:
                    yield db
                finally:
                    db.close()

            app.dependency_overrides[get_db] = _override_get_db
            client = TestClient(app)

            admin_headers = {"Authorization": f"Bearer {create_access_token('admin', 'admin', 1)}"}
            sv_headers = {"Authorization": f"Bearer {create_access_token('21010001', 'student', 2)}"}

            # RBAC: sinh viên không được quản trị kho tri thức
            self.assertEqual(
                client.get("/api/v1/knowledge/documents", headers=sv_headers).status_code,
                403,
            )

            # Admin upload tài liệu .txt
            sample_text = (
                "Điều 14 quy chế đào tạo: Sinh viên được xét học bổng khuyến khích học tập "
                "khi hoàn thành tối thiểu 15 tín chỉ và GPA từ 3.20 trở lên."
            )
            up_resp = client.post(
                "/api/v1/knowledge/documents",
                headers=admin_headers,
                data={"title": "Quy chế học bổng HUCE", "doc_type": "Quy chế đào tạo"},
                files={"file": ("hoc_bong.txt", sample_text.encode("utf-8"), "text/plain")},
            )
            self.assertEqual(up_resp.status_code, 201, up_resp.text)
            doc_id = up_resp.json()["id"]
            self.assertGreaterEqual(up_resp.json()["chunk_count"], 1)

            # Sinh viên hỏi đáp RAG
            ask_resp = client.post(
                "/api/v1/rag/ask",
                headers=sv_headers,
                json={"question": "Điều kiện xét học bổng là gì?"},
            )
            self.assertEqual(ask_resp.status_code, 200, ask_resp.text)
            ask_data = ask_resp.json()
            self.assertGreaterEqual(len(ask_data["citations"]), 1)
            session_id = ask_data["session_id"]
            msg_id = ask_data["message_id"]

            # Đánh dấu feedback kém (-1) -> Admin đọc được
            fb_resp = client.post(
                f"/api/v1/rag/messages/{msg_id}/feedback",
                headers=sv_headers,
                json={"feedback": -1, "note": "Cần thêm mức tiền học bổng"},
            )
            self.assertEqual(fb_resp.status_code, 200, fb_resp.text)

            low_q = client.get("/api/v1/rag/admin/feedback/low-quality", headers=admin_headers)
            self.assertEqual(low_q.status_code, 200, low_q.text)
            self.assertEqual(len(low_q.json()), 1)

            # Xóa session & document
            self.assertEqual(
                client.delete(f"/api/v1/rag/sessions/{session_id}", headers=sv_headers).status_code,
                204,
            )
            self.assertEqual(
                client.delete(f"/api/v1/knowledge/documents/{doc_id}", headers=admin_headers).status_code,
                204,
            )
        finally:
            app.dependency_overrides.clear()
            engine.dispose()
            try:
                with psycopg.connect(admin_url, autocommit=True) as conn:
                    conn.execute(f'DROP DATABASE IF EXISTS "{test_db_name}" WITH (FORCE)')
            except psycopg.Error:
                pass


if __name__ == "__main__":
    unittest.main()
