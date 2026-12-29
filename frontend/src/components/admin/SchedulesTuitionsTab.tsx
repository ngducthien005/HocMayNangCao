"use client";

import React, { useEffect, useMemo, useState } from "react";
import { CalendarDays, CreditCard, List, Pencil, Trash2 } from "lucide-react";
import {
  createAdminSchedule,
  createAdminTuition,
  deleteAdminSchedule,
  fetchAdminSchedules,
  fetchAdminTuitions,
  updateAdminSchedule,
  updateAdminTuition,
  type AdminStudentDTO,
  type AdminTuitionDTO,
  type CourseDTO,
  type ProgramSummaryDTO,
  type ScheduleItemDTO,
} from "@/lib/api";
import { DEMO_SCHEDULES, DEMO_TUITIONS } from "@/lib/demoData";
import {
  DAY_OPTIONS,
  LECTURER_OPTIONS,
  PERIOD_PRESET_GROUPS,
  PERIOD_TIMES,
  ROOM_OPTION_GROUPS,
  SEMESTER_OPTIONS,
  buildPeriodRange,
  buildScheduleUpdatePayload,
  computeTuitionStatus,
  dateToDayLabel,
  formatDisplayDate,
  validateTuitionEdit,
} from "@/lib/scheduleUtils";
import WeeklyScheduleGrid from "@/components/WeeklyScheduleGrid";

const CUSTOM_OPTION = "__custom__";
const CUSTOM_PERIOD_OPTION = "__custom_periods__";

