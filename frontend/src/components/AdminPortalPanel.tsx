"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  BookOpen,
  BookPlus,
  CalendarDays,
  CreditCard,
  FileSpreadsheet,
  GitBranch,
  Megaphone,
  Pencil,
  Pin,
  Plus,
  Search,
  Trash2,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import {
  addPrerequisite,
  createAdminGrade,
  createAdminSchedule,
  createAdminStudent,
  createAdminTuition,
  createAnnouncement,
  createCourse,
  deleteAdminSchedule,
  deleteAdminStudent,
  deleteAnnouncement,
  deleteCourse,
  fetchAdminSchedules,
  fetchAdminStudentTranscript,
  fetchAdminTuitions,
  fetchAnnouncements,
  fetchCurriculum,
  removePrerequisite,
  updateAdminGrade,
  updateAdminStudent,
  updateAdminTuition,
  updateAnnouncement,
  updateCourse,
  type AdminStudentDTO,
  type AdminTuitionDTO,
  type AnnouncementDTO,
  type CourseDTO,
  type GradeItemDTO,
  type ScheduleItemDTO,
  type StudentTranscriptDTO,
} from "@/lib/api";
import {
  DEMO_ANNOUNCEMENTS,
  DEMO_CURRICULUM,
  DEMO_SCHEDULES,
  DEMO_TRANSCRIPT,
  DEMO_TUITIONS,
} from "@/lib/demoData";

type Fr9SubTab = "students" | "curriculum" | "grades" | "operations";

