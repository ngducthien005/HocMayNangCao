from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.modules.curriculum.graph import creates_prerequisite_cycle  # noqa: E402
from app.modules.portal.rules import (  # noqa: E402
    calculate_grade_metrics,
    resolve_tuition_status,
)


class TestCurriculumPrerequisiteGraph(unittest.TestCase):
    def test_self_dependency_is_cycle(self) -> None:
        self.assertTrue(creates_prerequisite_cycle({}, 1, 1))

    def test_direct_and_indirect_cycles_detected(self) -> None:
        # 2 phụ thuộc 1; 3 phụ thuộc 2
        graph = {
            2: {1},
            3: {2},
        }
        # Nếu thêm: 1 phụ thuộc 2 -> tạo vòng lặp 1 <-> 2
        self.assertTrue(creates_prerequisite_cycle(graph, 1, 2))
        # Nếu thêm: 1 phụ thuộc 3 -> tạo vòng lặp 1 -> 3 -> 2 -> 1
        self.assertTrue(creates_prerequisite_cycle(graph, 1, 3))

    def test_valid_dag_edge_allowed(self) -> None:
        graph = {
            2: {1},
            3: {2},
        }
        # 4 phụ thuộc 3 (IT4010 cần IT3020) -> hợp lệ, không chu trình
        self.assertFalse(creates_prerequisite_cycle(graph, 4, 3))


class TestPortalRules(unittest.TestCase):
    def test_calculate_grade_metrics_weighted_30_70(self) -> None:
        # 0.3 * 9.0 + 0.7 * 8.5 = 8.65 -> round(..., 1) = 8.7 -> A (4.0)
        res_a = calculate_grade_metrics(9.0, 8.5)
        self.assertEqual(res_a.total_score_10, 8.7)
        self.assertEqual(res_a.gpa_4, 4.0)
        self.assertEqual(res_a.letter_grade, "A")
        self.assertEqual(res_a.status, "passed")

        # 0.3 * 5.0 + 0.7 * 3.0 = 3.6 -> F (0.0, failed)
        res_f = calculate_grade_metrics(5.0, 3.0)
        self.assertEqual(res_f.total_score_10, 3.6)
        self.assertEqual(res_f.gpa_4, 0.0)
        self.assertEqual(res_f.letter_grade, "F")
        self.assertEqual(res_f.status, "failed")

    def test_calculate_grade_metrics_boundaries_and_override(self) -> None:
        self.assertEqual(calculate_grade_metrics(None, None, total_score_10=8.0).letter_grade, "B+")
        self.assertEqual(calculate_grade_metrics(None, None, total_score_10=7.0).letter_grade, "B")
        self.assertEqual(calculate_grade_metrics(None, None, total_score_10=6.5).letter_grade, "C+")
        self.assertEqual(calculate_grade_metrics(None, None, total_score_10=5.5).letter_grade, "C")
        self.assertEqual(calculate_grade_metrics(None, None, total_score_10=5.0).letter_grade, "D+")
        self.assertEqual(calculate_grade_metrics(None, None, total_score_10=4.0).letter_grade, "D")

        in_prog = calculate_grade_metrics(8.0, None)
        self.assertEqual(in_prog.status, "in_progress")
        self.assertIsNone(in_prog.total_score_10)

        with self.assertRaises(ValueError):
            calculate_grade_metrics(11.0, 8.0)

    def test_resolve_tuition_status(self) -> None:
        self.assertEqual(resolve_tuition_status(8450000, 8450000), "paid")
        self.assertEqual(resolve_tuition_status(8450000, 9000000), "paid")
        self.assertEqual(resolve_tuition_status(8450000, 4000000), "partial")
        self.assertEqual(resolve_tuition_status(8450000, 0), "unpaid")
        with self.assertRaises(ValueError):
            resolve_tuition_status(8450000, -100)


class TestInitSqlSeedSecurity(unittest.TestCase):
    def test_seed_users_use_bcrypt_not_plain(self) -> None:
        init_sql = Path(__file__).resolve().parents[1] / "db" / "init.sql"
        content = init_sql.read_text(encoding="utf-8")
        self.assertNotIn("plain$", content)
        self.assertEqual(content.count("$2b$12$"), 4)


class TestInfrastructureFiles(unittest.TestCase):
    def test_alembic_and_middleware_exist(self) -> None:
        backend_root = Path(__file__).resolve().parents[1]
        self.assertTrue((backend_root / "alembic.ini").is_file())
        self.assertTrue((backend_root / "alembic" / "env.py").is_file())
        self.assertTrue((backend_root / "alembic" / "versions" / "0001_initial_baseline.py").is_file())
        self.assertTrue((backend_root / "app" / "shared" / "middleware.py").is_file())


if __name__ == "__main__":
    unittest.main()
