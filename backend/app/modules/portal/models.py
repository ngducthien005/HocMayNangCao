from datetime import date, datetime
from sqlalchemy import BigInteger, Boolean, Date, DateTime, ForeignKey, Integer, Numeric, String, Text, func
from sqlalchemy.orm import Mapped, mapped_column

from app.shared.database import Base


class StudentModel(Base):
    __tablename__ = "students"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False)
    student_code: Mapped[str] = mapped_column(String(30), unique=True, nullable=False)
    full_name: Mapped[str] = mapped_column(String(150), nullable=False)
    class_name: Mapped[str] = mapped_column(String(50), nullable=False)
    cohort: Mapped[str] = mapped_column(String(20), nullable=False)
    program_id: Mapped[int] = mapped_column(ForeignKey("programs.id"), nullable=False)
    email: Mapped[str | None] = mapped_column(String(150))
    phone: Mapped[str | None] = mapped_column(String(30))
    advisor_name: Mapped[str | None] = mapped_column(String(150))
    bank_account_masked: Mapped[str | None] = mapped_column(String(60))


class EnrollmentGradeModel(Base):
    __tablename__ = "enrollments_grades"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    student_id: Mapped[int] = mapped_column(ForeignKey("students.id", ondelete="CASCADE"), nullable=False)
    course_id: Mapped[int] = mapped_column(ForeignKey("courses.id", ondelete="CASCADE"), nullable=False)
    semester: Mapped[str] = mapped_column(String(20), nullable=False)
    process_score: Mapped[float | None] = mapped_column(Numeric(4, 2))
    final_score: Mapped[float | None] = mapped_column(Numeric(4, 2))
    total_score_10: Mapped[float | None] = mapped_column(Numeric(4, 2))
    gpa_4: Mapped[float | None] = mapped_column(Numeric(3, 2))
    letter_grade: Mapped[str | None] = mapped_column(String(5))
    status: Mapped[str] = mapped_column(String(20), nullable=False)


class ScheduleModel(Base):
    __tablename__ = "schedules"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    program_id: Mapped[int | None] = mapped_column(ForeignKey("programs.id", ondelete="CASCADE"))
    course_id: Mapped[int] = mapped_column(ForeignKey("courses.id", ondelete="CASCADE"), nullable=False)
    semester: Mapped[str] = mapped_column(String(20), nullable=False)
    schedule_type: Mapped[str] = mapped_column(String(20), nullable=False)
    day_of_week: Mapped[str] = mapped_column(String(20), nullable=False)
    period_range: Mapped[str] = mapped_column(String(40), nullable=False)
    room: Mapped[str] = mapped_column(String(50), nullable=False)
    lecturer: Mapped[str] = mapped_column(String(120), nullable=False)
    exam_date: Mapped[date | None] = mapped_column(Date)


class AnnouncementModel(Base):
    __tablename__ = "announcements"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    category: Mapped[str] = mapped_column(String(60), nullable=False)
    content: Mapped[str] = mapped_column(Text, nullable=False)
    is_pinned: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    published_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class TuitionModel(Base):
    __tablename__ = "tuitions"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    student_id: Mapped[int] = mapped_column(ForeignKey("students.id", ondelete="CASCADE"), nullable=False)
    semester: Mapped[str] = mapped_column(String(20), nullable=False)
    amount_due: Mapped[int] = mapped_column(BigInteger, nullable=False)
    amount_paid: Mapped[int] = mapped_column(BigInteger, nullable=False, default=0)
    status: Mapped[str] = mapped_column(String(20), nullable=False)
    due_date: Mapped[date | None] = mapped_column(Date)
