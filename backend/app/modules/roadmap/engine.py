from dataclasses import dataclass, field


@dataclass(frozen=True)
class CourseSpec:
    code: str
    name: str
    credits: int
    recommended_semester: int
    is_required: bool
    category: str
    prerequisite_codes: tuple[str, ...] = ()


@dataclass(frozen=True)
class RecommendedCourse:
    code: str
    name: str
    credits: int
    recommended_semester: int
    priority_reason: str


@dataclass(frozen=True)
class SemesterPlan:
    semester_index: int
    total_credits: int
    courses: list[RecommendedCourse] = field(default_factory=list)


@dataclass(frozen=True)
class RoadmapResult:
    next_semester_courses: list[RecommendedCourse]
    next_semester_credits: int
    blocked_courses: list[dict[str, object]]
    remaining_semesters: list[SemesterPlan]


def _unlock_count_map(courses: list[CourseSpec]) -> dict[str, int]:
    counts: dict[str, int] = {c.code: 0 for c in courses}
    for c in courses:
        for pre in c.prerequisite_codes:
            if pre in counts:
                counts[pre] += 1
    return counts


def recommend_next_semester(
    courses: list[CourseSpec],
    passed_codes: set[str],
    failed_codes: set[str],
    simulated_passed_codes: set[str] | None = None,
    max_credits: int = 22,
    preferred_focus: str | None = None,
) -> tuple[list[RecommendedCourse], int, list[dict[str, object]]]:
    """
    Rule Engine tất định:
    1. Gộp các môn đã qua + môn giả lập qua (what-if).
    2. Chỉ chọn các môn chưa qua và ĐÃ thỏa mãn toàn bộ môn tiên quyết.
    3. Sắp xếp ưu tiên: Môn nợ (failed) -> Môn bắt buộc đúng tiến độ -> Môn mở khóa nhiều môn sau -> Tự chọn hợp định hướng.
    4. Cắt danh sách sao cho tổng tín chỉ <= max_credits.
    """
    effective_passed = set(passed_codes) | set(simulated_passed_codes or set())
    unlock_counts = _unlock_count_map(courses)

    eligible: list[tuple[tuple[int, int, int, int, str], CourseSpec, str]] = []
    blocked: list[dict[str, object]] = []

    for course in courses:
        if course.code in effective_passed:
            continue

        missing_prereqs = [p for p in course.prerequisite_codes if p not in effective_passed]
        if missing_prereqs:
            blocked.append(
                {
                    "code": course.code,
                    "name": course.name,
                    "missing_prerequisites": missing_prereqs,
                }
            )
            continue

        is_failed = course.code in failed_codes
        focus_match = (
            1
            if preferred_focus and preferred_focus.lower() in course.category.lower()
            else 0
        )

        # Khóa sắp xếp nhỏ hơn = ưu tiên cao hơn
        sort_key = (
            0 if is_failed else 1,
            0 if course.is_required else 1,
            course.recommended_semester,
            -focus_match,
            -unlock_counts.get(course.code, 0),
            course.code,
        )

        if is_failed:
            reason = "Ưu tiên học lại (học phần chưa đạt)"
        elif unlock_counts.get(course.code, 0) > 0:
            reason = f"Mở khóa {unlock_counts[course.code]} học phần tiếp theo"
        elif course.is_required:
            reason = f"Học phần bắt buộc (kỳ khuyến nghị {course.recommended_semester})"
        elif focus_match:
            reason = f"Tự chọn phù hợp định hướng ({course.category})"
        else:
            reason = "Học phần tự chọn bổ sung tín chỉ"

        # Giữ sort_key cùng kiểu tuple 6 phần tử
        eligible.append(((sort_key[0], sort_key[1], sort_key[2], sort_key[3], f"{sort_key[4]:04d}_{sort_key[5]}"), course, reason))

    eligible.sort(key=lambda item: item[0])

    selected: list[RecommendedCourse] = []
    total_credits = 0
    for _, course, reason in eligible:
        if total_credits + course.credits > max_credits:
            continue
        selected.append(
            RecommendedCourse(
                code=course.code,
                name=course.name,
                credits=course.credits,
                recommended_semester=course.recommended_semester,
                priority_reason=reason,
            )
        )
        total_credits += course.credits

    return selected, total_credits, blocked


def build_full_roadmap(
    courses: list[CourseSpec],
    passed_codes: set[str],
    failed_codes: set[str],
    simulated_passed_codes: set[str] | None = None,
    max_credits: int = 22,
    preferred_focus: str | None = None,
    max_semesters: int = 10,
) -> RoadmapResult:
    """Sinh gợi ý kỳ tới (FR2) và phân bổ toàn bộ các học kỳ còn lại (FR3)."""
    next_courses, next_credits, blocked = recommend_next_semester(
        courses=courses,
        passed_codes=passed_codes,
        failed_codes=failed_codes,
        simulated_passed_codes=simulated_passed_codes,
        max_credits=max_credits,
        preferred_focus=preferred_focus,
    )

    virtual_passed = set(passed_codes) | set(simulated_passed_codes or set())
    virtual_failed = set(failed_codes)
    remaining_plans: list[SemesterPlan] = []

    for sem_idx in range(1, max_semesters + 1):
        sem_courses, sem_credits, _ = recommend_next_semester(
            courses=courses,
            passed_codes=virtual_passed,
            failed_codes=virtual_failed,
            simulated_passed_codes=None,
            max_credits=max_credits,
            preferred_focus=preferred_focus,
        )
        if not sem_courses:
            break
        remaining_plans.append(
            SemesterPlan(semester_index=sem_idx, total_credits=sem_credits, courses=sem_courses)
        )
        for c in sem_courses:
            virtual_passed.add(c.code)
            virtual_failed.discard(c.code)

    return RoadmapResult(
        next_semester_courses=next_courses,
        next_semester_credits=next_credits,
        blocked_courses=blocked,
        remaining_semesters=remaining_plans,
    )
