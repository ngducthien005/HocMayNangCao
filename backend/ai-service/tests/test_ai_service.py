from __future__ import annotations

import os
from pathlib import Path
import sys
import unittest
import uuid

os.environ.setdefault("AI_PROVIDER", "mock")
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

try:
    from fastapi.testclient import TestClient
    import psycopg
    from sqlalchemy import create_engine
    from sqlalchemy.orm import sessionmaker

    from app.main import app
    from app.modules.knowledge import service as knowledge_service_module
    from app.modules.knowledge.models import DocumentChunkModel, DocumentModel
    from app.modules.rag_chat.models import ChatMessageModel, ChatSessionModel
    from app.modules.roadmap import router as roadmap_router_module
    from app.shared.config import validate_jwt_secret
    from app.shared.core_api_client import (
        CoreCourseDTO,
        CoreGradeItemDTO,
        CoreProgramCurriculumDTO,
        CoreScheduleItemDTO,
        CoreStudentProfileDTO,
        CoreTranscriptDTO,
        CoreTuitionDTO,
    )
    from app.shared.database import get_db
    from app.shared.security import create_access_token

    HAS_DEPS = True
except ImportError:
    HAS_DEPS = False


class _FakeCoreApiClient:
    def __init__(self) -> None:
        self.received_auth_headers: list[str] = []

    async def get_student_profile(self, auth_header: str) -> CoreStudentProfileDTO:
        self.received_auth_headers.append(auth_header)
        return CoreStudentProfileDTO(
            student_code="21010001",
            full_name="Nguyễn Minh Tuấn",
            class_name="66IT3",
            cohort="K66",
            program_code="CNTT-K66",
            program_name="Công nghệ thông tin (Kỹ sư)",
            advisor_name="TS. Trần Văn Hùng",
        )

    async def get_student_schedules(self, auth_header: str) -> list[CoreScheduleItemDTO]:
        self.received_auth_headers.append(auth_header)
        return [
            CoreScheduleItemDTO(
                id=1,
                course_code="IT2020",
                course_name="Lập trình hướng đối tượng",
                semester="2025-1",
                schedule_type="exam",
                day_of_week="Thứ 6",
                period_range="Ca 1 (07:30-09:00)",
                room="H2-204",
                lecturer="Phòng Khảo thí",
                exam_date="2026-01-16",
            )
        ]

    async def get_student_tuitions(self, auth_header: str) -> list[CoreTuitionDTO]:
        self.received_auth_headers.append(auth_header)
        return [
            CoreTuitionDTO(
                id=1,
                semester="2025-2",
                amount_due=9120000,
                amount_paid=0,
                status="unpaid",
                due_date="2026-01-25",
            )
        ]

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
            grades=[
                CoreGradeItemDTO(
                    course_code="IT1020",
                    course_name="Cấu trúc dữ liệu & Giải thuật",
                    credits=3,
                    semester="2024-2",
                    process_score=5.0,
                    final_score=3.0,
                    total_score_10=3.6,
                    gpa_4=0.0,
                    letter_grade="F",
                    status="failed",
                )
            ],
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

    def test_jwt_secret_validation_and_knowledge_guards(self) -> None:
        from unittest.mock import patch

        with self.assertRaises(ValueError):
            validate_jwt_secret("a" * 31)
        self.assertEqual(validate_jwt_secret("a" * 32), "a" * 32)

        text = "Sinh viên cần hoàn thành tối thiểu mười lăm tín chỉ trong học kỳ để xét học bổng khuyến khích."
        chunks = knowledge_service_module.chunk_text_with_overlap(text, chunk_size=32, overlap=10)
        self.assertGreater(len(chunks), 2)
        words = set(text.split())
        for chunk in chunks:
            self.assertLessEqual(len(chunk), 32)
            for token in chunk.split():
                self.assertIn(token, words)

        # Chuỗi dài không khoảng trắng vẫn tiến triển bình thường, không lặp vô hạn
        long_token_chunks = knowledge_service_module.chunk_text_with_overlap("X" * 50, chunk_size=20, overlap=5)
        self.assertEqual(long_token_chunks[0], "X" * 20)

        with self.assertRaises(ValueError):
            knowledge_service_module._extract_pages_from_upload("broken.docx", b"not-a-zip")
        with self.assertRaises(ValueError):
            knowledge_service_module._extract_pages_from_upload("broken.pdf", b"not-a-pdf")

        app.dependency_overrides[get_db] = lambda: None
        try:
            client = TestClient(app)
            admin_headers = {"Authorization": f"Bearer {create_access_token('admin', 'admin', 1)}"}
            bad_docx = client.post(
                "/api/v1/knowledge/documents",
                headers=admin_headers,
                data={"title": "Lỗi DOCX", "doc_type": "Quy chế đào tạo"},
                files={"file": ("broken.docx", b"not-a-valid-docx", "application/octet-stream")},
            )
            self.assertEqual(bad_docx.status_code, 400)

            whitespace_only = client.post(
                "/api/v1/knowledge/documents",
                headers=admin_headers,
                data={"title": "Chỉ khoảng trắng", "doc_type": "Quy chế đào tạo"},
                files={"file": ("blank.txt", b"   \n\t  ", "text/plain")},
            )
            self.assertEqual(whitespace_only.status_code, 400)

            with patch.object(knowledge_service_module, "MAX_UPLOAD_BYTES", 32):
                too_large = client.post(
                    "/api/v1/knowledge/documents",
                    headers=admin_headers,
                    data={"title": "Quá lớn", "doc_type": "Quy chế đào tạo"},
                    files={"file": ("big.txt", b"x" * 33, "text/plain")},
                )
                self.assertEqual(too_large.status_code, 413)
        finally:
            app.dependency_overrides.pop(get_db, None)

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

            # Lấy danh sách tin nhắn trong phiên hội thoại (kiểm tra schema ChatMessageDTO)
            msgs_resp = client.get(
                f"/api/v1/rag/sessions/{session_id}/messages",
                headers=sv_headers,
            )
            self.assertEqual(msgs_resp.status_code, 200, msgs_resp.text)
            msgs_data = msgs_resp.json()
            self.assertGreaterEqual(len(msgs_data), 2)
            self.assertEqual(msgs_data[0]["role"], "user")
            self.assertIn("content", msgs_data[0])
            self.assertEqual(msgs_data[-1]["role"], "assistant")
            self.assertIn("content", msgs_data[-1])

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
            self.assertFalse(low_q.json()[0]["is_resolved"])

            # Admin đánh dấu đã rà soát (FR6 resolve)
            res_fb = client.patch(
                f"/api/v1/rag/admin/feedback/{msg_id}/resolve",
                headers=admin_headers,
                json={"is_resolved": True},
            )
            self.assertEqual(res_fb.status_code, 200, res_fb.text)
            self.assertTrue(res_fb.json()["is_resolved"])

            # Hội thoại đa lượt nối tiếp trên cùng session_id qua SSE stream
            stream_resp = client.post(
                "/api/v1/rag/ask/stream",
                headers=sv_headers,
                json={"question": "Thế còn loại Giỏi cần GPA bao nhiêu?", "session_id": session_id},
            )
            self.assertEqual(stream_resp.status_code, 200)
            self.assertIn('"type": "meta"', stream_resp.text)
            self.assertIn('"type": "done"', stream_resp.text)

            # Kiểm tra trạng thái AI Provider
            st_resp = client.get("/api/v1/rag/status", headers=sv_headers)
            self.assertEqual(st_resp.status_code, 200)
            self.assertIn("mode", st_resp.json())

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


