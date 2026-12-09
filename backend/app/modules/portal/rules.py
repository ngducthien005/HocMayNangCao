from dataclasses import dataclass
from decimal import Decimal, ROUND_HALF_UP


@dataclass(frozen=True)
class GradeCalculationResult:
    total_score_10: float | None
    gpa_4: float | None
    letter_grade: str | None
    status: str


_GRADE_SCALE: tuple[tuple[float, float, str, str], ...] = (
    (8.5, 4.0, "A", "passed"),
    (8.0, 3.5, "B+", "passed"),
    (7.0, 3.0, "B", "passed"),
    (6.5, 2.5, "C+", "passed"),
    (5.5, 2.0, "C", "passed"),
    (5.0, 1.5, "D+", "passed"),
    (4.0, 1.0, "D", "passed"),
)


def _validate_score(value: float | None, label: str) -> None:
    if value is not None and not (0.0 <= value <= 10.0):
        raise ValueError(f"{label} phải nằm trong khoảng 0.0 đến 10.0.")


def calculate_grade_metrics(
    process_score: float | None,
    final_score: float | None,
    total_score_10: float | None = None,
    status_override: str | None = None,
) -> GradeCalculationResult:
    """
    Tính điểm tổng kết hệ 10 (mặc định 30% QT + 70% CK), quy đổi điểm chữ,
    điểm hệ 4 và trạng thái đạt/trượt/đang học.
    """
    _validate_score(process_score, "Điểm quá trình")
    _validate_score(final_score, "Điểm cuối kỳ")
    _validate_score(total_score_10, "Điểm tổng kết")

    if status_override == "in_progress" or (total_score_10 is None and final_score is None):
        return GradeCalculationResult(
            total_score_10=None,
            gpa_4=None,
            letter_grade=None,
            status="in_progress",
        )

    if total_score_10 is not None:
        score_10 = float(Decimal(str(total_score_10)).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP))
    elif process_score is not None and final_score is not None:
        weighted = Decimal(str(process_score)) * Decimal("0.3") + Decimal(str(final_score)) * Decimal("0.7")
        score_10 = float(weighted.quantize(Decimal("0.1"), rounding=ROUND_HALF_UP))
    else:
        score_10 = float(Decimal(str(final_score)).quantize(Decimal("0.1"), rounding=ROUND_HALF_UP))  # type: ignore[arg-type]

    gpa_4 = 0.0
    letter_grade = "F"
    computed_status = "failed"
    for threshold, gpa, letter, st in _GRADE_SCALE:
        if score_10 >= threshold:
            gpa_4 = gpa
            letter_grade = letter
            computed_status = st
            break

    final_status = (
        status_override if status_override in ("passed", "failed") else computed_status
    )
    return GradeCalculationResult(
        total_score_10=score_10,
        gpa_4=gpa_4,
        letter_grade=letter_grade,
        status=final_status,
    )


def resolve_tuition_status(amount_due: int, amount_paid: int) -> str:
    """Suy luận trạng thái công nợ học phí từ số tiền phải nộp và đã nộp."""
    if amount_due < 0 or amount_paid < 0:
        raise ValueError("Số tiền học phí không được âm.")
    if amount_paid >= amount_due:
        return "paid"
    if amount_paid == 0:
        return "unpaid"
    return "partial"
