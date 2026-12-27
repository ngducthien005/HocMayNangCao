"use client";

import React, { useEffect, useState } from "react";
import { CalendarDays, CreditCard, Trash2 } from "lucide-react";
import {
  createAdminSchedule,
  createAdminTuition,
  deleteAdminSchedule,
  fetchAdminSchedules,
  fetchAdminTuitions,
  updateAdminTuition,
  type AdminStudentDTO,
  type AdminTuitionDTO,
  type CourseDTO,
  type ProgramSummaryDTO,
  type ScheduleItemDTO,
} from "@/lib/api";
import { DEMO_SCHEDULES, DEMO_TUITIONS } from "@/lib/demoData";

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
  const [schCourseCode, setSchCourseCode] = useState(courses[0]?.code || "");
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
  const [tuiStudentCode, setTuiStudentCode] = useState(
    students[0]?.student_code || "21010001"
  );
  const [tuiSemester, setTuiSemester] = useState("2025-2");
  const [tuiDue, setTuiDue] = useState("9120000");
  const [tuiPaid, setTuiPaid] = useState("0");
  const [tuiDate, setTuiDate] = useState("2026-01-25");

  useEffect(() => {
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

  async function handleCreateSchedule(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedProgramCode || !schCourseCode) return;
    try {
      const created = await createAdminSchedule({
        program_code: selectedProgramCode,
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
          <div>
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
          <div className="grid grid-cols-2 gap-3">
            <select
              value={schCourseCode}
              onChange={(e) => setSchCourseCode(e.target.value)}
              disabled={courses.length === 0}
              className="rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-xs text-[#0F172A] disabled:opacity-60"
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
  );
}
