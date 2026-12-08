"use client";

import React, { Suspense, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  Clock,
  CreditCard,
  FileSpreadsheet,
  Lock,
  Search,
  Sparkles,
} from "lucide-react";
import {
  fetchCurriculum,
  fetchSchedules,
  fetchTranscript,
  fetchTuitions,
  type ProgramCurriculumDTO,
  type ScheduleItemDTO,
  type StudentTranscriptDTO,
  type TuitionDTO,
} from "@/lib/api";
import {
  DEMO_CURRICULUM,
  DEMO_SCHEDULES,
  DEMO_TRANSCRIPT,
  DEMO_TUITIONS,
} from "@/lib/demoData";
import { useAiChat } from "@/components/AiChatContext";

type AcademicTab = "grades" | "curriculum" | "schedules" | "tuition";

const TABS: Array<{
  id: AcademicTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: "grades", label: "Bảng điểm", icon: FileSpreadsheet },
  { id: "curriculum", label: "Chương trình khung", icon: BookOpen },
  { id: "schedules", label: "Thời khóa biểu & Lịch thi", icon: CalendarDays },
  { id: "tuition", label: "Công nợ học phí", icon: CreditCard },
];

export default function AcademicsPage() {
  return (
    <Suspense
      fallback={
        <div className="rounded-xl border border-[#CBD5E1] bg-white p-6 text-sm text-[#475569]">
          Đang tải dữ liệu học tập...
        </div>
      }
    >
      <AcademicsContent />
    </Suspense>
  );
}

function AcademicsContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { openChat } = useAiChat();

  const tabParam = (searchParams.get("tab") as AcademicTab) || "grades";
  const activeTab: AcademicTab = TABS.some((t) => t.id === tabParam)
    ? tabParam
    : "grades";

  const [transcript, setTranscript] =
    useState<StudentTranscriptDTO>(DEMO_TRANSCRIPT);
  const [curriculum, setCurriculum] =
    useState<ProgramCurriculumDTO>(DEMO_CURRICULUM);
  const [schedules, setSchedules] = useState<ScheduleItemDTO[]>(DEMO_SCHEDULES);
  const [tuitions, setTuitions] = useState<TuitionDTO[]>(DEMO_TUITIONS);
  const [isDemo, setIsDemo] = useState(true);

  const [gradeQuery, setGradeQuery] = useState("");
  const [gradeStatus, setGradeStatus] = useState<string>("all");

  const [currQuery, setCurrQuery] = useState("");
  const [currStatus, setCurrStatus] = useState<string>("all");

  const [scheduleFilter, setScheduleFilter] = useState<"all" | "class" | "exam">(
    "all"
  );

  useEffect(() => {
    let active = true;
    Promise.allSettled([
      fetchTranscript(),
      fetchCurriculum("CNTT-K66"),
      fetchSchedules(),
      fetchTuitions(),
    ]).then(([tRes, cRes, sRes, tuRes]) => {
      if (!active) return;
      let anyLive = false;
      if (tRes.status === "fulfilled") {
        setTranscript(tRes.value);
        anyLive = true;
      }
      if (cRes.status === "fulfilled") {
        setCurriculum(cRes.value);
        anyLive = true;
      }
      if (sRes.status === "fulfilled") {
        setSchedules(sRes.value);
        anyLive = true;
      }
      if (tuRes.status === "fulfilled") {
        setTuitions(tuRes.value);
        anyLive = true;
      }
      setIsDemo(!anyLive);
    });
    return () => {
      active = false;
    };
  }, []);

  const passedSet = useMemo(
    () => new Set(transcript.passed_codes),
    [transcript.passed_codes]
  );
  const failedSet = useMemo(
    () => new Set(transcript.failed_codes),
    [transcript.failed_codes]
  );
  const inProgressSet = useMemo(
    () => new Set(transcript.in_progress_codes),
    [transcript.in_progress_codes]
  );

  const filteredGrades = useMemo(() => {
    const q = gradeQuery.trim().toLowerCase();
    return transcript.grades.filter((g) => {
      const matchStatus = gradeStatus === "all" || g.status === gradeStatus;
      const matchText =
        !q ||
        g.course_code.toLowerCase().includes(q) ||
        g.course_name.toLowerCase().includes(q);
      return matchStatus && matchText;
    });
  }, [transcript.grades, gradeQuery, gradeStatus]);

  const curriculumRows = useMemo(() => {
    const q = currQuery.trim().toLowerCase();
    return curriculum.courses
      .map((c) => {
        let status: "passed" | "failed" | "in_progress" | "todo" = "todo";
        if (passedSet.has(c.code)) status = "passed";
        else if (failedSet.has(c.code)) status = "failed";
        else if (inProgressSet.has(c.code)) status = "in_progress";

        const missingPrereqs = c.prerequisite_codes.filter(
          (p) => !passedSet.has(p)
        );
        return { ...c, status, missingPrereqs };
      })
      .filter((c) => {
        const matchStatus = currStatus === "all" || c.status === currStatus;
        const matchText =
          !q ||
          c.code.toLowerCase().includes(q) ||
          c.name.toLowerCase().includes(q);
        return matchStatus && matchText;
      });
  }, [curriculum.courses, passedSet, failedSet, inProgressSet, currQuery, currStatus]);

  const filteredSchedules = useMemo(() => {
    if (scheduleFilter === "all") return schedules;
    return schedules.filter((s) => s.schedule_type === scheduleFilter);
  }, [schedules, scheduleFilter]);

  const tuitionTotals = useMemo(() => {
    const due = tuitions.reduce((sum, t) => sum + t.amount_due, 0);
    const paid = tuitions.reduce((sum, t) => sum + t.amount_paid, 0);
    return { due, paid, remaining: Math.max(0, due - paid) };
  }, [tuitions]);

  function switchTab(id: AcademicTab) {
    router.push(`/academics?tab=${id}`);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#0F172A]">
            Quản lý Học tập (FR7–FR8)
          </h1>
          <p className="text-sm text-[#475569]">
            Tra cứu bảng điểm chi tiết, khung chương trình đào tạo, thời khóa biểu và học phí
          </p>
        </div>
        {isDemo && (
          <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-medium text-[#A16207]">
            Chế độ Demo cục bộ
          </span>
        )}
      </div>

      {/* Tab Navigation */}
      <div
        role="tablist"
        aria-label="Phân mục học tập"
        className="flex flex-wrap gap-2 border-b border-[#CBD5E1] pb-3"
      >
        {TABS.map((t) => {
          const Icon = t.icon;
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => switchTab(t.id)}
              className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-semibold transition-colors duration-150 ${
                active
                  ? "bg-[#1E3A5F] text-white"
                  : "border border-[#CBD5E1] bg-white text-[#475569] hover:bg-[#E9EEF5] hover:text-[#0F172A]"
              }`}
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: GRADES */}
      {activeTab === "grades" && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-[#CBD5E1] bg-white p-4">
              <p className="text-xs font-medium text-[#475569]">CPA tích lũy</p>
              <p className="tabular-nums mt-1 text-xl font-bold text-[#1E3A5F]">
                {transcript.cpa.toFixed(2)}
              </p>
            </div>
            <div className="rounded-xl border border-[#CBD5E1] bg-white p-4">
              <p className="text-xs font-medium text-[#475569]">Tín chỉ đạt</p>
              <p className="tabular-nums mt-1 text-xl font-bold text-[#0F172A]">
                {transcript.earned_credits}/{transcript.total_required_credits}
              </p>
            </div>
            <div className="rounded-xl border border-[#CBD5E1] bg-white p-4">
              <p className="text-xs font-medium text-[#475569]">Đã hoàn thành</p>
              <p className="tabular-nums mt-1 text-xl font-bold text-[#15803D]">
                {transcript.passed_codes.length} môn
              </p>
            </div>
            <div className="rounded-xl border border-[#CBD5E1] bg-white p-4">
              <p className="text-xs font-medium text-[#475569]">Chưa đạt (F)</p>
              <p className="tabular-nums mt-1 text-xl font-bold text-[#DC2626]">
                {transcript.failed_codes.length} môn
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-[#CBD5E1] bg-white p-4">
            <div className="mb-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <div className="relative flex-1 sm:max-w-xs">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#475569]"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  value={gradeQuery}
                  onChange={(e) => setGradeQuery(e.target.value)}
                  placeholder="Tìm theo mã hoặc tên học phần..."
                  className="w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] py-1.5 pl-9 pr-3 text-sm text-[#0F172A] focus:border-[#2563EB] focus:bg-white focus:outline-none"
                />
              </div>

              <div className="flex flex-wrap gap-1.5">
                {[
                  { id: "all", label: "Tất cả" },
                  { id: "passed", label: "Đạt" },
                  { id: "in_progress", label: "Đang học" },
                  { id: "failed", label: "Chưa đạt (F)" },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setGradeStatus(opt.id)}
                    className={`rounded-full px-3 py-1 text-xs font-medium transition-colors duration-150 ${
                      gradeStatus === opt.id
                        ? "bg-[#1E3A5F] text-white"
                        : "border border-[#CBD5E1] bg-[#F8FAFC] text-[#475569] hover:bg-[#E9EEF5]"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[780px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-[#CBD5E1] text-xs font-semibold uppercase text-[#475569]">
                    <th className="py-2.5 pr-3">Mã HP</th>
                    <th className="py-2.5 pr-3">Tên học phần</th>
                    <th className="py-2.5 pr-3 text-center">TC</th>
                    <th className="py-2.5 pr-3">Học kỳ</th>
                    <th className="py-2.5 pr-3 text-right">Quá trình</th>
                    <th className="py-2.5 pr-3 text-right">Cuối kỳ</th>
                    <th className="py-2.5 pr-3 text-right">Hệ 10</th>
                    <th className="py-2.5 pr-3 text-right">Hệ 4</th>
                    <th className="py-2.5 pr-3 text-center">Chữ</th>
                    <th className="py-2.5 pr-3">Trạng thái</th>
                    <th className="py-2.5 text-right">Hỗ trợ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredGrades.map((g) => (
                    <tr key={`${g.course_code}-${g.semester}`}>
                      <td className="font-mono-code py-2.5 pr-3 text-xs font-semibold text-[#1E3A5F]">
                        {g.course_code}
                      </td>
                      <td className="py-2.5 pr-3 font-medium text-[#0F172A]">
                        {g.course_name}
                      </td>
                      <td className="tabular-nums py-2.5 pr-3 text-center">
                        {g.credits}
                      </td>
                      <td className="tabular-nums py-2.5 pr-3 text-xs text-[#475569]">
                        {g.semester}
                      </td>
                      <td className="tabular-nums py-2.5 pr-3 text-right">
                        {g.process_score ?? "-"}
                      </td>
                      <td className="tabular-nums py-2.5 pr-3 text-right">
                        {g.final_score ?? "-"}
                      </td>
                      <td className="tabular-nums py-2.5 pr-3 text-right font-semibold">
                        {g.total_score_10 ?? "-"}
                      </td>
                      <td className="tabular-nums py-2.5 pr-3 text-right">
                        {g.gpa_4 !== null && g.gpa_4 !== undefined
                          ? g.gpa_4.toFixed(1)
                          : "-"}
                      </td>
                      <td className="py-2.5 pr-3 text-center font-bold">
                        {g.letter_grade ?? "-"}
                      </td>
                      <td className="py-2.5 pr-3">
                        <StatusPill status={g.status} />
                      </td>
                      <td className="py-2.5 text-right">
                        {g.status !== "passed" && (
                          <button
                            type="button"
                            onClick={() =>
                              openChat(
                                `Tôi đang có trạng thái "${
                                  g.status === "failed" ? "chưa đạt (F)" : "đang học"
                                }" môn ${g.course_code} (${
                                  g.course_name
                                }). Quy chế và lộ trình học tiếp thế nào?`,
                                true
                              )
                            }
                            className="inline-flex items-center gap-1 rounded-md border border-[#CBD5E1] bg-white px-2.5 py-1 text-xs font-semibold text-[#1E3A5F] transition-colors duration-150 hover:border-[#2563EB] hover:bg-[#E9EEF5]"
                          >
                            <Sparkles className="h-3.5 w-3.5 text-[#2563EB]" aria-hidden="true" />
                            Hỏi AI
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: CURRICULUM */}
      {activeTab === "curriculum" && (
        <div className="space-y-4">
          <div className="rounded-xl border border-[#CBD5E1] bg-white p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-[#0F172A]">
                  {curriculum.name} ({curriculum.code})
                </h2>
                <p className="text-xs text-[#475569]">
                  Tổng yêu cầu: {curriculum.total_required_credits} tín chỉ · Đăng
                  ký mỗi kỳ chính: {curriculum.min_credits_per_term}–
                  {curriculum.max_credits_per_term} TC
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={currQuery}
                  onChange={(e) => setCurrQuery(e.target.value)}
                  placeholder="Lọc mã / tên môn..."
                  className="rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-1.5 text-xs text-[#0F172A] focus:border-[#2563EB] focus:bg-white focus:outline-none"
                />
                <select
                  value={currStatus}
                  onChange={(e) => setCurrStatus(e.target.value)}
                  aria-label="Lọc trạng thái học phần"
                  className="rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-xs text-[#0F172A]"
                >
                  <option value="all">Tất cả trạng thái</option>
                  <option value="passed">Đã đạt</option>
                  <option value="failed">Chưa đạt (F)</option>
                  <option value="in_progress">Đang học</option>
                  <option value="todo">Chưa học</option>
                </select>
              </div>
            </div>

            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[720px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-[#CBD5E1] text-xs font-semibold uppercase text-[#475569]">
                    <th className="py-2.5 pr-3">Mã HP</th>
                    <th className="py-2.5 pr-3">Tên học phần</th>
                    <th className="py-2.5 pr-3 text-center">TC</th>
                    <th className="py-2.5 pr-3 text-center">Kỳ gợi ý</th>
                    <th className="py-2.5 pr-3">Khối kiến thức</th>
                    <th className="py-2.5 pr-3">Môn tiên quyết</th>
                    <th className="py-2.5">Tiến độ SV</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {curriculumRows.map((c) => (
                    <tr key={c.code}>
                      <td className="font-mono-code py-2.5 pr-3 text-xs font-semibold text-[#1E3A5F]">
                        {c.code}
                      </td>
                      <td className="py-2.5 pr-3 font-medium text-[#0F172A]">
                        {c.name}
                        {!c.is_required && (
                          <span className="ml-2 rounded bg-slate-100 px-1.5 py-0.5 text-xs text-[#475569]">
                            Tự chọn
                          </span>
                        )}
                      </td>
                      <td className="tabular-nums py-2.5 pr-3 text-center">
                        {c.credits}
                      </td>
                      <td className="tabular-nums py-2.5 pr-3 text-center text-xs text-[#475569]">
                        HK{c.recommended_semester}
                      </td>
                      <td className="py-2.5 pr-3 text-xs text-[#475569]">
                        {c.category}
                      </td>
                      <td className="py-2.5 pr-3">
                        {c.prerequisite_codes.length === 0 ? (
                          <span className="text-xs text-[#475569]">Không</span>
                        ) : (
                          <div className="flex flex-wrap gap-1">
                            {c.prerequisite_codes.map((p) => {
                              const ok = passedSet.has(p);
                              return (
                                <span
                                  key={p}
                                  className={`font-mono-code inline-flex items-center gap-1 rounded px-2 py-0.5 text-xs font-semibold ${
                                    ok
                                      ? "bg-emerald-50 text-[#15803D]"
                                      : "bg-red-50 text-[#DC2626]"
                                  }`}
                                >
                                  {!ok && <Lock className="h-3 w-3" aria-hidden="true" />}
                                  {p}
                                </span>
                              );
                            })}
                          </div>
                        )}
                      </td>
                      <td className="py-2.5">
                        <StatusPill status={c.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: SCHEDULES */}
      {activeTab === "schedules" && (
        <div className="rounded-xl border border-[#CBD5E1] bg-white p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-[#0F172A]">
                Thời khóa biểu &amp; Lịch thi học kỳ 2025-1
              </h2>
              <p className="text-xs text-[#475569]">
                Theo dõi lịch học tuần và phòng thi chính thức từ Phòng Khảo thí
              </p>
            </div>
            <div className="flex gap-1.5">
              {[
                { id: "all", label: "Tất cả" },
                { id: "class", label: "Lịch học" },
                { id: "exam", label: "Lịch thi" },
              ].map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() =>
                    setScheduleFilter(item.id as "all" | "class" | "exam")
                  }
                  className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors duration-150 ${
                    scheduleFilter === item.id
                      ? "bg-[#1E3A5F] text-white"
                      : "border border-[#CBD5E1] bg-[#F8FAFC] text-[#475569] hover:bg-[#E9EEF5]"
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {filteredSchedules.map((s) => (
              <div
                key={s.id}
                className="rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] p-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono-code rounded bg-[#E9EEF5] px-2 py-0.5 text-xs font-semibold text-[#1E3A5F]">
                    {s.course_code}
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                      s.schedule_type === "exam"
                        ? "bg-amber-50 text-[#A16207]"
                        : "bg-emerald-50 text-[#15803D]"
                    }`}
                  >
                    {s.schedule_type === "exam" ? "Lịch thi" : "Lịch học"}
                  </span>
                </div>
                <h3 className="mt-2 text-base font-semibold text-[#0F172A]">
                  {s.course_name}
                </h3>
                <div className="mt-2 space-y-1 text-xs text-[#475569]">
                  <p>
                    <strong className="text-[#0F172A]">Thời gian:</strong>{" "}
                    {s.day_of_week} · {s.period_range}
                    {s.exam_date ? ` · Ngày thi: ${s.exam_date}` : ""}
                  </p>
                  <p>
                    <strong className="text-[#0F172A]">Phòng:</strong> {s.room}
                  </p>
                  <p>
                    <strong className="text-[#0F172A]">Giảng viên / Đơn vị:</strong>{" "}
                    {s.lecturer}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 4: TUITION */}
      {activeTab === "tuition" && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-xl border border-[#CBD5E1] bg-white p-4">
              <p className="text-xs font-medium text-[#475569]">Tổng phải nộp</p>
              <p className="tabular-nums mt-1 text-xl font-bold text-[#0F172A]">
                {tuitionTotals.due.toLocaleString("vi-VN")} đ
              </p>
            </div>
            <div className="rounded-xl border border-[#CBD5E1] bg-white p-4">
              <p className="text-xs font-medium text-[#475569]">Đã thanh toán</p>
              <p className="tabular-nums mt-1 text-xl font-bold text-[#15803D]">
                {tuitionTotals.paid.toLocaleString("vi-VN")} đ
              </p>
            </div>
            <div className="rounded-xl border border-[#CBD5E1] bg-white p-4">
              <p className="text-xs font-medium text-[#475569]">Còn nợ</p>
              <p
                className={`tabular-nums mt-1 text-xl font-bold ${
                  tuitionTotals.remaining > 0
                    ? "text-[#DC2626]"
                    : "text-[#15803D]"
                }`}
              >
                {tuitionTotals.remaining.toLocaleString("vi-VN")} đ
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-[#CBD5E1] bg-white p-5">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h2 className="text-base font-bold text-[#0F172A]">
                Chi tiết công nợ theo học kỳ
              </h2>
              <button
                type="button"
                onClick={() =>
                  openChat("Hướng dẫn thanh toán học phí và hạn nộp kỳ 2025-2?", true)
                }
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-1.5 text-xs font-semibold text-[#1E3A5F] hover:bg-[#E9EEF5]"
              >
                <Sparkles className="h-3.5 w-3.5 text-[#2563EB]" aria-hidden="true" />
                Hỏi AI về học phí
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[600px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-[#CBD5E1] text-xs font-semibold uppercase text-[#475569]">
                    <th className="py-2.5 pr-4">Học kỳ</th>
                    <th className="py-2.5 pr-4 text-right">Số tiền phải nộp</th>
                    <th className="py-2.5 pr-4 text-right">Đã thanh toán</th>
                    <th className="py-2.5 pr-4">Hạn nộp</th>
                    <th className="py-2.5">Trạng thái</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {tuitions.map((t) => (
                    <tr key={t.id}>
                      <td className="py-3 pr-4 font-semibold text-[#0F172A]">
                        {t.semester}
                      </td>
                      <td className="tabular-nums py-3 pr-4 text-right">
                        {t.amount_due.toLocaleString("vi-VN")} đ
                      </td>
                      <td className="tabular-nums py-3 pr-4 text-right text-[#15803D]">
                        {t.amount_paid.toLocaleString("vi-VN")} đ
                      </td>
                      <td className="tabular-nums py-3 pr-4 text-xs text-[#475569]">
                        {t.due_date || "-"}
                      </td>
                      <td className="py-3">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                            t.status === "paid"
                              ? "bg-emerald-50 text-[#15803D]"
                              : "bg-red-50 text-[#DC2626]"
                          }`}
                        >
                          {t.status === "paid" ? "Đã hoàn thành" : "Chưa thanh toán"}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function StatusPill({ status }: { status: string }) {
  if (status === "passed") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-[#15803D]">
        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
        Đạt
      </span>
    );
  }
  if (status === "failed") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2.5 py-0.5 text-xs font-semibold text-[#DC2626]">
        <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
        Chưa đạt (F)
      </span>
    );
  }
  if (status === "in_progress") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-[#2563EB]">
        <Clock className="h-3.5 w-3.5" aria-hidden="true" />
        Đang học
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-[#475569]">
      Chưa học
    </span>
  );
}
