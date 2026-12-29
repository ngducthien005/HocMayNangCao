from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.modules.roadmap.engine import (  # noqa: E402
    CourseSpec,
    build_full_roadmap,
    recommend_next_semester,
)
from app.shared.pii import PIIContext, redact_pii  # noqa: E402


SAMPLE_CURRICULUM = [
    CourseSpec("IT1010", "Nhập môn Lập trình", 3, 1, True, "Cơ sở ngành", ()),
    CourseSpec("MA1010", "Giải tích 1", 4, 1, True, "Đại cương", ()),
    CourseSpec("IT1020", "Cấu trúc dữ liệu & Giải thuật", 3, 2, True, "Cơ sở ngành", ("IT1010",)),
    CourseSpec("MA1020", "Đại số tuyến tính", 3, 2, True, "Đại cương", ()),
    CourseSpec("IT2010", "Cơ sở dữ liệu", 3, 3, True, "Cơ sở ngành", ("IT1020",)),
    CourseSpec("IT2020", "Lập trình hướng đối tượng", 3, 3, True, "Cơ sở ngành", ("IT1010",)),
    CourseSpec("IT3010", "Công nghệ phần mềm", 3, 4, True, "Chuyên ngành", ("IT2010", "IT2020")),
    CourseSpec("IT3020", "Trí tuệ nhân tạo", 3, 4, True, "Chuyên ngành", ("IT1020",)),
    CourseSpec("IT4010", "Học máy ứng dụng", 3, 5, False, "Tự chọn AI", ("IT3020",)),
]


class TestRoadmapEngineAndPII(unittest.TestCase):
    def test_prerequisite_blocking(self) -> None:
        # Sinh viên nợ IT1020 -> các môn phụ thuộc IT1020 (IT2010, IT3020) phải bị chặn
        courses, _, blocked = recommend_next_semester(
            courses=SAMPLE_CURRICULUM,
            passed_codes={"IT1010", "MA1010", "MA1020"},
            failed_codes={"IT1020"},
            max_credits=22,
        )
        recommended_codes = {c.code for c in courses}
        blocked_codes = {b["code"] for b in blocked}
        self.assertIn("IT1020", recommended_codes)
        self.assertNotIn("IT2010", recommended_codes)
        self.assertNotIn("IT3020", recommended_codes)
        self.assertIn("IT2010", blocked_codes)
        self.assertIn("IT3020", blocked_codes)

    def test_failed_course_prioritized_first(self) -> None:
        courses, _, _ = recommend_next_semester(
            courses=SAMPLE_CURRICULUM,
            passed_codes={"IT1010", "MA1010", "MA1020"},
            failed_codes={"IT1020"},
            max_credits=22,
        )
        self.assertGreaterEqual(len(courses), 1)
        self.assertEqual(courses[0].code, "IT1020")
        self.assertIn("học lại", courses[0].priority_reason.lower())

    def test_credit_limit_enforced(self) -> None:
        courses, total_credits, _ = recommend_next_semester(
            courses=SAMPLE_CURRICULUM,
            passed_codes={"IT1010"},
            failed_codes={"IT1020"},
            max_credits=6,
        )
        self.assertLessEqual(total_credits, 6)
        self.assertEqual(sum(c.credits for c in courses), total_credits)

    def test_what_if_simulation_unlocks_dependents(self) -> None:
        # Giả lập qua IT1020 và IT2020 -> mở khóa được IT2010 và IT3020
        courses, _, _ = recommend_next_semester(
            courses=SAMPLE_CURRICULUM,
            passed_codes={"IT1010", "MA1010", "MA1020"},
            failed_codes=set(),
            simulated_passed_codes={"IT1020", "IT2020"},
            max_credits=22,
        )
        recommended_codes = {c.code for c in courses}
        self.assertIn("IT2010", recommended_codes)
        self.assertIn("IT3020", recommended_codes)
        self.assertNotIn("IT3010", recommended_codes)  # Chưa qua IT2010

    def test_full_roadmap_completes_all_courses_without_prereq_violation(self) -> None:
        roadmap = build_full_roadmap(
            courses=SAMPLE_CURRICULUM,
            passed_codes={"IT1010", "MA1010"},
            failed_codes=set(),
            max_credits=9,
        )
        self.assertGreaterEqual(len(roadmap.remaining_semesters), 2)
        completed = {"IT1010", "MA1010"}
        spec_map = {c.code: c for c in SAMPLE_CURRICULUM}
        for sem in roadmap.remaining_semesters:
            self.assertLessEqual(sem.total_credits, 9)
            for rec in sem.courses:
                for pre in spec_map[rec.code].prerequisite_codes:
                    self.assertIn(pre, completed)
            for rec in sem.courses:
                completed.add(rec.code)
        self.assertEqual(completed, set(spec_map.keys()))

    def test_unlock_count_priority_descending(self) -> None:
        courses = [
            CourseSpec("C0", "Môn mở 0 môn", 3, 2, True, "Cơ sở ngành", ()),
            CourseSpec("C1", "Môn mở 1 môn", 3, 2, True, "Cơ sở ngành", ()),
            CourseSpec("C2", "Môn mở 2 môn", 3, 2, True, "Cơ sở ngành", ()),
            CourseSpec("D1", "Phụ thuộc C1", 3, 3, True, "Chuyên ngành", ("C1",)),
            CourseSpec("D2", "Phụ thuộc C2 a", 3, 3, True, "Chuyên ngành", ("C2",)),
            CourseSpec("D3", "Phụ thuộc C2 b", 3, 3, True, "Chuyên ngành", ("C2",)),
        ]
        recommended, _, _ = recommend_next_semester(
            courses=courses,
            passed_codes=set(),
            failed_codes=set(),
            max_credits=9,
        )
        self.assertEqual([c.code for c in recommended], ["C2", "C1", "C0"])

    def test_pii_redaction(self) -> None:
        raw = (
            "Sinh viên Nguyễn Minh Tuấn (MSSV 21010001), SĐT 0912345678, "
            "CCCD 001205012345, email 21010001@st.huce.edu.vn hỏi về học bổng."
        )
        cleaned = redact_pii(
            raw,
            PIIContext(student_name="Nguyễn Minh Tuấn", student_code="21010001"),
        )
        self.assertNotIn("Nguyễn Minh Tuấn", cleaned)
        self.assertNotIn("21010001", cleaned)
        self.assertNotIn("0912345678", cleaned)
        self.assertNotIn("001205012345", cleaned)
        self.assertNotIn("@st.huce.edu.vn", cleaned)


if __name__ == "__main__":
    unittest.main()