@unittest.skipUnless(HAS_DEPS, "Yêu cầu dependencies Python AI Service")
class TestGeminiMultiturnAndRateLimit(unittest.TestCase):
    def test_gemini_model_normalization_and_multiturn_steps(self) -> None:
        from app.modules.rag_chat.service import (
            SlidingWindowRateLimiter,
            build_contextual_search_query,
        )
        from app.shared.ai_client import (
            GeminiAIClient,
            normalize_gemini_embed_model,
            normalize_gemini_model,
        )
        from fastapi import HTTPException

        self.assertEqual(normalize_gemini_model(""), "gemini-3.5-flash-lite")
        self.assertEqual(normalize_gemini_model("gemini-2.5-flash"), "gemini-helium")
        self.assertEqual(normalize_gemini_model("gemini-helium"), "gemini-helium")
        self.assertEqual(
            normalize_gemini_embed_model("text-embedding-004"),
            "gemini-embedding-001",
        )

        steps = GeminiAIClient._build_interaction_input(
            "Câu hỏi mới",
            history=[("user", "Điều kiện học bổng?"), ("assistant", "Cần GPA >= 3.20")],
        )
        self.assertIsInstance(steps, list)
        self.assertEqual(len(steps), 3)
        self.assertEqual(steps[0]["type"], "user_input")
        self.assertEqual(steps[1]["type"], "model_output")
        self.assertEqual(steps[2]["type"], "user_input")

        err_key = GeminiAIClient._translate_gemini_error(
            RuntimeError("400 API_KEY_INVALID: API key not valid")
        )
        self.assertEqual(err_key.status_code, 502)
        self.assertIn("GEMINI_API_KEY", str(err_key.detail))

        err_quota = GeminiAIClient._translate_gemini_error(
            RuntimeError("429 RESOURCE_EXHAUSTED: quota exceeded")
        )
        self.assertEqual(err_quota.status_code, 429)

        rewritten = build_contextual_search_query(
            "Thế còn loại Xuất sắc?",
            [("user", "Điều kiện xét học bổng khuyến khích học tập HUCE"), ("assistant", "GPA >= 3.2")],
        )
        self.assertIn("Điều kiện xét học bổng", rewritten)

        limiter = SlidingWindowRateLimiter()
        limiter.check(user_id=99, max_per_minute=2)
        limiter.check(user_id=99, max_per_minute=2)
        with self.assertRaises(HTTPException) as ctx:
            limiter.check(user_id=99, max_per_minute=2)
        self.assertEqual(ctx.exception.status_code, 429)

    def test_student_personal_tools_redact_pii_and_enforce_jwt(self) -> None:
        import asyncio
        import json
        from app.modules.knowledge.service import KnowledgeService
        from app.modules.rag_chat.tools import STUDENT_TOOL_DECLARATIONS, StudentToolExecutor
        from app.shared.ai_client import MockAIClient

        fake_core = _FakeCoreApiClient()
        executor = StudentToolExecutor(
            db=None,  # type: ignore[arg-type]
            auth_header="Bearer test-student-jwt",
            core_api_client=fake_core,  # type: ignore[arg-type]
            knowledge_service=KnowledgeService(),
            citations_sink=[],
        )

        async def _run_checks() -> None:
            tr_raw = await executor.execute("get_my_academic_transcript", {})
            self.assertNotIn("Nguyễn Minh Tuấn", tr_raw)
            self.assertNotIn("21010001", tr_raw)
            tr_obj = json.loads(tr_raw)
            self.assertEqual(tr_obj["cohort"], "K66")
            self.assertEqual(tr_obj["cpa_4"], 2.42)
            self.assertIn("IT1020", tr_obj["failed_codes"])

            sch_obj = json.loads(await executor.execute("get_my_schedules", {"schedule_type": "exam"}))
            self.assertEqual(sch_obj["count"], 1)
            self.assertEqual(sch_obj["schedules"][0]["room"], "H2-204")

            tui_obj = json.loads(await executor.execute("get_my_tuitions", {}))
            self.assertEqual(tui_obj["total_remaining_debt_vnd"], 9120000)

            rm_raw = await executor.execute("recommend_my_roadmap", {"max_credits": 18})
            self.assertNotIn("Nguyễn Minh Tuấn", rm_raw)
            rm_obj = json.loads(rm_raw)
            rec_codes = [c["code"] for c in rm_obj["next_semester_courses"]]
            self.assertEqual(rec_codes[0], "IT1020")

            # B8: max_credits > 28 tự fallback về max_credits_per_term (22); 28 hợp lệ
            rm_over = json.loads(await executor.execute("recommend_my_roadmap", {"max_credits": 29}))
            self.assertEqual(rm_over["max_credits_limit"], 22)
            rm_max = json.loads(await executor.execute("recommend_my_roadmap", {"max_credits": 28}))
            self.assertEqual(rm_max["max_credits_limit"], 28)

            # B5: _resolve_pii_context che họ tên SV và cache theo user_id
            from app.modules.rag_chat.service import RagChatService
            from app.shared.pii import redact_pii

            rag_svc = RagChatService(core_api_client=fake_core)  # type: ignore[arg-type]
            calls_before = len(fake_core.received_auth_headers)
            pii_ctx = await rag_svc._resolve_pii_context(2, "Bearer test-student-jwt")
            self.assertIsNotNone(pii_ctx)
            self.assertNotIn(
                "Nguyễn Minh Tuấn",
                redact_pii("Em là Nguyễn Minh Tuấn hỏi học bổng", pii_ctx),
            )
            calls_after_first = len(fake_core.received_auth_headers)
            await rag_svc._resolve_pii_context(2, "Bearer test-student-jwt")
            self.assertEqual(calls_after_first, calls_before + 1)
            self.assertEqual(len(fake_core.received_auth_headers), calls_after_first)

            mock_ai = MockAIClient()
            ans, used = await mock_ai.generate_with_tools(
                "sys",
                "Câu hỏi của sinh viên: Kiểm tra CPA, lịch thi và công nợ học phí của em?",
                tools=STUDENT_TOOL_DECLARATIONS,
                tool_executor=executor.execute,
            )
            self.assertIn("get_my_academic_transcript", used)
            self.assertIn("get_my_schedules", used)
            self.assertIn("get_my_tuitions", used)
            self.assertIn("9,120,000", ans)

        asyncio.run(_run_checks())
        self.assertTrue(all(h == "Bearer test-student-jwt" for h in fake_core.received_auth_headers))

    def test_gemini_client_model_fallback_and_tool_calling_loop(self) -> None:
        import asyncio
        from types import SimpleNamespace
        from app.shared.ai_client import GeminiAIClient

        class _FakeFunctionCallStep:
            def __init__(self, call_id: str, name: str, arguments: dict) -> None:
                self.type = "function_call"
                self.id = call_id
                self.name = name
                self.arguments = arguments

            def model_dump(self, exclude_none: bool = True) -> dict:
                _ = exclude_none
                return {
                    "type": self.type,
                    "id": self.id,
                    "name": self.name,
                    "arguments": self.arguments,
                }

        attempted_models: list[str] = []
        recorded_inputs: list[object] = []

        async def _fake_create(**kwargs):
            model = kwargs["model"]
            attempted_models.append(model)
            recorded_inputs.append(kwargs["input"])

            # Giả lập model chính bị quá tải 503 -> GeminiAIClient phải tự fallback sang gemini-3.1-flash-lite
            if model == "gemini-3.5-flash-lite":
                raise RuntimeError("503 SERVICE_UNAVAILABLE: model experiencing high demand")

            inp = kwargs["input"]
            has_func_result = isinstance(inp, list) and any(
                isinstance(step, dict) and step.get("type") == "function_result"
                for step in inp
            )

            if kwargs.get("stream"):
                async def _event_gen():
                    for piece in ("CPA ", "của bạn ", "là **3.50**."):
                        yield SimpleNamespace(
                            event_type="step.delta",
                            delta=SimpleNamespace(type="text", text=piece),
                        )

                return _event_gen()

            if kwargs.get("tools") and not has_func_result:
                return SimpleNamespace(
                    steps=[
                        _FakeFunctionCallStep(
                            "call_tx_1",
                            "get_my_academic_transcript",
                            {"semester": "2025-1"},
                        )
                    ],
                    output_text="",
                )

            return SimpleNamespace(steps=[], output_text="CPA của bạn là **3.50**.")

        client = GeminiAIClient(
            api_key="fake-test-key",
            model="gemini-3.5-flash-lite",
            embed_model="gemini-embedding-001",
        )
        client._client = SimpleNamespace(
            aio=SimpleNamespace(interactions=SimpleNamespace(create=_fake_create))
        )

        executed_calls: list[tuple[str, dict]] = []

        async def _fake_executor(name: str, args: dict) -> str:
            executed_calls.append((name, args))
            return '{"cpa_4": 3.50, "earned_credits": 6}'

        async def _exercise() -> None:
            # 1. generate_with_tools: fallback 503 + function_call -> function_result -> final output
            answer, used_tools = await client.generate_with_tools(
                system_prompt="sys",
                user_prompt="CPA của em?",
                tools=[{"type": "function", "name": "get_my_academic_transcript"}],
                tool_executor=_fake_executor,
            )
            self.assertEqual(answer, "CPA của bạn là **3.50**.")
            self.assertEqual(used_tools, ["get_my_academic_transcript"])
            self.assertEqual(executed_calls, [("get_my_academic_transcript", {"semester": "2025-1"})])
            self.assertIn("gemini-3.5-flash-lite", attempted_models)
            self.assertIn("gemini-3.1-flash-lite", attempted_models)

            # 2. stream_generate_with_tools: phát sự kiện ("tool", ...) rồi stream ("token", ...)
            stream_events: list[tuple[str, str]] = []
            async for ev in client.stream_generate_with_tools(
                system_prompt="sys",
                user_prompt="CPA của em?",
                tools=[{"type": "function", "name": "get_my_academic_transcript"}],
                tool_executor=_fake_executor,
            ):
                stream_events.append(ev)

            self.assertEqual(stream_events[0], ("tool", "get_my_academic_transcript"))
            streamed_text = "".join(val for kind, val in stream_events if kind == "token")
            self.assertEqual(streamed_text, "CPA của bạn là **3.50**.")

            # 3. stream_generate_with_tools: nếu stream không phát token nào, fallback vẫn giữ nguyên steps chứa function_result
            captured_fallback_inputs: list[list[dict]] = []

            async def _fake_empty_stream_create(**kwargs):
                inp = kwargs["input"]
                if kwargs.get("stream"):
                    async def _empty_gen():
                        if False:
                            yield None

                    return _empty_gen()
                if kwargs.get("tools"):
                    has_res = isinstance(inp, list) and any(
                        isinstance(step, dict) and step.get("type") == "function_result"
                        for step in inp
                    )
                    if not has_res:
                        return SimpleNamespace(
                            steps=[_FakeFunctionCallStep("call_ctx_1", "get_my_academic_transcript", {})],
                            output_text="",
                        )
                    captured_fallback_inputs.append(list(inp))
                    return SimpleNamespace(steps=[], output_text="Tổng hợp giữ nguyên ngữ cảnh.")
                return SimpleNamespace(steps=[], output_text="ok")

            client._client = SimpleNamespace(
                aio=SimpleNamespace(interactions=SimpleNamespace(create=_fake_empty_stream_create))
            )
            fb_events: list[tuple[str, str]] = []
            async for ev in client.stream_generate_with_tools(
                system_prompt="sys",
                user_prompt="Câu hỏi gốc cần giữ",
                tools=[{"type": "function", "name": "get_my_academic_transcript"}],
                tool_executor=_fake_executor,
            ):
                fb_events.append(ev)

            self.assertEqual(fb_events[-1], ("token", "Tổng hợp giữ nguyên ngữ cảnh."))
            self.assertEqual(len(captured_fallback_inputs), 1)
            self.assertTrue(
                any(
                    step.get("type") == "user_input"
                    and "Câu hỏi gốc cần giữ" in step.get("content", [{}])[0].get("text", "")
                    for step in captured_fallback_inputs[0]
                    if isinstance(step, dict)
                )
            )
            self.assertTrue(
                any(
                    isinstance(step, dict) and step.get("type") == "function_result"
                    for step in captured_fallback_inputs[0]
                )
            )

        asyncio.run(_exercise())


