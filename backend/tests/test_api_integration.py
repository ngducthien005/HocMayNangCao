from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

try:
    from fastapi.testclient import TestClient
    from sqlalchemy import create_engine, event
    from sqlalchemy.orm import sessionmaker
    from sqlalchemy.pool import StaticPool

    from app.main import app
    from app.modules.auth.models import UserModel
    from app.modules.curriculum.models import (
        CourseModel,
        CoursePrerequisiteModel,
        ProgramModel,
    )
    from app.modules.portal.models import (
        AnnouncementModel,
        EnrollmentGradeModel,
        ScheduleModel,
        StudentModel,
        TuitionModel,
    )
    from app.shared.database import get_db
    from app.shared.security import hash_password

    HAS_FASTAPI = True
except ImportError:
    HAS_FASTAPI = False


@unittest.skipUnless(HAS_FASTAPI, "Yêu cầu FastAPI/SQLAlchemy trong môi trường backend runtime")
class TestPortalAndCoreApiIntegration(unittest.TestCase):
    def setUp(self) -> None:
        self.engine = create_engine(
            "sqlite+pysqlite:///:memory:",
            connect_args={"check_same_thread": False},
            poolclass=StaticPool,
        )

        @event.listens_for(self.engine, "connect")
        def _enable_sqlite_fk(dbapi_conn, _) -> None:
            cursor = dbapi_conn.cursor()
            cursor.execute("PRAGMA foreign_keys=ON")
            cursor.close()

        self.tables = [
            UserModel.__table__,
            ProgramModel.__table__,
            CourseModel.__table__,
            CoursePrerequisiteModel.__table__,
            StudentModel.__table__,
            EnrollmentGradeModel.__table__,
            ScheduleModel.__table__,
            AnnouncementModel.__table__,
            TuitionModel.__table__,
        ]
        for tbl in self.tables:
            tbl.create(self.engine)

        self.SessionTesting = sessionmaker(
            bind=self.engine, autoflush=False, autocommit=False, expire_on_commit=False
        )

        with self.SessionTesting() as db:
            prog = ProgramModel(
                code="CNTT-K66",
                name="Công nghệ thông tin (Kỹ sư)",
                total_required_credits=150,
                max_credits_per_term=22,
                min_credits_per_term=14,
            )
            db.add(prog)
            db.flush()

            admin_user = UserModel(
                username="admin",
                password_hash=hash_password("password123"),
                role="admin",
            )
            student_user = UserModel(
                username="21010001",
                password_hash=hash_password("password123"),
                role="student",
            )
            db.add_all([admin_user, student_user])
            db.flush()

            student = StudentModel(
                user_id=student_user.id,
                student_code="21010001",
                full_name="Nguyễn Minh Tuấn",
                class_name="66IT3",
                cohort="K66",
                program_id=prog.id,
                email="21010001@st.huce.edu.vn",
                phone="0912345678",
                advisor_name="TS. Trần Văn Hùng",
                bank_account_masked="VietinBank **** 4821",
            )
            c1 = CourseModel(
                program_id=prog.id,
                code="IT1010",
                name="Nhập môn Lập trình",
                credits=3,
                recommended_semester=1,
                is_required=True,
                category="Cơ sở ngành",
            )
            c2 = CourseModel(
                program_id=prog.id,
                code="IT1020",
                name="Cấu trúc dữ liệu & Giải thuật",
                credits=3,
                recommended_semester=2,
                is_required=True,
                category="Cơ sở ngành",
            )
            c3 = CourseModel(
                program_id=prog.id,
                code="IT2010",
                name="Cơ sở dữ liệu",
                credits=3,
                recommended_semester=3,
                is_required=True,
                category="Cơ sở ngành",
            )
            db.add_all([student, c1, c2, c3])
            db.flush()

            db.add(CoursePrerequisiteModel(course_id=c2.id, prerequisite_course_id=c1.id))
            db.add(
                EnrollmentGradeModel(
                    student_id=student.id,
                    course_id=c1.id,
                    semester="2024-1",
                    process_score=8.5,
                    final_score=8.0,
                    total_score_10=8.2,
                    gpa_4=3.5,
                    letter_grade="B+",
                    status="passed",
                )
            )
            db.add(
                AnnouncementModel(
                    title="Thông báo mẫu",
                    category="Đào tạo",
                    content="Nội dung thông báo mẫu đủ dài.",
                    is_pinned=True,
                )
            )
            db.commit()

        def _override_get_db():
            db = self.SessionTesting()
            try:
                yield db
            finally:
                db.close()

        app.dependency_overrides[get_db] = _override_get_db
        self.client = TestClient(app)

    def tearDown(self) -> None:
        app.dependency_overrides.clear()
        self.engine.dispose()

    def _login_headers(self, username: str, password: str = "password123") -> dict[str, str]:
        resp = self.client.post(
            "/api/v1/auth/login",
            json={"username": username, "password": password},
        )
        self.assertEqual(resp.status_code, 200, resp.text)
        token = resp.json()["access_token"]
        return {"Authorization": f"Bearer {token}"}

    def test_health_and_request_headers(self) -> None:
        resp = self.client.get("/health")
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(resp.json()["architecture"], "modular-monolith")
        self.assertIn("x-request-id", resp.headers)
        self.assertIn("x-process-time-ms", resp.headers)

    def test_auth_login_me_change_password_and_rbac(self) -> None:
        # Sai mật khẩu -> 401 với format chuẩn
        bad = self.client.post(
            "/api/v1/auth/login",
            json={"username": "21010001", "password": "wrong-password"},
        )
        self.assertEqual(bad.status_code, 401)
        self.assertIn("request_id", bad.json())

        # Không token -> 401
        self.assertEqual(self.client.get("/api/v1/auth/me").status_code, 401)

        student_headers = self._login_headers("21010001")
        me_resp = self.client.get("/api/v1/auth/me", headers=student_headers)
        self.assertEqual(me_resp.status_code, 200)
        self.assertEqual(me_resp.json()["username"], "21010001")

        # Sinh viên không được tạo user -> 403
        forbidden = self.client.post(
            "/api/v1/auth/users",
            headers=student_headers,
            json={"username": "other_user", "password": "password123", "role": "student"},
        )
        self.assertEqual(forbidden.status_code, 403)

        # Đổi mật khẩu: sai mật khẩu cũ -> 400; trùng cũ -> 400; hợp lệ -> 200
        self.assertEqual(
            self.client.post(
                "/api/v1/auth/change-password",
                headers=student_headers,
                json={"old_password": "wrongold", "new_password": "newpass123"},
            ).status_code,
            400,
        )
        self.assertEqual(
            self.client.post(
                "/api/v1/auth/change-password",
                headers=student_headers,
                json={"old_password": "password123", "new_password": "password123"},
            ).status_code,
            400,
        )
        ok_pw = self.client.post(
            "/api/v1/auth/change-password",
            headers=student_headers,
            json={"old_password": "password123", "new_password": "newpass123"},
        )
        self.assertEqual(ok_pw.status_code, 200)

        # Mật khẩu cũ không còn đăng nhập được; mật khẩu mới thành công
        self.assertEqual(
            self.client.post(
                "/api/v1/auth/login",
                json={"username": "21010001", "password": "password123"},
            ).status_code,
            401,
        )
        self._login_headers("21010001", "newpass123")

    def test_curriculum_crud_and_cycle_detection(self) -> None:
        student_headers = self._login_headers("21010001")
        admin_headers = self._login_headers("admin")

        curr = self.client.get("/api/v1/curriculum/CNTT-K66", headers=student_headers)
        self.assertEqual(curr.status_code, 200)
        self.assertEqual(len(curr.json()["courses"]), 3)

        # Student bị chặn tạo môn -> 403
        self.assertEqual(
            self.client.post(
                "/api/v1/curriculum/courses",
                headers=student_headers,
                json={
                    "program_code": "CNTT-K66",
                    "code": "IT4090",
                    "name": "Môn thử nghiệm",
                    "credits": 3,
                    "recommended_semester": 5,
                },
            ).status_code,
            403,
        )

        # Admin tạo, sửa, xóa môn
        created = self.client.post(
            "/api/v1/curriculum/courses",
            headers=admin_headers,
            json={
                "program_code": "CNTT-K66",
                "code": "IT4090",
                "name": "Hệ phân tán",
                "credits": 3,
                "recommended_semester": 5,
            },
        )
        self.assertEqual(created.status_code, 201)
        course_id = created.json()["id"]

        # Trùng mã môn -> 409
        self.assertEqual(
            self.client.post(
                "/api/v1/curriculum/courses",
                headers=admin_headers,
                json={
                    "program_code": "CNTT-K66",
                    "code": "IT4090",
                    "name": "Hệ phân tán",
                    "credits": 3,
                    "recommended_semester": 5,
                },
            ).status_code,
            409,
        )

        updated = self.client.patch(
            f"/api/v1/curriculum/courses/{course_id}",
            headers=admin_headers,
            json={"credits": 4},
        )
        self.assertEqual(updated.status_code, 200)
        self.assertEqual(updated.json()["credits"], 4)

        # Tiên quyết hợp lệ: IT2010 cần IT1020
        pr_ok = self.client.post(
            "/api/v1/curriculum/prerequisites",
            headers=admin_headers,
            json={"course_code": "IT2010", "prerequisite_code": "IT1020"},
        )
        self.assertEqual(pr_ok.status_code, 201)

        # Tự phụ thuộc -> 400
        self.assertEqual(
            self.client.post(
                "/api/v1/curriculum/prerequisites",
                headers=admin_headers,
                json={"course_code": "IT2010", "prerequisite_code": "IT2010"},
            ).status_code,
            400,
        )

        # Chu trình gián tiếp IT1010 -> IT2010 -> IT1020 -> IT1010 -> 400
        self.assertEqual(
            self.client.post(
                "/api/v1/curriculum/prerequisites",
                headers=admin_headers,
                json={"course_code": "IT1010", "prerequisite_code": "IT2010"},
            ).status_code,
            400,
        )

        # Gỡ tiên quyết và xóa môn
        self.assertEqual(
            self.client.delete(
                "/api/v1/curriculum/prerequisites?course_code=IT2010&prerequisite_code=IT1020",
                headers=admin_headers,
            ).status_code,
            204,
        )
        self.assertEqual(
            self.client.delete(
                f"/api/v1/curriculum/courses/{course_id}",
                headers=admin_headers,
            ).status_code,
            204,
        )

    def test_portal_student_and_admin_full_lifecycle(self) -> None:
        student_headers = self._login_headers("21010001")
        admin_headers = self._login_headers("admin")

        # Sinh viên xem dashboard, cập nhật hồ sơ
        dash = self.client.get("/api/v1/portal/dashboard", headers=student_headers)
        self.assertEqual(dash.status_code, 200)
        self.assertEqual(dash.json()["cpa"], 3.5)

        prof = self.client.patch(
            "/api/v1/portal/profile",
            headers=student_headers,
            json={"phone": "0999888777"},
        )
        self.assertEqual(prof.status_code, 200)
        self.assertEqual(prof.json()["phone"], "0999888777")

        # Admin tạo, sửa, xóa sinh viên đồng bộ
        st_create = self.client.post(
            "/api/v1/portal/admin/students",
            headers=admin_headers,
            json={
                "student_code": "22010999",
                "full_name": "Phạm Văn An",
                "class_name": "67IT2",
                "cohort": "K67",
                "password": "password123",
            },
        )
        self.assertEqual(st_create.status_code, 201)
        st_id = st_create.json()["id"]

        # SV mới tạo đăng nhập được ngay
        self._login_headers("22010999")

        st_patch = self.client.patch(
            f"/api/v1/portal/admin/students/{st_id}",
            headers=admin_headers,
            json={"class_name": "67IT3"},
        )
        self.assertEqual(st_patch.status_code, 200)
        self.assertEqual(st_patch.json()["class_name"], "67IT3")

        self.assertEqual(
            self.client.delete(
                f"/api/v1/portal/admin/students/{st_id}",
                headers=admin_headers,
            ).status_code,
            204,
        )
        self.assertEqual(
            self.client.post(
                "/api/v1/auth/login",
                json={"username": "22010999", "password": "password123"},
            ).status_code,
            401,
        )

        # Admin nhập & sửa điểm (30% QT + 70% CK)
        g_create = self.client.post(
            "/api/v1/portal/admin/grades",
            headers=admin_headers,
            json={
                "student_code": "21010001",
                "course_code": "IT1020",
                "semester": "2024-2",
                "process_score": 5.0,
                "final_score": 3.0,
            },
        )
        self.assertEqual(g_create.status_code, 201)
        self.assertEqual(g_create.json()["letter_grade"], "F")
        grade_id = g_create.json()["id"]

        g_update = self.client.patch(
            f"/api/v1/portal/admin/grades/{grade_id}",
            headers=admin_headers,
            json={"process_score": 9.0, "final_score": 8.5},
        )
        self.assertEqual(g_update.status_code, 200)
        self.assertEqual(g_update.json()["letter_grade"], "A")
        self.assertEqual(g_update.json()["total_score_10"], 8.7)

        # Admin TKB / Lịch thi
        bad_exam = self.client.post(
            "/api/v1/portal/admin/schedules",
            headers=admin_headers,
            json={
                "program_code": "CNTT-K66",
                "course_code": "IT1020",
                "semester": "2025-1",
                "schedule_type": "exam",
                "day_of_week": "Thứ 6",
                "period_range": "Ca 1",
                "room": "H2-204",
                "lecturer": "Phòng Khảo thí",
            },
        )
        self.assertEqual(bad_exam.status_code, 400)

        sch_ok = self.client.post(
            "/api/v1/portal/admin/schedules",
            headers=admin_headers,
            json={
                "program_code": "CNTT-K66",
                "course_code": "IT1020",
                "semester": "2025-1",
                "schedule_type": "exam",
                "day_of_week": "Thứ 6",
                "period_range": "Ca 1",
                "room": "H2-204",
                "lecturer": "Phòng Khảo thí",
                "exam_date": "2026-01-20",
            },
        )
        self.assertEqual(sch_ok.status_code, 201)
        sch_id = sch_ok.json()["id"]
        self.assertEqual(
            self.client.delete(
                f"/api/v1/portal/admin/schedules/{sch_id}",
                headers=admin_headers,
            ).status_code,
            204,
        )

        # Admin Học phí
        tui_ok = self.client.post(
            "/api/v1/portal/admin/tuitions",
            headers=admin_headers,
            json={
                "student_code": "21010001",
                "semester": "2025-2",
                "amount_due": 9000000,
                "amount_paid": 0,
            },
        )
        self.assertEqual(tui_ok.status_code, 201)
        self.assertEqual(tui_ok.json()["status"], "unpaid")
        tui_id = tui_ok.json()["id"]

        tui_partial = self.client.patch(
            f"/api/v1/portal/admin/tuitions/{tui_id}",
            headers=admin_headers,
            json={"amount_paid": 4500000},
        )
        self.assertEqual(tui_partial.status_code, 200)
        self.assertEqual(tui_partial.json()["status"], "partial")

        tui_paid = self.client.patch(
            f"/api/v1/portal/admin/tuitions/{tui_id}",
            headers=admin_headers,
            json={"amount_paid": 9000000},
        )
        self.assertEqual(tui_paid.status_code, 200)
        self.assertEqual(tui_paid.json()["status"], "paid")

        # Admin Thông báo
        ann_ok = self.client.post(
            "/api/v1/portal/announcements",
            headers=admin_headers,
            json={
                "title": "Thông báo kiểm tra tích hợp",
                "category": "Đào tạo",
                "content": "Nội dung thông báo test API.",
                "is_pinned": False,
            },
        )
        self.assertEqual(ann_ok.status_code, 201)
        ann_id = ann_ok.json()["id"]
        ann_patch = self.client.patch(
            f"/api/v1/portal/announcements/{ann_id}",
            headers=admin_headers,
            json={"is_pinned": True},
        )
        self.assertEqual(ann_patch.status_code, 200)
        self.assertTrue(ann_patch.json()["is_pinned"])
        self.assertEqual(
            self.client.delete(
                f"/api/v1/portal/announcements/{ann_id}",
                headers=admin_headers,
            ).status_code,
            204,
        )


if __name__ == "__main__":
    unittest.main()