export default function AdminPortalPanel({
  students,
  setStudents,
  isDemo,
  onNotify,
}: {
  students: AdminStudentDTO[];
  setStudents: React.Dispatch<React.SetStateAction<AdminStudentDTO[]>>;
  isDemo: boolean;
  onNotify: (msg: string, isError?: boolean) => void;
}) {
  const [subTab, setSubTab] = useState<Fr9SubTab>("students");

  // 1. Students & Announcements
  const [studentQuery, setStudentQuery] = useState("");
  const [newStCode, setNewStCode] = useState("");
  const [newStName, setNewStName] = useState("");
  const [newStClass, setNewStClass] = useState("67IT1");
  const [newStCohort, setNewStCohort] = useState("K67");
  const [newStEmail, setNewStEmail] = useState("");
  const [newStPassword, setNewStPassword] = useState("password123");
  const [editingStudentId, setEditingStudentId] = useState<number | null>(null);
  const [editStName, setEditStName] = useState("");
  const [editStClass, setEditStClass] = useState("");
  const [editStCohort, setEditStCohort] = useState("");
  const [editStEmail, setEditStEmail] = useState("");

  const [announcements, setAnnouncements] =
    useState<AnnouncementDTO[]>(DEMO_ANNOUNCEMENTS);
  const [annTitle, setAnnTitle] = useState("");
  const [annCategory, setAnnCategory] = useState("Đào tạo");
  const [annContent, setAnnContent] = useState("");
  const [annPinned, setAnnPinned] = useState(true);

  // 2. Curriculum & Prerequisites
  const [courses, setCourses] = useState<CourseDTO[]>(DEMO_CURRICULUM.courses);
  const [courseCode, setCourseCode] = useState("");
  const [courseName, setCourseName] = useState("");
  const [courseCredits, setCourseCredits] = useState(3);
  const [courseSemester, setCourseSemester] = useState(5);
  const [courseCategory, setCourseCategory] = useState("Chuyên ngành");
  const [editingCourseId, setEditingCourseId] = useState<number | null>(null);
  const [editCourseName, setEditCourseName] = useState("");
  const [editCourseCredits, setEditCourseCredits] = useState(3);
  const [editCourseSem, setEditCourseSem] = useState(1);

  const [prereqTargetCode, setPrereqTargetCode] = useState("IT3010");
  const [prereqRequiredCode, setPrereqRequiredCode] = useState("IT1010");

  // 3. Grades
  const [selectedStudentCode, setSelectedStudentCode] = useState(
    students[0]?.student_code || "21010001"
  );
  const [transcript, setTranscript] =
    useState<StudentTranscriptDTO>(DEMO_TRANSCRIPT);
  const [gradeCourseCode, setGradeCourseCode] = useState("IT2010");
  const [gradeSemester, setGradeSemester] = useState("2025-1");
  const [gradeProcess, setGradeProcess] = useState("8.0");
  const [gradeFinal, setGradeFinal] = useState("7.5");
  const [editingGradeId, setEditingGradeId] = useState<number | null>(null);
  const [editProc, setEditProc] = useState("");
  const [editFin, setEditFin] = useState("");

  // 4. Schedules & Tuitions
  const [schedules, setSchedules] = useState<ScheduleItemDTO[]>(DEMO_SCHEDULES);
  const [schCourseCode, setSchCourseCode] = useState("IT2020");
  const [schSemester, setSchSemester] = useState("2025-2");
  const [schType, setSchType] = useState<"class" | "exam">("class");
  const [schDay, setSchDay] = useState("Thứ 3");
  const [schPeriod, setSchPeriod] = useState("Tiết 4-6 (09:25-11:55)");
  const [schRoom, setSchRoom] = useState("H1-205");
  const [schLecturer, setSchLecturer] = useState("TS. Trần Văn Hùng");
  const [schExamDate, setSchExamDate] = useState("");

  const [tuitions, setTuitions] = useState<AdminTuitionDTO[]>(() =>
    DEMO_TUITIONS.map((t) => ({
      ...t,
      student_id: 1,
      student_code: "21010001",
      student_name: "Nguyễn Minh Tuấn",
    }))
  );
  const [tuiStudentCode, setTuiStudentCode] = useState("21010001");
  const [tuiSemester, setTuiSemester] = useState("2025-2");
  const [tuiDue, setTuiDue] = useState("9120000");
  const [tuiPaid, setTuiPaid] = useState("0");
  const [tuiDate, setTuiDate] = useState("2026-01-25");

  useEffect(() => {
    fetchAnnouncements()
      .then((res) => setAnnouncements(res))
      .catch(() => setAnnouncements(DEMO_ANNOUNCEMENTS));

    fetchCurriculum("CNTT-K66")
      .then((res) => setCourses(res.courses))
      .catch(() => setCourses(DEMO_CURRICULUM.courses));

    fetchAdminSchedules()
      .then((res) => setSchedules(res))
      .catch(() => setSchedules(DEMO_SCHEDULES));

    fetchAdminTuitions()
      .then((res) => setTuitions(res))
      .catch(() => {
        // retain demo tuitions
      });
  }, []);

  useEffect(() => {
    if (!selectedStudentCode) return;
    fetchAdminStudentTranscript(selectedStudentCode)
      .then((res) => setTranscript(res))
      .catch(() => setTranscript(DEMO_TRANSCRIPT));
  }, [selectedStudentCode]);

  const filteredStudents = useMemo(() => {
    const q = studentQuery.trim().toLowerCase();
    if (!q) return students;
    return students.filter(
      (s) =>
        s.student_code.toLowerCase().includes(q) ||
        s.full_name.toLowerCase().includes(q) ||
        s.class_name.toLowerCase().includes(q)
    );
  }, [students, studentQuery]);

  // Handlers
  async function handleCreateStudent(e: React.FormEvent) {
    e.preventDefault();
    if (!newStCode.trim() || !newStName.trim()) return;
    try {
      const created = await createAdminStudent({
        student_code: newStCode.trim(),
        full_name: newStName.trim(),
        class_name: newStClass.trim(),
        cohort: newStCohort.trim(),
        program_code: "CNTT-K66",
        password: newStPassword,
        email: newStEmail.trim() || null,
      });
      setStudents((prev) => [...prev, created]);
      onNotify(`Đã tạo sinh viên ${created.student_code} - ${created.full_name}.`);
      setNewStCode("");
      setNewStName("");
      setNewStEmail("");
    } catch (err) {
      if (isDemo) {
        const demoItem: AdminStudentDTO = {
          id: Date.now(),
          student_code: newStCode.trim(),
          full_name: newStName.trim(),
          class_name: newStClass.trim(),
          cohort: newStCohort.trim(),
          email: newStEmail.trim() || `${newStCode.trim()}@st.huce.edu.vn`,
        };
        setStudents((prev) => [...prev, demoItem]);
        onNotify(`Đã thêm sinh viên ${demoItem.student_code} (Chế độ Demo).`);
        setNewStCode("");
        setNewStName("");
        setNewStEmail("");
      } else {
        onNotify(err instanceof Error ? err.message : "Không thể tạo sinh viên.", true);
      }
    }
  }

  async function handleSaveStudentEdit(studentId: number) {
    try {
      const updated = await updateAdminStudent(studentId, {
        full_name: editStName.trim(),
        class_name: editStClass.trim(),
        cohort: editStCohort.trim(),
        email: editStEmail.trim() || null,
      });
      setStudents((prev) => prev.map((s) => (s.id === studentId ? updated : s)));
      setEditingStudentId(null);
      onNotify(`Đã cập nhật hồ sơ sinh viên ${updated.student_code}.`);
    } catch (err) {
      if (isDemo) {
        setStudents((prev) =>
          prev.map((s) =>
            s.id === studentId
              ? {
                  ...s,
                  full_name: editStName.trim(),
                  class_name: editStClass.trim(),
                  cohort: editStCohort.trim(),
                  email: editStEmail.trim() || null,
                }
              : s
          )
        );
        setEditingStudentId(null);
        onNotify("Đã cập nhật hồ sơ sinh viên (Chế độ Demo).");
      } else {
        onNotify(err instanceof Error ? err.message : "Không thể sửa sinh viên.", true);
      }
    }
  }

  async function handleDeleteStudent(student: AdminStudentDTO) {
    try {
      await deleteAdminStudent(student.id);
      setStudents((prev) => prev.filter((s) => s.id !== student.id));
      onNotify(`Đã xóa sinh viên ${student.student_code}.`);
    } catch (err) {
      if (isDemo) {
        setStudents((prev) => prev.filter((s) => s.id !== student.id));
        onNotify(`Đã xóa sinh viên ${student.student_code} (Chế độ Demo).`);
      } else {
        onNotify(err instanceof Error ? err.message : "Không thể xóa sinh viên.", true);
      }
    }
  }

  async function handlePublishAnnouncement(e: React.FormEvent) {
    e.preventDefault();
    if (!annTitle.trim() || !annContent.trim()) return;
    try {
      const created = await createAnnouncement({
        title: annTitle.trim(),
        category: annCategory,
        content: annContent.trim(),
        is_pinned: annPinned,
      });
      setAnnouncements((prev) => [created, ...prev]);
      onNotify("Đã đăng thông báo mới lên Cổng Sinh viên.");
      setAnnTitle("");
      setAnnContent("");
    } catch (err) {
      if (isDemo) {
        const demoAnn: AnnouncementDTO = {
          id: Date.now(),
          title: annTitle.trim(),
          category: annCategory,
          content: annContent.trim(),
          is_pinned: annPinned,
          published_at: new Date().toISOString(),
        };
        setAnnouncements((prev) => [demoAnn, ...prev]);
        onNotify("Đã mô phỏng đăng thông báo thành công (Chế độ Demo).");
        setAnnTitle("");
        setAnnContent("");
      } else {
        onNotify(err instanceof Error ? err.message : "Không thể đăng thông báo.", true);
      }
    }
  }

  async function handleTogglePinAnnouncement(item: AnnouncementDTO) {
    try {
      const updated = await updateAnnouncement(item.id, {
        is_pinned: !item.is_pinned,
      });
      setAnnouncements((prev) =>
        prev.map((a) => (a.id === item.id ? updated : a))
      );
      onNotify(updated.is_pinned ? "Đã ghim thông báo." : "Đã bỏ ghim thông báo.");
    } catch (err) {
      if (isDemo) {
        setAnnouncements((prev) =>
          prev.map((a) =>
            a.id === item.id ? { ...a, is_pinned: !a.is_pinned } : a
          )
        );
        onNotify("Đã thay đổi trạng thái ghim (Chế độ Demo).");
      } else {
        onNotify(err instanceof Error ? err.message : "Không thể cập nhật thông báo.", true);
      }
    }
  }

  async function handleDeleteAnnouncement(id: number) {
    try {
      await deleteAnnouncement(id);
      setAnnouncements((prev) => prev.filter((a) => a.id !== id));
      onNotify("Đã xóa thông báo.");
    } catch (err) {
      if (isDemo) {
        setAnnouncements((prev) => prev.filter((a) => a.id !== id));
        onNotify("Đã xóa thông báo (Chế độ Demo).");
      } else {
        onNotify(err instanceof Error ? err.message : "Không thể xóa thông báo.", true);
      }
    }
  }

  async function handleCreateCourse(e: React.FormEvent) {
    e.preventDefault();
    if (!courseCode.trim() || !courseName.trim()) return;
    try {
      const created = await createCourse({
        program_code: "CNTT-K66",
        code: courseCode.trim().toUpperCase(),
        name: courseName.trim(),
        credits: courseCredits,
        recommended_semester: courseSemester,
        is_required: true,
        category: courseCategory,
      });
      setCourses((prev) => [...prev, created]);
      onNotify(`Đã thêm học phần ${created.code} vào CTĐT CNTT-K66.`);
      setCourseCode("");
      setCourseName("");
    } catch (err) {
      if (isDemo) {
        const demoCourse: CourseDTO = {
          id: Date.now(),
          code: courseCode.trim().toUpperCase(),
          name: courseName.trim(),
          credits: courseCredits,
          recommended_semester: courseSemester,
          is_required: true,
          category: courseCategory,
          prerequisite_codes: [],
        };
        setCourses((prev) => [...prev, demoCourse]);
        onNotify(`Đã thêm học phần ${demoCourse.code} (Chế độ Demo).`);
        setCourseCode("");
        setCourseName("");
      } else {
        onNotify(err instanceof Error ? err.message : "Không thể thêm học phần.", true);
      }
    }
  }

  async function handleSaveCourseEdit(courseId: number) {
    try {
      const updated = await updateCourse(courseId, {
        name: editCourseName.trim(),
        credits: editCourseCredits,
        recommended_semester: editCourseSem,
      });
      setCourses((prev) => prev.map((c) => (c.id === courseId ? updated : c)));
      setEditingCourseId(null);
      onNotify(`Đã cập nhật học phần ${updated.code}.`);
    } catch (err) {
      if (isDemo) {
        setCourses((prev) =>
          prev.map((c) =>
            c.id === courseId
              ? {
                  ...c,
                  name: editCourseName.trim(),
                  credits: editCourseCredits,
                  recommended_semester: editCourseSem,
                }
              : c
          )
        );
        setEditingCourseId(null);
        onNotify("Đã cập nhật học phần (Chế độ Demo).");
      } else {
        onNotify(err instanceof Error ? err.message : "Lỗi cập nhật học phần.", true);
      }
    }
  }

  async function handleDeleteCourse(course: CourseDTO) {
    try {
      await deleteCourse(course.id);
      setCourses((prev) => prev.filter((c) => c.id !== course.id));
      onNotify(`Đã xóa học phần ${course.code}.`);
    } catch (err) {
      if (isDemo) {
        setCourses((prev) => prev.filter((c) => c.id !== course.id));
        onNotify(`Đã xóa học phần ${course.code} (Chế độ Demo).`);
      } else {
        onNotify(err instanceof Error ? err.message : "Không thể xóa học phần.", true);
      }
    }
  }

  async function handleAddPrerequisite(e: React.FormEvent) {
    e.preventDefault();
    try {
      const res = await addPrerequisite(prereqTargetCode, prereqRequiredCode);
      setCourses((prev) =>
        prev.map((c) =>
          c.code === res.course_code
            ? {
                ...c,
                prerequisite_codes: c.prerequisite_codes.includes(res.prerequisite_code)
                  ? c.prerequisite_codes
                  : [...c.prerequisite_codes, res.prerequisite_code],
              }
            : c
        )
      );
      onNotify(`Đã gắn môn tiên quyết ${res.prerequisite_code} cho ${res.course_code}.`);
    } catch (err) {
      if (isDemo) {
        if (prereqTargetCode === prereqRequiredCode) {
          onNotify("Học phần không thể tự làm môn tiên quyết của chính nó.", true);
          return;
        }
        setCourses((prev) =>
          prev.map((c) =>
            c.code === prereqTargetCode
              ? {
                  ...c,
                  prerequisite_codes: c.prerequisite_codes.includes(prereqRequiredCode)
                    ? c.prerequisite_codes
                    : [...c.prerequisite_codes, prereqRequiredCode],
                }
              : c
          )
        );
        onNotify(`Đã gắn tiên quyết ${prereqRequiredCode} cho ${prereqTargetCode} (Demo).`);
      } else {
        onNotify(err instanceof Error ? err.message : "Không thể gắn tiên quyết.", true);
      }
    }
  }

  async function handleRemovePrerequisite(courseCodeVal: string, prereqCodeVal: string) {
    try {
      await removePrerequisite(courseCodeVal, prereqCodeVal);
      setCourses((prev) =>
        prev.map((c) =>
          c.code === courseCodeVal
            ? {
                ...c,
                prerequisite_codes: c.prerequisite_codes.filter((p) => p !== prereqCodeVal),
              }
            : c
        )
      );
      onNotify(`Đã gỡ môn tiên quyết ${prereqCodeVal} khỏi ${courseCodeVal}.`);
    } catch (err) {
      if (isDemo) {
        setCourses((prev) =>
          prev.map((c) =>
            c.code === courseCodeVal
              ? {
                  ...c,
                  prerequisite_codes: c.prerequisite_codes.filter((p) => p !== prereqCodeVal),
                }
              : c
          )
        );
        onNotify(`Đã gỡ môn tiên quyết ${prereqCodeVal} (Demo).`);
      } else {
        onNotify(err instanceof Error ? err.message : "Không thể gỡ môn tiên quyết.", true);
      }
    }
  }

  async function handleCreateGrade(e: React.FormEvent) {
    e.preventDefault();
    const proc = gradeProcess.trim() ? Number(gradeProcess) : null;
    const fin = gradeFinal.trim() ? Number(gradeFinal) : null;
    try {
      await createAdminGrade({
        student_code: selectedStudentCode,
        course_code: gradeCourseCode,
        semester: gradeSemester.trim(),
        process_score: proc,
        final_score: fin,
      });
      const refreshed = await fetchAdminStudentTranscript(selectedStudentCode);
      setTranscript(refreshed);
      onNotify(`Đã nhập điểm môn ${gradeCourseCode} cho SV ${selectedStudentCode}.`);
    } catch (err) {
      if (isDemo) {
        const courseObj = courses.find((c) => c.code === gradeCourseCode);
        const total =
          proc !== null && fin !== null ? Number((0.3 * proc + 0.7 * fin).toFixed(1)) : fin;
        const fakeItem: GradeItemDTO = {
          id: Date.now(),
          course_id: courseObj?.id || 99,
          course_code: gradeCourseCode,
          course_name: courseObj?.name || gradeCourseCode,
          credits: courseObj?.credits || 3,
          semester: gradeSemester.trim(),
          process_score: proc,
          final_score: fin,
          total_score_10: total,
          gpa_4: total === null ? null : total >= 8.5 ? 4.0 : total >= 7.0 ? 3.0 : total >= 4.0 ? 2.0 : 0.0,
          letter_grade: total === null ? null : total >= 8.5 ? "A" : total >= 7.0 ? "B" : total >= 4.0 ? "C" : "F",
          status: total === null ? "in_progress" : total >= 4.0 ? "passed" : "failed",
        };
        setTranscript((prev) => ({ ...prev, grades: [...prev.grades, fakeItem] }));
        onNotify(`Đã nhập điểm ${gradeCourseCode} (Chế độ Demo).`);
      } else {
        onNotify(err instanceof Error ? err.message : "Không thể nhập điểm.", true);
      }
    }
  }

  async function handleSaveGradeEdit(gradeId: number) {
    const proc = editProc.trim() ? Number(editProc) : null;
    const fin = editFin.trim() ? Number(editFin) : null;
    try {
      await updateAdminGrade(gradeId, {
        process_score: proc,
        final_score: fin,
      });
      const refreshed = await fetchAdminStudentTranscript(selectedStudentCode);
      setTranscript(refreshed);
      setEditingGradeId(null);
      onNotify("Đã cập nhật điểm và tính lại CPA thành công.");
    } catch (err) {
      if (isDemo) {
        setEditingGradeId(null);
        onNotify("Đã cập nhật điểm trên bảng xem (Chế độ Demo).");
      } else {
        onNotify(err instanceof Error ? err.message : "Không thể sửa điểm.", true);
      }
    }
  }

  async function handleCreateSchedule(e: React.FormEvent) {
    e.preventDefault();
    try {
      const created = await createAdminSchedule({
        program_code: "CNTT-K66",
        course_code: schCourseCode,
        semester: schSemester.trim(),
        schedule_type: schType,
        day_of_week: schDay.trim(),
        period_range: schPeriod.trim(),
        room: schRoom.trim(),
        lecturer: schLecturer.trim(),
        exam_date: schType === "exam" ? schExamDate || null : null,
      });
      setSchedules((prev) => [created, ...prev]);
      onNotify(`Đã thêm lịch ${schType === "exam" ? "thi" : "học"} môn ${created.course_code}.`);
    } catch (err) {
      if (isDemo) {
        if (schType === "exam" && !schExamDate) {
          onNotify("Lịch thi bắt buộc phải chọn ngày thi.", true);
          return;
        }
        const courseObj = courses.find((c) => c.code === schCourseCode);
        setSchedules((prev) => [
          {
            id: Date.now(),
            course_code: schCourseCode,
            course_name: courseObj?.name || schCourseCode,
            semester: schSemester.trim(),
            schedule_type: schType,
            day_of_week: schDay.trim(),
            period_range: schPeriod.trim(),
            room: schRoom.trim(),
            lecturer: schLecturer.trim(),
            exam_date: schType === "exam" ? schExamDate : null,
          },
          ...prev,
        ]);
        onNotify("Đã thêm lịch mới (Chế độ Demo).");
      } else {
        onNotify(err instanceof Error ? err.message : "Không thể thêm lịch.", true);
      }
    }
  }

  async function handleDeleteSchedule(scheduleId: number) {
    try {
      await deleteAdminSchedule(scheduleId);
      setSchedules((prev) => prev.filter((s) => s.id !== scheduleId));
      onNotify("Đã xóa lịch học / lịch thi.");
    } catch (err) {
      if (isDemo) {
        setSchedules((prev) => prev.filter((s) => s.id !== scheduleId));
        onNotify("Đã xóa lịch (Chế độ Demo).");
      } else {
        onNotify(err instanceof Error ? err.message : "Không thể xóa lịch.", true);
      }
    }
  }

  async function handleCreateTuition(e: React.FormEvent) {
    e.preventDefault();
    const dueVal = Number(tuiDue);
    const paidVal = Number(tuiPaid);
    try {
      const created = await createAdminTuition({
        student_code: tuiStudentCode,
        semester: tuiSemester.trim(),
        amount_due: dueVal,
        amount_paid: paidVal,
        due_date: tuiDate || null,
      });
      setTuitions((prev) => [created, ...prev]);
      onNotify(`Đã tạo khoản học phí kỳ ${created.semester} cho SV ${created.student_code}.`);
    } catch (err) {
      if (isDemo) {
        const st = students.find((s) => s.student_code === tuiStudentCode);
        const status = paidVal >= dueVal ? "paid" : paidVal === 0 ? "unpaid" : "partial";
        setTuitions((prev) => [
          {
            id: Date.now(),
            student_id: st?.id || 1,
            student_code: tuiStudentCode,
            student_name: st?.full_name || tuiStudentCode,
            semester: tuiSemester.trim(),
            amount_due: dueVal,
            amount_paid: paidVal,
            status,
            due_date: tuiDate || null,
          },
          ...prev,
        ]);
        onNotify("Đã tạo khoản học phí (Chế độ Demo).");
      } else {
        onNotify(err instanceof Error ? err.message : "Không thể tạo học phí.", true);
      }
    }
  }

  async function handleMarkTuitionPaid(item: AdminTuitionDTO) {
    try {
      const updated = await updateAdminTuition(item.id, {
        amount_paid: item.amount_due,
      });
      setTuitions((prev) => prev.map((t) => (t.id === item.id ? updated : t)));
      onNotify(`Đã xác nhận SV ${item.student_code} hoàn thành học phí kỳ ${item.semester}.`);
    } catch (err) {
      if (isDemo) {
        setTuitions((prev) =>
          prev.map((t) =>
            t.id === item.id ? { ...t, amount_paid: t.amount_due, status: "paid" } : t
          )
        );
        onNotify("Đã cập nhật trạng thái đã thanh toán (Chế độ Demo).");
      } else {
        onNotify(err instanceof Error ? err.message : "Không thể cập nhật học phí.", true);
      }
    }
  }

  return (
    <div className="space-y-6">
      {/* Sub-tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: "students", label: "Sinh viên & Thông báo", icon: Users },
          { id: "curriculum", label: "CTĐT & Tiên quyết", icon: BookOpen },
          { id: "grades", label: "Nhập & Sửa điểm", icon: FileSpreadsheet },
          { id: "operations", label: "TKB, Lịch thi & Học phí", icon: CalendarDays },
        ].map((item) => {
          const Icon = item.icon;
          const active = subTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setSubTab(item.id as Fr9SubTab)}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors duration-150 ${
                active
                  ? "bg-[#1E3A5F] text-white"
                  : "border border-[#CBD5E1] bg-white text-[#475569] hover:bg-[#E9EEF5]"
              }`}
            >
              <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* SUBTAB 1: STUDENTS & ANNOUNCEMENTS */}
      {subTab === "students" && (
        <div className="space-y-6">
          <section className="rounded-xl border border-[#CBD5E1] bg-white p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-base font-bold text-[#0F172A]">
                Danh sách sinh viên ({filteredStudents.length})
              </h2>
              <div className="relative w-full sm:w-64">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#475569]"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  value={studentQuery}
                  onChange={(e) => setStudentQuery(e.target.value)}
                  placeholder="Tìm MSSV, họ tên, lớp..."
                  className="w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] py-1.5 pl-9 pr-3 text-xs text-[#0F172A]"
                />
              </div>
            </div>

            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[640px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-[#CBD5E1] text-xs font-semibold uppercase text-[#475569]">
                    <th className="py-2 pr-4">MSSV</th>
                    <th className="py-2 pr-4">Họ và tên</th>
                    <th className="py-2 pr-4">Lớp</th>
                    <th className="py-2 pr-4">Khóa</th>
                    <th className="py-2 pr-4">Email</th>
                    <th className="py-2 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredStudents.map((s) => {
                    const editing = editingStudentId === s.id;
                    return (
                      <tr key={s.id}>
                        <td className="font-mono-code py-2.5 pr-4 text-xs font-semibold text-[#1E3A5F]">
                          {s.student_code}
                        </td>
                        <td className="py-2.5 pr-4 font-medium text-[#0F172A]">
                          {editing ? (
                            <input
                              type="text"
                              value={editStName}
                              onChange={(e) => setEditStName(e.target.value)}
                              className="w-full rounded border border-[#2563EB] px-2 py-1 text-xs"
                            />
                          ) : (
                            s.full_name
                          )}
                        </td>
                        <td className="py-2.5 pr-4 text-xs">
                          {editing ? (
                            <input
                              type="text"
                              value={editStClass}
                              onChange={(e) => setEditStClass(e.target.value)}
                              className="w-20 rounded border border-[#2563EB] px-2 py-1 text-xs"
                            />
                          ) : (
                            s.class_name
                          )}
                        </td>
                        <td className="py-2.5 pr-4 text-xs">
                          {editing ? (
                            <input
                              type="text"
                              value={editStCohort}
                              onChange={(e) => setEditStCohort(e.target.value)}
                              className="w-16 rounded border border-[#2563EB] px-2 py-1 text-xs"
                            />
                          ) : (
                            s.cohort
                          )}
                        </td>
                        <td className="py-2.5 pr-4 text-xs text-[#475569]">
                          {editing ? (
                            <input
                              type="email"
                              value={editStEmail}
                              onChange={(e) => setEditStEmail(e.target.value)}
                              className="w-full rounded border border-[#2563EB] px-2 py-1 text-xs"
                            />
                          ) : (
                            s.email || "-"
                          )}
                        </td>
                        <td className="py-2.5 text-right">
                          {editing ? (
                            <div className="inline-flex gap-1">
                              <button
                                type="button"
                                onClick={() => void handleSaveStudentEdit(s.id)}
                                className="rounded bg-[#1E3A5F] px-2 py-1 text-xs font-semibold text-white"
                              >
                                Lưu
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingStudentId(null)}
                                className="rounded border border-[#CBD5E1] px-2 py-1 text-xs"
                              >
                                Hủy
                              </button>
                            </div>
                          ) : (
                            <div className="inline-flex gap-1">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingStudentId(s.id);
                                  setEditStName(s.full_name);
                                  setEditStClass(s.class_name);
                                  setEditStCohort(s.cohort);
                                  setEditStEmail(s.email || "");
                                }}
                                aria-label={`Sửa sinh viên ${s.student_code}`}
                                className="rounded p-1.5 text-[#475569] hover:bg-[#E9EEF5] hover:text-[#1E3A5F]"
                              >
                                <Pencil className="h-4 w-4" aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleDeleteStudent(s)}
                                aria-label={`Xóa sinh viên ${s.student_code}`}
                                className="rounded p-1.5 text-[#475569] hover:bg-red-50 hover:text-[#DC2626]"
                              >
                                <Trash2 className="h-4 w-4" aria-hidden="true" />
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <form
              onSubmit={handleCreateStudent}
              className="space-y-3 rounded-xl border border-[#CBD5E1] bg-white p-5"
            >
              <div className="flex items-center gap-2">
                <UserPlus className="h-4 w-4 text-[#1E3A5F]" aria-hidden="true" />
                <h2 className="text-base font-bold text-[#0F172A]">
                  Tạo hồ sơ &amp; tài khoản sinh viên mới
                </h2>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="text"
                  required
                  value={newStCode}
                  onChange={(e) => setNewStCode(e.target.value)}
                  placeholder="MSSV (VD: 22010205)"
                  className="rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-sm text-[#0F172A]"
                />
                <input
                  type="text"
                  required
                  value={newStName}
                  onChange={(e) => setNewStName(e.target.value)}
                  placeholder="Họ và tên..."
                  className="rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-sm text-[#0F172A]"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="text"
                  required
                  value={newStClass}
                  onChange={(e) => setNewStClass(e.target.value)}
                  placeholder="Lớp (VD: 67IT1)"
                  className="rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-sm text-[#0F172A]"
                />
                <input
                  type="text"
                  required
                  value={newStCohort}
                  onChange={(e) => setNewStCohort(e.target.value)}
                  placeholder="Khóa (VD: K67)"
                  className="rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-sm text-[#0F172A]"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="email"
                  value={newStEmail}
                  onChange={(e) => setNewStEmail(e.target.value)}
                  placeholder="Email sinh viên (tùy chọn)"
                  className="rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-sm text-[#0F172A]"
                />
                <input
                  type="password"
                  required
                  minLength={6}
                  value={newStPassword}
                  onChange={(e) => setNewStPassword(e.target.value)}
                  placeholder="Mật khẩu khởi tạo"
                  className="rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-sm text-[#0F172A]"
                />
              </div>
              <button
                type="submit"
                className="rounded-lg bg-[#1E3A5F] px-4 py-2 text-sm font-semibold text-white hover:bg-[#162B47]"
              >
                Tạo sinh viên đồng bộ
              </button>
            </form>

            <form
              onSubmit={handlePublishAnnouncement}
              className="space-y-3 rounded-xl border border-[#CBD5E1] bg-white p-5"
            >
              <div className="flex items-center gap-2">
                <Megaphone className="h-4 w-4 text-[#1E3A5F]" aria-hidden="true" />
                <h2 className="text-base font-bold text-[#0F172A]">
                  Đăng thông báo Cổng Sinh viên
                </h2>
              </div>
              <input
                type="text"
                required
                value={annTitle}
                onChange={(e) => setAnnTitle(e.target.value)}
                placeholder="Tiêu đề thông báo..."
                className="w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-sm text-[#0F172A]"
              />
              <div className="flex items-center gap-3">
                <select
                  value={annCategory}
                  onChange={(e) => setAnnCategory(e.target.value)}
                  aria-label="Danh mục thông báo"
                  className="rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-xs text-[#0F172A]"
                >
                  <option value="Đào tạo">Đào tạo</option>
                  <option value="Công tác sinh viên">Công tác sinh viên</option>
                  <option value="Khảo thí">Khảo thí</option>
                  <option value="Tài chính">Tài chính</option>
                </select>
                <label className="flex items-center gap-2 text-xs font-medium text-[#0F172A]">
                  <input
                    type="checkbox"
                    checked={annPinned}
                    onChange={(e) => setAnnPinned(e.target.checked)}
                    className="h-4 w-4 accent-[#1E3A5F]"
                  />
                  Ghim lên đầu trang chủ
                </label>
              </div>
              <textarea
                required
                rows={3}
                value={annContent}
                onChange={(e) => setAnnContent(e.target.value)}
                placeholder="Nội dung chi tiết thông báo..."
                className="w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-sm text-[#0F172A]"
              />
              <button
                type="submit"
                className="rounded-lg bg-[#1E3A5F] px-4 py-2 text-sm font-semibold text-white hover:bg-[#162B47]"
              >
                Phát hành thông báo
              </button>
            </form>
          </div>

          <section className="rounded-xl border border-[#CBD5E1] bg-white p-5">
            <h2 className="text-base font-bold text-[#0F172A]">
              Quản lý Thông báo đã phát hành ({announcements.length})
            </h2>
            <div className="mt-3 space-y-2.5">
              {announcements.map((ann) => (
                <div
                  key={ann.id}
                  className="flex flex-col justify-between gap-3 rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] p-3 sm:flex-row sm:items-center"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded bg-[#E9EEF5] px-2 py-0.5 text-xs font-semibold text-[#1E3A5F]">
                        {ann.category}
                      </span>
                      {ann.is_pinned && (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#A16207]">
                          <Pin className="h-3 w-3" aria-hidden="true" />
                          Đang ghim
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-sm font-semibold text-[#0F172A]">
                      {ann.title}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => void handleTogglePinAnnouncement(ann)}
                      className="rounded border border-[#CBD5E1] bg-white px-2.5 py-1 text-xs font-semibold text-[#1E3A5F] hover:bg-[#E9EEF5]"
                    >
                      {ann.is_pinned ? "Bỏ ghim" : "Ghim"}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeleteAnnouncement(ann.id)}
                      aria-label={`Xóa thông báo ${ann.title}`}
                      className="rounded p-1.5 text-[#475569] hover:bg-red-50 hover:text-[#DC2626]"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* SUBTAB 2: CURRICULUM & PREREQUISITES */}
      {subTab === "curriculum" && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <form
              onSubmit={handleCreateCourse}
              className="space-y-3 rounded-xl border border-[#CBD5E1] bg-white p-5"
            >
              <div className="flex items-center gap-2">
                <BookPlus className="h-4 w-4 text-[#1E3A5F]" aria-hidden="true" />
                <h2 className="text-base font-bold text-[#0F172A]">
                  Bổ sung học phần (CTĐT CNTT-K66)
                </h2>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="text"
                  required
                  value={courseCode}
                  onChange={(e) => setCourseCode(e.target.value)}
                  placeholder="Mã HP (VD: IT4050)"
                  className="rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-sm text-[#0F172A]"
                />
                <input
                  type="text"
                  required
                  value={courseCategory}
                  onChange={(e) => setCourseCategory(e.target.value)}
                  placeholder="Khối kiến thức"
                  className="rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-sm text-[#0F172A]"
                />
              </div>
              <input
                type="text"
                required
                value={courseName}
                onChange={(e) => setCourseName(e.target.value)}
                placeholder="Tên học phần tiếng Việt..."
                className="w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-sm text-[#0F172A]"
              />
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-[#475569]">Số tín chỉ</label>
                  <input
                    type="number"
                    min={1}
                    max={12}
                    value={courseCredits}
                    onChange={(e) => setCourseCredits(Number(e.target.value))}
                    className="mt-1 w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-1.5 text-sm text-[#0F172A]"
                  />
                </div>
                <div>
                  <label className="text-xs text-[#475569]">Học kỳ gợi ý</label>
                  <input
                    type="number"
                    min={1}
                    max={12}
                    value={courseSemester}
                    onChange={(e) => setCourseSemester(Number(e.target.value))}
                    className="mt-1 w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-1.5 text-sm text-[#0F172A]"
                  />
                </div>
              </div>
              <button
                type="submit"
                className="rounded-lg bg-[#1E3A5F] px-4 py-2 text-sm font-semibold text-white hover:bg-[#162B47]"
              >
                Thêm học phần
              </button>
            </form>

            <form
              onSubmit={handleAddPrerequisite}
              className="space-y-3 rounded-xl border border-[#CBD5E1] bg-white p-5"
            >
              <div className="flex items-center gap-2">
                <GitBranch className="h-4 w-4 text-[#1E3A5F]" aria-hidden="true" />
                <h2 className="text-base font-bold text-[#0F172A]">
                  Gắn quan hệ môn tiên quyết (Kiểm tra chống vòng lặp)
                </h2>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#475569]">
                  Học phần đăng ký
                </label>
                <select
                  value={prereqTargetCode}
                  onChange={(e) => setPrereqTargetCode(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-sm text-[#0F172A]"
                >
                  {courses.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.code} - {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#475569]">
                  Bắt buộc phải qua môn tiên quyết
                </label>
                <select
                  value={prereqRequiredCode}
                  onChange={(e) => setPrereqRequiredCode(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-sm text-[#0F172A]"
                >
                  {courses.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.code} - {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#1E3A5F] px-4 py-2 text-sm font-semibold text-white hover:bg-[#162B47]"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                Gắn môn tiên quyết
              </button>
            </form>
          </div>

          <section className="rounded-xl border border-[#CBD5E1] bg-white p-5">
            <h2 className="text-base font-bold text-[#0F172A]">
              Danh sách học phần &amp; Tiên quyết ({courses.length})
            </h2>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[700px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-[#CBD5E1] text-xs font-semibold uppercase text-[#475569]">
                    <th className="py-2 pr-3">Mã HP</th>
                    <th className="py-2 pr-3">Tên học phần</th>
                    <th className="py-2 pr-3 text-center">TC</th>
                    <th className="py-2 pr-3 text-center">HK</th>
                    <th className="py-2 pr-3">Tiên quyết</th>
                    <th className="py-2 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {courses.map((c) => {
                    const editing = editingCourseId === c.id;
                    return (
                      <tr key={c.id}>
                        <td className="font-mono-code py-2.5 pr-3 text-xs font-semibold text-[#1E3A5F]">
                          {c.code}
                        </td>
                        <td className="py-2.5 pr-3">
                          {editing ? (
                            <input
                              type="text"
                              value={editCourseName}
                              onChange={(e) => setEditCourseName(e.target.value)}
                              className="w-full rounded border border-[#2563EB] px-2 py-1 text-xs"
                            />
                          ) : (
                            <span className="font-medium text-[#0F172A]">{c.name}</span>
                          )}
                        </td>
                        <td className="tabular-nums py-2.5 pr-3 text-center">
                          {editing ? (
                            <input
                              type="number"
                              min={1}
                              max={12}
                              value={editCourseCredits}
                              onChange={(e) => setEditCourseCredits(Number(e.target.value))}
                              className="w-14 rounded border border-[#2563EB] px-1.5 py-1 text-center text-xs"
                            />
                          ) : (
                            c.credits
                          )}
                        </td>
                        <td className="tabular-nums py-2.5 pr-3 text-center text-xs">
                          {editing ? (
                            <input
                              type="number"
                              min={1}
                              max={12}
                              value={editCourseSem}
                              onChange={(e) => setEditCourseSem(Number(e.target.value))}
                              className="w-14 rounded border border-[#2563EB] px-1.5 py-1 text-center text-xs"
                            />
                          ) : (
                            `HK${c.recommended_semester}`
                          )}
                        </td>
                        <td className="py-2.5 pr-3">
                          <div className="flex flex-wrap gap-1">
                            {c.prerequisite_codes.length === 0 ? (
                              <span className="text-xs text-[#475569]">Không</span>
                            ) : (
                              c.prerequisite_codes.map((p) => (
                                <span
                                  key={p}
                                  className="font-mono-code inline-flex items-center gap-1 rounded bg-[#E9EEF5] px-2 py-0.5 text-xs font-semibold text-[#1E3A5F]"
                                >
                                  {p}
                                  <button
                                    type="button"
                                    onClick={() => void handleRemovePrerequisite(c.code, p)}
                                    aria-label={`Gỡ ${p} khỏi ${c.code}`}
                                    className="text-[#475569] hover:text-[#DC2626]"
                                  >
                                    <X className="h-3 w-3" aria-hidden="true" />
                                  </button>
                                </span>
                              ))
                            )}
                          </div>
                        </td>
                        <td className="py-2.5 text-right">
                          <div className="inline-flex items-center gap-1">
                            {editing ? (
                              <>
                                <button
                                  type="button"
                                  onClick={() => void handleSaveCourseEdit(c.id)}
                                  className="rounded bg-[#1E3A5F] px-2 py-1 text-xs font-semibold text-white"
                                >
                                  Lưu
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingCourseId(null)}
                                  className="rounded border border-[#CBD5E1] px-2 py-1 text-xs"
                                >
                                  Hủy
                                </button>
                              </>
                            ) : (
                              <>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingCourseId(c.id);
                                    setEditCourseName(c.name);
                                    setEditCourseCredits(c.credits);
                                    setEditCourseSem(c.recommended_semester);
                                  }}
                                  aria-label={`Sửa học phần ${c.code}`}
                                  className="rounded p-1.5 text-[#475569] hover:bg-[#E9EEF5] hover:text-[#1E3A5F]"
                                >
                                  <Pencil className="h-4 w-4" aria-hidden="true" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void handleDeleteCourse(c)}
                                  aria-label={`Xóa học phần ${c.code}`}
                                  className="rounded p-1.5 text-[#475569] hover:bg-red-50 hover:text-[#DC2626]"
                                >
                                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* SUBTAB 3: GRADES */}
      {subTab === "grades" && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <form
            onSubmit={handleCreateGrade}
            className="space-y-3 rounded-xl border border-[#CBD5E1] bg-white p-5 lg:col-span-4"
          >
            <h2 className="text-base font-bold text-[#0F172A]">
              Nhập điểm học phần (30% QT + 70% CK)
            </h2>
            <div>
              <label className="block text-xs font-semibold text-[#475569]">
                Chọn sinh viên
              </label>
              <select
                value={selectedStudentCode}
                onChange={(e) => setSelectedStudentCode(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-sm text-[#0F172A]"
              >
                {students.map((s) => (
                  <option key={s.student_code} value={s.student_code}>
                    {s.student_code} - {s.full_name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#475569]">
                Học phần
              </label>
              <select
                value={gradeCourseCode}
                onChange={(e) => setGradeCourseCode(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-sm text-[#0F172A]"
              >
                {courses.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.code} - {c.name}
                  </option>
                ))}
              </select>
            </div>
            <input
              type="text"
              required
              value={gradeSemester}
              onChange={(e) => setGradeSemester(e.target.value)}
              placeholder="Học kỳ (VD: 2025-1)"
              className="w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-sm text-[#0F172A]"
            />
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-[#475569]">Điểm quá trình</label>
                <input
                  type="number"
                  step="0.1"
                  min={0}
                  max={10}
                  value={gradeProcess}
                  onChange={(e) => setGradeProcess(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-1.5 text-sm"
                />
              </div>
              <div>
                <label className="text-xs text-[#475569]">Điểm cuối kỳ</label>
                <input
                  type="number"
                  step="0.1"
                  min={0}
                  max={10}
                  value={gradeFinal}
                  onChange={(e) => setGradeFinal(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-1.5 text-sm"
                />
              </div>
            </div>
            <button
              type="submit"
              className="w-full rounded-lg bg-[#1E3A5F] px-4 py-2 text-sm font-semibold text-white hover:bg-[#162B47]"
            >
              Lưu điểm học phần
            </button>
          </form>

          <section className="rounded-xl border border-[#CBD5E1] bg-white p-5 lg:col-span-8">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-bold text-[#0F172A]">
                Bảng điểm SV {transcript.student_code} — {transcript.full_name}
              </h2>
              <span className="tabular-nums rounded-full bg-[#E9EEF5] px-3 py-1 text-xs font-bold text-[#1E3A5F]">
                CPA: {transcript.cpa.toFixed(2)} · Đạt {transcript.earned_credits} TC
              </span>
            </div>

            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[620px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-[#CBD5E1] text-xs font-semibold uppercase text-[#475569]">
                    <th className="py-2 pr-3">Mã HP</th>
                    <th className="py-2 pr-3">Học kỳ</th>
                    <th className="py-2 pr-3 text-right">QT</th>
                    <th className="py-2 pr-3 text-right">CK</th>
                    <th className="py-2 pr-3 text-right">Hệ 10</th>
                    <th className="py-2 pr-3 text-center">Chữ</th>
                    <th className="py-2 pr-3">Trạng thái</th>
                    <th className="py-2 text-right">Sửa</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {transcript.grades.map((g, idx) => {
                    const rowId = g.id ?? idx;
                    const editing = editingGradeId === rowId;
                    return (
                      <tr key={`${g.course_code}-${g.semester}-${rowId}`}>
                        <td className="font-mono-code py-2.5 pr-3 text-xs font-semibold text-[#1E3A5F]">
                          {g.course_code}
                        </td>
                        <td className="tabular-nums py-2.5 pr-3 text-xs">{g.semester}</td>
                        <td className="tabular-nums py-2.5 pr-3 text-right">
                          {editing ? (
                            <input
                              type="number"
                              step="0.1"
                              min={0}
                              max={10}
                              value={editProc}
                              onChange={(e) => setEditProc(e.target.value)}
                              className="w-16 rounded border border-[#2563EB] px-1.5 py-0.5 text-right text-xs"
                            />
                          ) : (
                            g.process_score ?? "-"
                          )}
                        </td>
                        <td className="tabular-nums py-2.5 pr-3 text-right">
                          {editing ? (
                            <input
                              type="number"
                              step="0.1"
                              min={0}
                              max={10}
                              value={editFin}
                              onChange={(e) => setEditFin(e.target.value)}
                              className="w-16 rounded border border-[#2563EB] px-1.5 py-0.5 text-right text-xs"
                            />
                          ) : (
                            g.final_score ?? "-"
                          )}
                        </td>
                        <td className="tabular-nums py-2.5 pr-3 text-right font-semibold">
                          {g.total_score_10 ?? "-"}
                        </td>
                        <td className="py-2.5 pr-3 text-center font-bold">
                          {g.letter_grade ?? "-"}
                        </td>
                        <td className="py-2.5 pr-3 text-xs">{g.status}</td>
                        <td className="py-2.5 text-right">
                          {editing ? (
                            <div className="inline-flex gap-1">
                              <button
                                type="button"
                                onClick={() => void handleSaveGradeEdit(rowId)}
                                className="rounded bg-[#1E3A5F] px-2 py-0.5 text-xs font-semibold text-white"
                              >
                                Lưu
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingGradeId(null)}
                                className="rounded border border-[#CBD5E1] px-2 py-0.5 text-xs"
                              >
                                Hủy
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                setEditingGradeId(rowId);
                                setEditProc(g.process_score?.toString() || "");
                                setEditFin(g.final_score?.toString() || "");
                              }}
                              aria-label={`Sửa điểm ${g.course_code}`}
                              className="rounded p-1 text-[#475569] hover:bg-[#E9EEF5] hover:text-[#1E3A5F]"
                            >
                              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* SUBTAB 4: SCHEDULES & TUITIONS */}
      {subTab === "operations" && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <form
              onSubmit={handleCreateSchedule}
              className="space-y-3 rounded-xl border border-[#CBD5E1] bg-white p-5 lg:col-span-5"
            >
              <div className="flex items-center gap-2">
                <CalendarDays className="h-4 w-4 text-[#1E3A5F]" aria-hidden="true" />
                <h2 className="text-base font-bold text-[#0F172A]">
                  Tạo Thời khóa biểu / Lịch thi
                </h2>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <select
                  value={schCourseCode}
                  onChange={(e) => setSchCourseCode(e.target.value)}
                  className="rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-xs text-[#0F172A]"
                >
                  {courses.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.code} - {c.name}
                    </option>
                  ))}
                </select>
                <select
                  value={schType}
                  onChange={(e) => setSchType(e.target.value as "class" | "exam")}
                  className="rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-xs text-[#0F172A]"
                >
                  <option value="class">Lịch học</option>
                  <option value="exam">Lịch thi</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="text"
                  required
                  value={schSemester}
                  onChange={(e) => setSchSemester(e.target.value)}
                  placeholder="Học kỳ (2025-2)"
                  className="rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-sm"
                />
                <input
                  type="text"
                  required
                  value={schDay}
                  onChange={(e) => setSchDay(e.target.value)}
                  placeholder="Thứ (VD: Thứ 3)"
                  className="rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-sm"
                />
              </div>
              <input
                type="text"
                required
                value={schPeriod}
                onChange={(e) => setSchPeriod(e.target.value)}
                placeholder="Tiết / Ca thi"
                className="w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-sm"
              />
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="text"
                  required
                  value={schRoom}
                  onChange={(e) => setSchRoom(e.target.value)}
                  placeholder="Phòng (VD: H1-205)"
                  className="rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-sm"
                />
                <input
                  type="text"
                  required
                  value={schLecturer}
                  onChange={(e) => setSchLecturer(e.target.value)}
                  placeholder="Giảng viên"
                  className="rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-sm"
                />
              </div>
              {schType === "exam" && (
                <div>
                  <label className="text-xs font-semibold text-[#475569]">
                    Ngày thi (bắt buộc cho Lịch thi)
                  </label>
                  <input
                    type="date"
                    required
                    value={schExamDate}
                    onChange={(e) => setSchExamDate(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-sm"
                  />
                </div>
              )}
              <button
                type="submit"
                className="rounded-lg bg-[#1E3A5F] px-4 py-2 text-sm font-semibold text-white hover:bg-[#162B47]"
              >
                Thêm lịch
              </button>
            </form>

            <section className="rounded-xl border border-[#CBD5E1] bg-white p-5 lg:col-span-7">
              <h2 className="text-base font-bold text-[#0F172A]">
                Danh sách TKB &amp; Lịch thi ({schedules.length})
              </h2>
              <div className="mt-3 space-y-2.5">
                {schedules.map((s) => (
                  <div
                    key={s.id}
                    className="flex items-center justify-between gap-3 rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] p-3"
                  >
                    <div>
                      <p className="text-sm font-semibold text-[#0F172A]">
                        <span className="font-mono-code mr-1.5 text-xs text-[#1E3A5F]">
                          {s.course_code}
                        </span>
                        {s.course_name}
                      </p>
                      <p className="text-xs text-[#475569]">
                        {s.schedule_type === "exam" ? "Lịch thi" : "Lịch học"} ·{" "}
                        {s.day_of_week} · {s.period_range} · Phòng {s.room}
                        {s.exam_date ? ` · ${s.exam_date}` : ""}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleDeleteSchedule(s.id)}
                      aria-label={`Xóa lịch ${s.course_code}`}
                      className="rounded p-1.5 text-[#475569] hover:bg-red-50 hover:text-[#DC2626]"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                ))}
              </div>
            </section>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <form
              onSubmit={handleCreateTuition}
              className="space-y-3 rounded-xl border border-[#CBD5E1] bg-white p-5 lg:col-span-5"
            >
              <div className="flex items-center gap-2">
                <CreditCard className="h-4 w-4 text-[#1E3A5F]" aria-hidden="true" />
                <h2 className="text-base font-bold text-[#0F172A]">
                  Tạo khoản công nợ học phí
                </h2>
              </div>
              <select
                value={tuiStudentCode}
                onChange={(e) => setTuiStudentCode(e.target.value)}
                className="w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-sm"
              >
                {students.map((s) => (
                  <option key={s.student_code} value={s.student_code}>
                    {s.student_code} - {s.full_name}
                  </option>
                ))}
              </select>
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="text"
                  required
                  value={tuiSemester}
                  onChange={(e) => setTuiSemester(e.target.value)}
                  placeholder="Học kỳ"
                  className="rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-sm"
                />
                <input
                  type="date"
                  value={tuiDate}
                  onChange={(e) => setTuiDate(e.target.value)}
                  className="rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-[#475569]">Phải nộp (VNĐ)</label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={tuiDue}
                    onChange={(e) => setTuiDue(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-1.5 text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs text-[#475569]">Đã nộp (VNĐ)</label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={tuiPaid}
                    onChange={(e) => setTuiPaid(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-1.5 text-sm"
                  />
                </div>
              </div>
              <button
                type="submit"
                className="rounded-lg bg-[#1E3A5F] px-4 py-2 text-sm font-semibold text-white hover:bg-[#162B47]"
              >
                Lưu công nợ học phí
              </button>
            </form>

            <section className="rounded-xl border border-[#CBD5E1] bg-white p-5 lg:col-span-7">
              <h2 className="text-base font-bold text-[#0F172A]">
                Theo dõi Học phí sinh viên ({tuitions.length})
              </h2>
              <div className="mt-3 overflow-x-auto">
                <table className="w-full min-w-[520px] border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-[#CBD5E1] text-xs font-semibold uppercase text-[#475569]">
                      <th className="py-2 pr-3">MSSV</th>
                      <th className="py-2 pr-3">Kỳ</th>
                      <th className="py-2 pr-3 text-right">Phải nộp</th>
                      <th className="py-2 pr-3 text-right">Đã nộp</th>
                      <th className="py-2 pr-3">Trạng thái</th>
                      <th className="py-2 text-right">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {tuitions.map((t) => (
                      <tr key={t.id}>
                        <td className="font-mono-code py-2.5 pr-3 text-xs font-semibold text-[#1E3A5F]">
                          {t.student_code}
                        </td>
                        <td className="py-2.5 pr-3 text-xs">{t.semester}</td>
                        <td className="tabular-nums py-2.5 pr-3 text-right text-xs">
                          {t.amount_due.toLocaleString("vi-VN")}đ
                        </td>
                        <td className="tabular-nums py-2.5 pr-3 text-right text-xs">
                          {t.amount_paid.toLocaleString("vi-VN")}đ
                        </td>
                        <td className="py-2.5 pr-3">
                          <span
                            className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                              t.status === "paid"
                                ? "bg-emerald-50 text-[#15803D]"
                                : t.status === "partial"
                                  ? "bg-amber-50 text-[#A16207]"
                                  : "bg-red-50 text-[#DC2626]"
                            }`}
                          >
                            {t.status === "paid"
                              ? "Đã đóng đủ"
                              : t.status === "partial"
                                ? "Đóng 1 phần"
                                : "Chưa đóng"}
                          </span>
                        </td>
                        <td className="py-2.5 text-right">
                          {t.status !== "paid" && (
                            <button
                              type="button"
                              onClick={() => void handleMarkTuitionPaid(t)}
                              className="rounded border border-[#CBD5E1] bg-white px-2.5 py-1 text-xs font-semibold text-[#1E3A5F] hover:bg-[#E9EEF5]"
                            >
                              Xác nhận nộp đủ
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        </div>
      )}
    </div>
  );
}