class TestRollbackAndCleanup(unittest.TestCase):
    def test_knowledge_upload_rolls_back_before_cleanup_and_preserves_original_error(self) -> None:
        if not HAS_DEPS:
            self.skipTest("Thiếu dependency Python FastAPI/SQLAlchemy")
        import asyncio
        from datetime import datetime, timezone
        from io import BytesIO
        from types import SimpleNamespace
        from unittest.mock import patch
        from fastapi import UploadFile
        from app.modules.knowledge.service import KnowledgeService

        events: list[str] = []

        class _FakeDb:
            def rollback(self) -> None:
                events.append("rollback")

        class _FakeRepo:
            def create_document(self, db, **kwargs):
                events.append("create_document")
                return SimpleNamespace(
                    id=42,
                    title=kwargs["title"],
                    source_filename=kwargs["source_filename"],
                    doc_type=kwargs["doc_type"],
                    status="processing",
                    chunk_count=0,
                    created_at=datetime.now(timezone.utc),
                )

            def save_chunks(self, db, doc, chunks):
                events.append("save_chunks")
                raise RuntimeError("db fail")

            def delete_document(self, db, document_id: int):
                events.append(f"delete_document:{document_id}")
                raise RuntimeError("cleanup fail")

        class _FakeAiClient:
            async def embed_batch(self, texts, *, is_query: bool = False):
                return [[0.0] * 768 for _ in texts]

        svc = KnowledgeService(repo=_FakeRepo())  # type: ignore[arg-type]
        upload = UploadFile(
            filename="quyche.txt",
            file=BytesIO("Điều 1. Nội dung quy chế kiểm thử rollback.".encode("utf-8")),
        )

        async def _run() -> None:
            with patch("app.modules.knowledge.service.get_ai_client", return_value=_FakeAiClient()):
                with self.assertRaisesRegex(RuntimeError, "db fail"):
                    await svc.ingest_upload(
                        _FakeDb(),  # type: ignore[arg-type]
                        file=upload,
                        title="Quy chế test",
                        doc_type="regulation",
                        uploaded_by=1,
                    )

        asyncio.run(_run())
        self.assertEqual(
            events,
            ["create_document", "save_chunks", "rollback", "delete_document:42"],
        )

    def test_rag_ask_failure_rolls_back_and_deletes_empty_new_session(self) -> None:
        if not HAS_DEPS:
            self.skipTest("Thiếu dependency Python FastAPI/SQLAlchemy")
        import asyncio
        from unittest.mock import patch
        from app.modules.rag_chat.schemas import AskRequest
        from app.modules.rag_chat.service import PreparedRagTurn, RagChatService

        events: list[str] = []

        class _FakeDb:
            def rollback(self) -> None:
                events.append("rollback")

        class _FakeRepo:
            def delete_message(self, db, message_id: int) -> None:
                events.append(f"delete_message:{message_id}")

            def delete_session_if_empty(self, db, session_id: int) -> None:
                events.append(f"delete_session_if_empty:{session_id}")

        class _FailingAiClient:
            async def generate_with_tools(self, *args, **kwargs):
                raise RuntimeError("llm fail")

        turn = PreparedRagTurn(
            session_id=10,
            user_message_id=99,
            safe_question="Xin chào",
            citations=[],
            user_prompt="prompt",
            history=[],
            auth_header="Bearer tok",
            created_new_session=True,
        )
        svc = RagChatService(repo=_FakeRepo())  # type: ignore[arg-type]

        async def _fake_prepare(*args, **kwargs):
            return turn

        async def _run() -> None:
            with (
                patch.object(svc, "prepare_turn", side_effect=_fake_prepare),
                patch("app.modules.rag_chat.service.get_ai_client", return_value=_FailingAiClient()),
            ):
                with self.assertRaisesRegex(RuntimeError, "llm fail"):
                    await svc.ask(
                        _FakeDb(),  # type: ignore[arg-type]
                        user_id=2,
                        payload=AskRequest(question="Xin chào"),
                        auth_header="Bearer tok",
                    )

        asyncio.run(_run())
        self.assertEqual(
            events,
            ["rollback", "delete_message:99", "delete_session_if_empty:10"],
        )

    def test_rag_stream_error_preserves_session_and_partial_messages(self) -> None:
        if not HAS_DEPS:
            self.skipTest("Thiếu dependency Python FastAPI/SQLAlchemy")
        import asyncio
        import json
        from unittest.mock import patch
        from fastapi import HTTPException
        from app.modules.rag_chat.service import PreparedRagTurn, RagChatService

        async def _run_case(emit_token_first: bool) -> tuple[list[str], list[dict]]:
            events: list[str] = []

            class _FakeDb:
                def rollback(self) -> None:
                    events.append("rollback")

            class _FakeRepo:
                def delete_message(self, db, message_id: int) -> None:
                    events.append(f"delete_message:{message_id}")

                def delete_session_if_empty(self, db, session_id: int) -> None:
                    events.append(f"delete_session_if_empty:{session_id}")

            class _FailingStreamAiClient:
                async def stream_generate_with_tools(self, *args, **kwargs):
                    if emit_token_first:
                        yield ("token", "Xin chào")
                    raise HTTPException(status_code=503, detail="Gemini lỗi tạm thời")

            turn = PreparedRagTurn(
                session_id=12,
                user_message_id=101,
                safe_question="Học bổng?",
                citations=[],
                user_prompt="prompt",
                history=[],
                auth_header="Bearer tok",
                created_new_session=True,
            )
            svc = RagChatService(repo=_FakeRepo())  # type: ignore[arg-type]
            payloads: list[dict] = []
            with patch(
                "app.modules.rag_chat.service.get_ai_client",
                return_value=_FailingStreamAiClient(),
            ):
                async for chunk in svc.stream_prepared_turn(_FakeDb(), turn):  # type: ignore[arg-type]
                    for line in chunk.splitlines():
                        if line.startswith("data: "):
                            payloads.append(json.loads(line[len("data: "):]))
            return events, payloads

        events_before, payloads_before = asyncio.run(_run_case(emit_token_first=False))
        self.assertEqual(events_before, ["rollback", "delete_message:101"])
        self.assertTrue(any(p.get("type") == "error" and p.get("status_code") == 503 for p in payloads_before))

        events_after, payloads_after = asyncio.run(_run_case(emit_token_first=True))
        self.assertEqual(events_after, ["rollback"])
        self.assertTrue(any(p.get("type") == "error" and p.get("status_code") == 503 for p in payloads_after))


if __name__ == "__main__":
    unittest.main()