export default function SchedulesTuitionsTab({
  students,
  programs,
  selectedProgramCode,
  setSelectedProgramCode,
  courses,
  isDemo,
  onNotify,
}: {
  students: AdminStudentDTO[];
  programs: ProgramSummaryDTO[];
  selectedProgramCode: string;
  setSelectedProgramCode: React.Dispatch<React.SetStateAction<string>>;
  courses: CourseDTO[];
  isDemo: boolean;
  onNotify: (msg: string, isError?: boolean) => void;
}) {
  const [schedules, setSchedules] = useState<ScheduleItemDTO[]>(DEMO_SCHEDULES);
  const [schViewMode, setSchViewMode] = useState<"list" | "grid">("list");

  const [schCourseCode, setSchCourseCode] = useState(courses[0]?.code || "");
  const [schType, setSchType] = useState<"class" | "exam">("class");

  // Kỳ học
  const [schSemesterChoice, setSchSemesterChoice] = useState("2025-2");
  const [schSemesterCustom, setSchSemesterCustom] = useState("");

  // Thứ trong tuần
  const [schDay, setSchDay] = useState<string>("Thứ 2");

  // Khung giờ tiết học (15 tiết chuẩn)
  const [schPeriodChoice, setSchPeriodChoice] = useState<string>(
    buildPeriodRange(1, 3)
  );
  const [customStartPeriod, setCustomStartPeriod] = useState<number>(1);
  const [customEndPeriod, setCustomEndPeriod] = useState<number>(3);

  // Phòng học
  const [schRoomChoice, setSchRoomChoice] = useState<string>("110.H1");
  const [schRoomCustom, setSchRoomCustom] = useState("");

  // Giảng viên
  const [schLecturerChoice, setSchLecturerChoice] = useState<string>(
    LECTURER_OPTIONS[0]
  );
  const [schLecturerCustom, setSchLecturerCustom] = useState("");

  const [schExamDate, setSchExamDate] = useState("");

  const [tuitions, setTuitions] = useState<AdminTuitionDTO[]>(() =>
    DEMO_TUITIONS.map((t) => ({
      ...t,
      student_id: 1,
      student_code: "21010001",
      student_name: "Nguyễn Minh Tuấn",
    }))
  );
  const [tuiStudentCode, setTuiStudentCode] = useState(
    students[0]?.student_code || "21010001"
  );
  const [tuiSemester, setTuiSemester] = useState("2025-2");
  const [tuiDue, setTuiDue] = useState("9120000");
  const [tuiPaid, setTuiPaid] = useState("0");
  const [tuiDate, setTuiDate] = useState("2026-01-25");

  // Sửa TKB / lịch thi
  const [editingScheduleId, setEditingScheduleId] = useState<number | null>(null);
  const [editSch, setEditSch] = useState({
    semester: "",
    scheduleType: "class" as "class" | "exam",
    dayOfWeek: "Thứ 2",
    periodRange: "",
    room: "",
    lecturer: "",
    examDate: "",
  });
  const [savingSchedule, setSavingSchedule] = useState(false);

  // Sửa học phí (đóng từng phần / đổi hạn nộp)
  const [editingTuitionId, setEditingTuitionId] = useState<number | null>(null);
  const [editTui, setEditTui] = useState({
    amountDue: "",
    amountPaid: "",
    dueDate: "",
  });
  const [savingTuition, setSavingTuition] = useState(false);

  useEffect(() => {
    let active = true;
    fetchAdminSchedules(selectedProgramCode || undefined)
      .then((res) => {
        if (active) setSchedules(res);
      })
      .catch(() => {
        if (active) setSchedules(DEMO_SCHEDULES);
      });
    return () => {
      active = false;
    };
  }, [selectedProgramCode]);

  useEffect(() => {
    fetchAdminTuitions()
      .then((res) => setTuitions(res))
      .catch(() => {
        // retain demo tuitions
      });
  }, []);

  useEffect(() => {
    if (students.length === 0) return;
    if (!students.some((s) => s.student_code === tuiStudentCode)) {
      setTuiStudentCode(students[0].student_code);
    }
  }, [students, tuiStudentCode]);

  useEffect(() => {
    if (courses.length === 0) {
      setSchCourseCode("");
      return;
    }
    setSchCourseCode((prev) =>
      courses.some((c) => c.code === prev) ? prev : courses[0].code
    );
  }, [courses]);

  const semesterOptions = useMemo(() => {
    const set = new Set<string>(SEMESTER_OPTIONS);
    for (const s of schedules) {
      if (s.semester) set.add(s.semester);
    }
    return Array.from(set);
  }, [schedules]);

  const extraRooms = useMemo(() => {
    const presetSet = new Set<string>();
    for (const g of ROOM_OPTION_GROUPS) {
      for (const r of g.options) presetSet.add(r);
    }
    const extras = new Set<string>();
    for (const s of schedules) {
      if (s.room && !presetSet.has(s.room)) extras.add(s.room);
    }
    return Array.from(extras).sort((a, b) => a.localeCompare(b));
  }, [schedules]);

  const lecturerOptions = useMemo(() => {
    const set = new Set<string>(LECTURER_OPTIONS);
    for (const s of schedules) {
      if (s.lecturer) set.add(s.lecturer);
    }
    return Array.from(set);
  }, [schedules]);

  const computedCustomPeriod = buildPeriodRange(
    customStartPeriod,
    Math.max(customStartPeriod, customEndPeriod)
  );

  async function handleCreateSchedule(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedProgramCode || !schCourseCode) return;

    const finalSemester =
      schSemesterChoice === CUSTOM_OPTION
        ? schSemesterCustom.trim()
        : schSemesterChoice.trim();
    const finalPeriod =
      schPeriodChoice === CUSTOM_PERIOD_OPTION
        ? computedCustomPeriod
        : schPeriodChoice.trim();
    const finalRoom =
      schRoomChoice === CUSTOM_OPTION
        ? schRoomCustom.trim()
        : schRoomChoice.trim();
    const finalLecturer =
      schLecturerChoice === CUSTOM_OPTION
        ? schLecturerCustom.trim()
        : schLecturerChoice.trim();

    if (!finalSemester) {
      onNotify("Vui lòng chọn hoặc nhập tên kỳ học.", true);
      return;
    }
    if (!finalRoom) {
      onNotify("Vui lòng chọn hoặc nhập phòng học.", true);
      return;
    }
    if (!finalLecturer) {
      onNotify("Vui lòng chọn hoặc nhập tên giảng viên.", true);
      return;
    }
    if (schType === "exam" && !schExamDate) {
      onNotify("Lịch thi bắt buộc phải chọn ngày thi.", true);
      return;
    }

    try {
      const created = await createAdminSchedule({
        program_code: selectedProgramCode,
        course_code: schCourseCode,
        semester: finalSemester,
        schedule_type: schType,
        day_of_week: schDay,
        period_range: finalPeriod,
        room: finalRoom,
        lecturer: finalLecturer,
        exam_date: schExamDate || null,
      });
      setSchedules((prev) => [created, ...prev]);
      onNotify(
        `Đã thêm lịch ${schType === "exam" ? "thi" : "học"} môn ${created.course_code} (${finalPeriod}).`
      );
    } catch (err) {
      if (isDemo) {
        const courseObj = courses.find((c) => c.code === schCourseCode);
        setSchedules((prev) => [
          {
            id: Date.now(),
            course_code: schCourseCode,
            course_name: courseObj?.name || schCourseCode,
            semester: finalSemester,
            schedule_type: schType,
            day_of_week: schDay,
            period_range: finalPeriod,
            room: finalRoom,
            lecturer: finalLecturer,
            exam_date: schExamDate || null,
          },
          ...prev,
        ]);
        onNotify("Đã thêm lịch mới (Chế độ Demo).");
      } else {
        onNotify(
          err instanceof Error ? err.message : "Không thể thêm lịch.",
          true
        );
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
        onNotify(
          err instanceof Error ? err.message : "Không thể xóa lịch.",
          true
        );
      }
    }
  }

  function startEditSchedule(s: ScheduleItemDTO) {
    setEditingScheduleId(s.id);
    setEditSch({
      semester: s.semester,
      scheduleType: s.schedule_type === "exam" ? "exam" : "class",
      dayOfWeek: s.day_of_week,
      periodRange: s.period_range,
      room: s.room,
      lecturer: s.lecturer,
      examDate: s.exam_date || "",
    });
  }

  async function handleSaveSchedule(e: React.FormEvent) {
    e.preventDefault();
    if (editingScheduleId === null) return;
    const built = buildScheduleUpdatePayload(editSch);
    if (!built.ok) {
      onNotify(built.error, true);
      return;
    }
    const id = editingScheduleId;
    setSavingSchedule(true);
    try {
      const updated = await updateAdminSchedule(id, built.payload);
      setSchedules((prev) => prev.map((s) => (s.id === id ? updated : s)));
      setEditingScheduleId(null);
      onNotify(`Đã cập nhật lịch ${updated.course_code}.`);
    } catch (err) {
      if (isDemo) {
        setSchedules((prev) =>
          prev.map((s) => (s.id === id ? { ...s, ...built.payload } : s))
        );
        setEditingScheduleId(null);
        onNotify("Đã cập nhật lịch (Chế độ Demo).");
      } else {
        // Hiển thị nguyên thông điệp từ Backend (vd: 409 trùng lịch, sai định dạng tiết)
        onNotify(
          err instanceof Error ? err.message : "Không thể cập nhật lịch.",
          true
        );
      }
    } finally {
      setSavingSchedule(false);
    }
  }

  function startEditTuition(t: AdminTuitionDTO) {
    setEditingTuitionId(t.id);
    setEditTui({
      amountDue: String(t.amount_due),
      amountPaid: String(t.amount_paid),
      dueDate: t.due_date || "",
    });
  }

  async function handleSaveTuition(e: React.FormEvent) {
    e.preventDefault();
    if (editingTuitionId === null) return;
    const checked = validateTuitionEdit(editTui);
    if (!checked.ok) {
      onNotify(checked.error, true);
      return;
    }
    const id = editingTuitionId;
    setSavingTuition(true);
    try {
      const updated = await updateAdminTuition(id, checked.payload);
      setTuitions((prev) => prev.map((t) => (t.id === id ? updated : t)));
      setEditingTuitionId(null);
      onNotify("Đã cập nhật khoản học phí.");
    } catch (err) {
      if (isDemo) {
        setTuitions((prev) =>
          prev.map((t) =>
            t.id === id
              ? {
                  ...t,
                  ...checked.payload,
                  status: computeTuitionStatus(
                    checked.payload.amount_due,
                    checked.payload.amount_paid
                  ),
                }
              : t
          )
        );
        setEditingTuitionId(null);
        onNotify("Đã cập nhật học phí (Chế độ Demo).");
      } else {
        onNotify(
          err instanceof Error ? err.message : "Không thể cập nhật học phí.",
          true
        );
      }
    } finally {
      setSavingTuition(false);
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
      onNotify(
        `Đã tạo khoản học phí kỳ ${created.semester} cho SV ${created.student_code}.`
      );
    } catch (err) {
      if (isDemo) {
        const st = students.find((s) => s.student_code === tuiStudentCode);
        const status =
          paidVal >= dueVal ? "paid" : paidVal === 0 ? "unpaid" : "partial";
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
        onNotify(
          err instanceof Error ? err.message : "Không thể tạo học phí.",
          true
        );
      }
    }
  }

  async function handleMarkTuitionPaid(item: AdminTuitionDTO) {
    try {
      const updated = await updateAdminTuition(item.id, {
        amount_paid: item.amount_due,
      });
      setTuitions((prev) => prev.map((t) => (t.id === item.id ? updated : t)));
      onNotify(
        `Đã xác nhận SV ${item.student_code} hoàn thành học phí kỳ ${item.semester}.`
      );
    } catch (err) {
      if (isDemo) {
        setTuitions((prev) =>
          prev.map((t) =>
            t.id === item.id
              ? { ...t, amount_paid: t.amount_due, status: "paid" }
              : t
          )
        );
        onNotify("Đã cập nhật trạng thái đã thanh toán (Chế độ Demo).");
      } else {
        onNotify(
          err instanceof Error ? err.message : "Không thể cập nhật học phí.",
          true
        );
      }
    }
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <form
          onSubmit={handleCreateSchedule}
          className={`space-y-3 rounded-xl border border-[#CBD5E1] bg-white p-5 ${
            schViewMode === "grid" ? "lg:col-span-12" : "lg:col-span-5"
          }`}
        >
          <div className="flex items-center gap-2">
            <CalendarDays
              className="h-4 w-4 text-[#1E3A5F]"
              aria-hidden="true"
            />
            <h2 className="text-base font-bold text-[#0F172A]">
              Tạo Thời khóa biểu / Lịch thi
            </h2>
          </div>

          <div
            className={`grid grid-cols-1 gap-3 ${
              schViewMode === "grid" ? "md:grid-cols-3" : ""
            }`}
          >
            <div className={schViewMode === "grid" ? "md:col-span-1" : ""}>
              <label className="block text-xs font-semibold text-[#475569]">
                Chương trình đào tạo
              </label>
              <select
                value={selectedProgramCode}
                onChange={(e) => setSelectedProgramCode(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-xs text-[#0F172A]"
              >
                {programs.map((p) => (
                  <option key={p.id} value={p.code}>
                    {p.code} - {p.name}
                  </option>
                ))}
              </select>
            </div>

            <div className={schViewMode === "grid" ? "md:col-span-1" : ""}>
              <label className="block text-xs font-semibold text-[#475569]">
                Học phần
              </label>
              <select
                value={schCourseCode}
                onChange={(e) => setSchCourseCode(e.target.value)}
                disabled={courses.length === 0}
                className="mt-1 w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-xs text-[#0F172A] disabled:opacity-60"
              >
                {courses.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.code} - {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div className={schViewMode === "grid" ? "md:col-span-1" : ""}>
              <label className="block text-xs font-semibold text-[#475569]">
                Loại lịch
              </label>
              <select
                value={schType}
                onChange={(e) => {
                  const nextType = e.target.value as "class" | "exam";
                  setSchType(nextType);
                  if (schExamDate) {
                    setSchDay(dateToDayLabel(schExamDate));
                  }
                }}
                className="mt-1 w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-xs text-[#0F172A]"
              >
                <option value="class">Lịch học</option>
                <option value="exam">Lịch thi</option>
              </select>
            </div>
          </div>

          <div
            className={`grid grid-cols-1 gap-3 sm:grid-cols-2 ${
              schViewMode === "grid" ? "md:grid-cols-4" : ""
            }`}
          >
            <div>
              <label className="block text-xs font-semibold text-[#475569]">
                Tên kỳ học
              </label>
              <select
                value={schSemesterChoice}
                onChange={(e) => setSchSemesterChoice(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-xs text-[#0F172A]"
              >
                {semesterOptions.map((sem) => (
                  <option key={sem} value={sem}>
                    {sem}
                  </option>
                ))}
                <option value={CUSTOM_OPTION}>+ Nhập kỳ học khác...</option>
              </select>
              {schSemesterChoice === CUSTOM_OPTION && (
                <input
                  type="text"
                  required
                  maxLength={20}
                  value={schSemesterCustom}
                  onChange={(e) => setSchSemesterCustom(e.target.value)}
                  placeholder="VD: 2026-1"
                  className="mt-1.5 w-full rounded-lg border border-[#2563EB] bg-white px-3 py-1.5 text-xs text-[#0F172A]"
                />
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#475569]">
                Thứ trong tuần
              </label>
              <select
                value={schDay}
                onChange={(e) => setSchDay(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-xs text-[#0F172A]"
              >
                {DAY_OPTIONS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#475569]">
                Phòng học
              </label>
              <select
                value={schRoomChoice}
                onChange={(e) => setSchRoomChoice(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-xs text-[#0F172A]"
              >
                {ROOM_OPTION_GROUPS.map((group) => (
                  <optgroup key={group.label} label={group.label}>
                    {group.options.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </optgroup>
                ))}
                {extraRooms.length > 0 && (
                  <optgroup label="Phòng khác đã dùng">
                    {extraRooms.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </optgroup>
                )}
                <option value={CUSTOM_OPTION}>+ Nhập phòng khác...</option>
              </select>
              {schRoomChoice === CUSTOM_OPTION && (
                <input
                  type="text"
                  required
                  maxLength={50}
                  value={schRoomCustom}
                  onChange={(e) => setSchRoomCustom(e.target.value)}
                  placeholder="VD: 503.H1"
                  className="mt-1.5 w-full rounded-lg border border-[#2563EB] bg-white px-3 py-1.5 text-xs text-[#0F172A]"
                />
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#475569]">
                Tên giảng viên
              </label>
              <select
                value={schLecturerChoice}
                onChange={(e) => setSchLecturerChoice(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-xs text-[#0F172A]"
              >
                {lecturerOptions.map((lec) => (
                  <option key={lec} value={lec}>
                    {lec}
                  </option>
                ))}
                <option value={CUSTOM_OPTION}>+ Nhập giảng viên khác...</option>
              </select>
              {schLecturerChoice === CUSTOM_OPTION && (
                <input
                  type="text"
                  required
                  maxLength={120}
                  value={schLecturerCustom}
                  onChange={(e) => setSchLecturerCustom(e.target.value)}
                  placeholder="VD: TS. Nguyễn Văn A"
                  className="mt-1.5 w-full rounded-lg border border-[#2563EB] bg-white px-3 py-1.5 text-xs text-[#0F172A]"
                />
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-[#475569]">
                Khung giờ tiết học
              </label>
              <select
                value={schPeriodChoice}
                onChange={(e) => setSchPeriodChoice(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-xs text-[#0F172A]"
              >
                {PERIOD_PRESET_GROUPS.map((group) => (
                  <optgroup key={group.label} label={group.label}>
                    {group.options.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </optgroup>
                ))}
                <option value={CUSTOM_PERIOD_OPTION}>
                  Tự chọn từ tiết ... đến tiết ...
                </option>
              </select>

              {schPeriodChoice === CUSTOM_PERIOD_OPTION && (
                <div className="mt-2 space-y-1.5 rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] p-2.5">
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[11px] font-medium text-[#475569]">
                        Từ tiết
                      </label>
                      <select
                        value={customStartPeriod}
                        onChange={(e) => {
                          const start = Number(e.target.value);
                          setCustomStartPeriod(start);
                          if (customEndPeriod < start) {
                            setCustomEndPeriod(start);
                          }
                        }}
                        className="mt-0.5 w-full rounded border border-[#CBD5E1] bg-white px-2 py-1 text-xs"
                      >
                        {PERIOD_TIMES.map((p) => (
                          <option key={p.period} value={p.period}>
                            Tiết {p.period} ({p.sessionLabel} · {p.start})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-[#475569]">
                        Đến tiết
                      </label>
                      <select
                        value={Math.max(customStartPeriod, customEndPeriod)}
                        onChange={(e) =>
                          setCustomEndPeriod(Number(e.target.value))
                        }
                        className="mt-0.5 w-full rounded border border-[#CBD5E1] bg-white px-2 py-1 text-xs"
                      >
                        {PERIOD_TIMES.filter(
                          (p) => p.period >= customStartPeriod
                        ).map((p) => (
                          <option key={p.period} value={p.period}>
                            Tiết {p.period} ({p.sessionLabel} · {p.end})
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <p className="tabular-nums text-[11px] font-semibold text-[#1E3A5F]">
                    Khung giờ: {computedCustomPeriod}
                  </p>
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#475569]">
                {schType === "exam"
                  ? "Ngày thi (tự đồng bộ Thứ)"
                  : "Ngày học (tự đồng bộ Thứ, tùy chọn)"}
              </label>
              <input
                type="date"
                required={schType === "exam"}
                value={schExamDate}
                onChange={(e) => {
                  const val = e.target.value;
                  setSchExamDate(val);
                  if (val) setSchDay(dateToDayLabel(val));
                }}
                className="mt-1 w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-1.5 text-xs text-[#0F172A]"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={courses.length === 0 || !selectedProgramCode}
            className="rounded-lg bg-[#1E3A5F] px-4 py-2 text-sm font-semibold text-white hover:bg-[#162B47] disabled:opacity-50"
          >
            Thêm lịch
          </button>
        </form>

        <section
          className={`rounded-xl border border-[#CBD5E1] bg-white p-5 ${
            schViewMode === "grid" ? "lg:col-span-12" : "lg:col-span-7"
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold text-[#0F172A]">
              TKB &amp; Lịch thi — {selectedProgramCode || "Tất cả"} (
              {schedules.length})
            </h2>
            <div className="inline-flex overflow-hidden rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] text-xs font-semibold">
              <button
                type="button"
                onClick={() => setSchViewMode("list")}
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 transition-colors ${
                  schViewMode === "list"
                    ? "bg-[#1E3A5F] text-white"
                    : "text-[#475569] hover:bg-[#E9EEF5]"
                }`}
              >
                <List className="h-3.5 w-3.5" aria-hidden="true" />
                Danh sách
              </button>
              <button
                type="button"
                onClick={() => setSchViewMode("grid")}
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 transition-colors ${
                  schViewMode === "grid"
                    ? "bg-[#1E3A5F] text-white"
                    : "text-[#475569] hover:bg-[#E9EEF5]"
                }`}
              >
                <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
                Xem lịch tuần
              </button>
            </div>
          </div>

          {schViewMode === "list" ? (
            <div className="mt-3 space-y-2.5">
              {schedules.length === 0 ? (
                <p className="rounded-lg border border-dashed border-[#CBD5E1] bg-[#F8FAFC] p-4 text-center text-xs text-[#475569]">
                  Chưa có lịch học / lịch thi nào cho CTĐT {selectedProgramCode}.
                </p>
              ) : (
                schedules.map((s) =>
                  editingScheduleId === s.id ? (
                    <form
                      key={s.id}
                      onSubmit={handleSaveSchedule}
                      className="space-y-2.5 rounded-lg border border-[#2563EB] bg-white p-3"
                    >
                      <p className="text-sm font-semibold text-[#0F172A]">
                        <span className="font-mono-code mr-1.5 text-xs text-[#1E3A5F]">
                          {s.course_code}
                        </span>
                        {s.course_name}
                      </p>
                      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                        <label className="block text-xs font-semibold text-[#475569]">
                          Loại lịch
                          <select
                            value={editSch.scheduleType}
                            onChange={(e) =>
                              setEditSch((p) => ({
                                ...p,
                                scheduleType: e.target.value as "class" | "exam",
                              }))
                            }
                            className="mt-1 w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-2 py-1.5 text-xs font-normal text-[#0F172A]"
                          >
                            <option value="class">Lịch học</option>
                            <option value="exam">Lịch thi</option>
                          </select>
                        </label>
                        <label className="block text-xs font-semibold text-[#475569]">
                          Kỳ học
                          <input
                            type="text"
                            required
                            maxLength={20}
                            list="edit-semester-options"
                            value={editSch.semester}
                            onChange={(e) =>
                              setEditSch((p) => ({ ...p, semester: e.target.value }))
                            }
                            className="mt-1 w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-2 py-1.5 text-xs font-normal text-[#0F172A]"
                          />
                          <datalist id="edit-semester-options">
                            {semesterOptions.map((sem) => (
                              <option key={sem} value={sem} />
                            ))}
                          </datalist>
                        </label>
                        <label className="block text-xs font-semibold text-[#475569]">
                          Thứ trong tuần
                          <select
                            value={editSch.dayOfWeek}
                            onChange={(e) =>
                              setEditSch((p) => ({ ...p, dayOfWeek: e.target.value }))
                            }
                            className="mt-1 w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-2 py-1.5 text-xs font-normal text-[#0F172A]"
                          >
                            {Array.from(
                              new Set([...DAY_OPTIONS, editSch.dayOfWeek])
                            ).map((d) => (
                              <option key={d} value={d}>
                                {d}
                              </option>
                            ))}
                          </select>
                        </label>
                        <label className="block text-xs font-semibold text-[#475569]">
                          Khung giờ tiết học
                          <select
                            value={editSch.periodRange}
                            onChange={(e) =>
                              setEditSch((p) => ({
                                ...p,
                                periodRange: e.target.value,
                              }))
                            }
                            className="mt-1 w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-2 py-1.5 text-xs font-normal text-[#0F172A]"
                          >
                            {!PERIOD_PRESET_GROUPS.some((g) =>
                              g.options.includes(editSch.periodRange)
                            ) && (
                              <option value={editSch.periodRange}>
                                {editSch.periodRange} (hiện tại)
                              </option>
                            )}
                            {PERIOD_PRESET_GROUPS.map((group) => (
                              <optgroup key={group.label} label={group.label}>
                                {group.options.map((opt) => (
                                  <option key={opt} value={opt}>
                                    {opt}
                                  </option>
                                ))}
                              </optgroup>
                            ))}
                          </select>
                        </label>
                        <label className="block text-xs font-semibold text-[#475569]">
                          Phòng học
                          <input
                            type="text"
                            required
                            maxLength={50}
                            list="edit-room-options"
                            value={editSch.room}
                            onChange={(e) =>
                              setEditSch((p) => ({ ...p, room: e.target.value }))
                            }
                            className="mt-1 w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-2 py-1.5 text-xs font-normal text-[#0F172A]"
                          />
                          <datalist id="edit-room-options">
                            {ROOM_OPTION_GROUPS.flatMap((g) => g.options).map(
                              (r) => (
                                <option key={r} value={r} />
                              )
                            )}
                            {extraRooms.map((r) => (
                              <option key={r} value={r} />
                            ))}
                          </datalist>
                        </label>
                        <label className="block text-xs font-semibold text-[#475569]">
                          Giảng viên
                          <input
                            type="text"
                            required
                            maxLength={120}
                            list="edit-lecturer-options"
                            value={editSch.lecturer}
                            onChange={(e) =>
                              setEditSch((p) => ({ ...p, lecturer: e.target.value }))
                            }
                            className="mt-1 w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-2 py-1.5 text-xs font-normal text-[#0F172A]"
                          />
                          <datalist id="edit-lecturer-options">
                            {lecturerOptions.map((l) => (
                              <option key={l} value={l} />
                            ))}
                          </datalist>
                        </label>
                        <label className="block text-xs font-semibold text-[#475569]">
                          {editSch.scheduleType === "exam"
                            ? "Ngày thi (tự đồng bộ Thứ)"
                            : "Ngày học (tự đồng bộ Thứ, tùy chọn)"}
                          <input
                            type="date"
                            required={editSch.scheduleType === "exam"}
                            value={editSch.examDate}
                            onChange={(e) => {
                              const val = e.target.value;
                              setEditSch((p) => ({
                                ...p,
                                examDate: val,
                                dayOfWeek: val ? dateToDayLabel(val) : p.dayOfWeek,
                              }));
                            }}
                            className="mt-1 w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-2 py-1.5 text-xs font-normal text-[#0F172A]"
                          />
                        </label>
                      </div>
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setEditingScheduleId(null)}
                          className="rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5 text-xs font-semibold text-[#475569] hover:bg-[#E9EEF5]"
                        >
                          Hủy
                        </button>
                        <button
                          type="submit"
                          disabled={savingSchedule}
                          className="rounded-lg bg-[#1E3A5F] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#162B47] disabled:opacity-50"
                        >
                          {savingSchedule ? "Đang lưu..." : "Lưu thay đổi"}
                        </button>
                      </div>
                    </form>
                  ) : (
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
                        HK {s.semester} ·{" "}
                        {s.schedule_type === "exam" ? "Lịch thi" : "Lịch học"} ·{" "}
                        {s.day_of_week} · {s.period_range} · Phòng {s.room} · GV:{" "}
                        {s.lecturer}
                        {s.exam_date
                          ? ` · ${s.schedule_type === "exam" ? "Ngày thi" : "Ngày học"}: ${formatDisplayDate(s.exam_date)}`
                          : ""}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => startEditSchedule(s)}
                        aria-label={`Sửa lịch ${s.course_code}`}
                        className="rounded p-1.5 text-[#475569] hover:bg-[#E9EEF5] hover:text-[#1E3A5F]"
                      >
                        <Pencil className="h-4 w-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDeleteSchedule(s.id)}
                        aria-label={`Xóa lịch ${s.course_code}`}
                        className="rounded p-1.5 text-[#475569] hover:bg-red-50 hover:text-[#DC2626]"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                  )
                )
              )}
            </div>
          ) : (
            <div className="mt-3">
              <WeeklyScheduleGrid
                schedules={schedules}
                compact
                title={`Lịch học, lịch thi theo tuần (${selectedProgramCode || "Tất cả"})`}
              />
            </div>
          )}
        </section>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <form
          onSubmit={handleCreateTuition}
          className="space-y-3 rounded-xl border border-[#CBD5E1] bg-white p-5 lg:col-span-5"
        >
          <div className="flex items-center gap-2">
            <CreditCard
              className="h-4 w-4 text-[#1E3A5F]"
              aria-hidden="true"
            />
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
                  <React.Fragment key={t.id}>
                  <tr>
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
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => startEditTuition(t)}
                          className="inline-flex items-center gap-1 rounded border border-[#CBD5E1] bg-white px-2.5 py-1 text-xs font-semibold text-[#475569] hover:bg-[#E9EEF5]"
                        >
                          <Pencil className="h-3 w-3" aria-hidden="true" />
                          Sửa
                        </button>
                        {t.status !== "paid" && (
                          <button
                            type="button"
                            onClick={() => void handleMarkTuitionPaid(t)}
                            className="rounded border border-[#CBD5E1] bg-white px-2.5 py-1 text-xs font-semibold text-[#1E3A5F] hover:bg-[#E9EEF5]"
                          >
                            Xác nhận nộp đủ
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                  {editingTuitionId === t.id && (
                    <tr key={`${t.id}-edit`} className="bg-[#F8FAFC]">
                      <td colSpan={6} className="px-3 py-3">
                        <form
                          onSubmit={handleSaveTuition}
                          className="grid grid-cols-1 items-end gap-3 sm:grid-cols-4"
                        >
                          <label className="block text-xs font-semibold text-[#475569]">
                            Phải nộp (VNĐ)
                            <input
                              type="number"
                              min={0}
                              required
                              value={editTui.amountDue}
                              onChange={(e) =>
                                setEditTui((p) => ({ ...p, amountDue: e.target.value }))
                              }
                              className="mt-1 w-full rounded-lg border border-[#CBD5E1] bg-white px-2 py-1.5 text-xs font-normal"
                            />
                          </label>
                          <label className="block text-xs font-semibold text-[#475569]">
                            Đã nộp (VNĐ)
                            <input
                              type="number"
                              min={0}
                              required
                              value={editTui.amountPaid}
                              onChange={(e) =>
                                setEditTui((p) => ({ ...p, amountPaid: e.target.value }))
                              }
                              className="mt-1 w-full rounded-lg border border-[#CBD5E1] bg-white px-2 py-1.5 text-xs font-normal"
                            />
                          </label>
                          <label className="block text-xs font-semibold text-[#475569]">
                            Hạn nộp
                            <input
                              type="date"
                              value={editTui.dueDate}
                              onChange={(e) =>
                                setEditTui((p) => ({ ...p, dueDate: e.target.value }))
                              }
                              className="mt-1 w-full rounded-lg border border-[#CBD5E1] bg-white px-2 py-1.5 text-xs font-normal"
                            />
                          </label>
                          <div className="flex justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setEditingTuitionId(null)}
                              className="rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5 text-xs font-semibold text-[#475569] hover:bg-[#E9EEF5]"
                            >
                              Hủy
                            </button>
                            <button
                              type="submit"
                              disabled={savingTuition}
                              className="rounded-lg bg-[#1E3A5F] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#162B47] disabled:opacity-50"
                            >
                              {savingTuition ? "Đang lưu..." : "Lưu"}
                            </button>
                          </div>
                        </form>
                      </td>
                    </tr>
                  )}
                  </React.Fragment>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
