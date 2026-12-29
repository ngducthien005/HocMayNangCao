"use client";

import React, { useMemo, useState } from "react";
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  Clock,
  Maximize2,
  Minimize2,
  Printer,
  X,
} from "lucide-react";
import type { ScheduleItemDTO } from "@/lib/api";
import {
  PERIOD_TIMES,
  SESSIONS,
  classifyScheduleStyle,
  formatDisplayDate,
  formatIsoDateLocal,
  getWeekDates,
  getWeekStartMonday,
  normalizeDayIndex,
  parsePeriodInfo,
  type SessionKey,
} from "@/lib/scheduleUtils";

interface PlacedScheduleItem {
  schedule: ScheduleItemDTO;
  style: "theory" | "practice" | "exam";
  periodLabel: string;
  timeLabel: string | null;
  startPeriod: number;
  session: SessionKey;
  dayIndex: number;
}

const CARD_STYLE_MAP: Record<"theory" | "practice" | "exam", string> = {
  theory: "bg-[#EDF2F7] border-[#CBD5E1] text-[#1E293B]",
  practice: "bg-[#DCFCE7] border-[#86EFAC] text-[#14532D]",
  exam: "bg-[#FEF9C3] border-[#FDE047] text-[#713F12]",
};

export default function WeeklyScheduleGrid({
  schedules,
  studentClass = null,
  title = "Lịch học, lịch thi theo tuần",
  compact = false,
}: {
  schedules: ScheduleItemDTO[];
  studentClass?: string | null;
  title?: string;
  compact?: boolean;
}) {
  const [filterType, setFilterType] = useState<"all" | "class" | "exam">("all");
  const [semesterFilter, setSemesterFilter] = useState<string>("all");
  const [weekStart, setWeekStart] = useState<Date>(() =>
    getWeekStartMonday(new Date())
  );
  const [isExpanded, setIsExpanded] = useState(false);
  const [showPeriodGuide, setShowPeriodGuide] = useState(false);

  const semesters = useMemo(() => {
    const uniq = new Set<string>();
    for (const s of schedules) {
      if (s.semester) uniq.add(s.semester);
    }
    return Array.from(uniq).sort((a, b) => b.localeCompare(a));
  }, [schedules]);

  const effectiveSemesterFilter =
    semesterFilter !== "all" && semesters.includes(semesterFilter)
      ? semesterFilter
      : "all";

  const weekDates = useMemo(() => getWeekDates(weekStart), [weekStart]);
  const todayIso = useMemo(() => formatIsoDateLocal(new Date()), []);
  const weekStartIso = weekDates[0].isoDate;
  const weekEndIso = weekDates[6].isoDate;

  const semesterScoped = useMemo(() => {
    if (effectiveSemesterFilter === "all") return schedules;
    return schedules.filter((s) => s.semester === effectiveSemesterFilter);
  }, [schedules, effectiveSemesterFilter]);

  const datedQuickJumps = useMemo(() => {
    return semesterScoped
      .filter(
        (s) =>
          Boolean(s.exam_date) &&
          (filterType === "all" || s.schedule_type === filterType)
      )
      .sort((a, b) => (a.exam_date || "").localeCompare(b.exam_date || ""));
  }, [semesterScoped, filterType]);

  const gridCells = useMemo(() => {
    const map = new Map<string, PlacedScheduleItem[]>();
    const filtered = semesterScoped.filter(
      (s) => filterType === "all" || s.schedule_type === filterType
    );

    for (const s of filtered) {
      const parsed = parsePeriodInfo(s.period_range);
      let dayIndex: number;

      if (s.exam_date) {
        if (s.exam_date < weekStartIso || s.exam_date > weekEndIso) {
          continue;
        }
        const matchCell = weekDates.find((w) => w.isoDate === s.exam_date);
        dayIndex = matchCell ? matchCell.dayIndex : normalizeDayIndex(s.day_of_week);
      } else {
        dayIndex = normalizeDayIndex(s.day_of_week);
      }

      const key = `${parsed.session}:${dayIndex}`;
      const existing = map.get(key) ?? [];
      existing.push({
        schedule: s,
        style: classifyScheduleStyle(s),
        periodLabel: parsed.periodLabel,
        timeLabel: parsed.timeLabel,
        startPeriod: parsed.startPeriod,
        session: parsed.session,
        dayIndex,
      });
      map.set(key, existing);
    }

    for (const items of map.values()) {
      items.sort((a, b) => a.startPeriod - b.startPeriod);
    }

    return map;
  }, [semesterScoped, filterType, weekDates, weekStartIso, weekEndIso]);

  function jumpToDateIso(isoDate: string) {
    const parts = isoDate.split("-");
    if (parts.length !== 3) return;
    const y = Number(parts[0]);
    const m = Number(parts[1]);
    const d = Number(parts[2]);
    if (!y || !m || !d) return;
    setWeekStart(getWeekStartMonday(new Date(y, m - 1, d)));
  }

  function shiftWeek(daysDelta: number) {
    setWeekStart((prev) => {
      const next = new Date(prev.getFullYear(), prev.getMonth(), prev.getDate());
      next.setDate(next.getDate() + daysDelta);
      return getWeekStartMonday(next);
    });
  }

  const outOfWeekDated = datedQuickJumps.filter(
    (s) => s.exam_date && (s.exam_date < weekStartIso || s.exam_date > weekEndIso)
  );

  const visibleCount = useMemo(() => {
    let total = 0;
    for (const items of gridCells.values()) total += items.length;
    return total;
  }, [gridCells]);

  const content = (
    <div
      className={`schedule-print-area rounded-xl border border-[#CBD5E1] bg-white ${
        compact ? "p-3.5" : "p-4 sm:p-5"
      } ${isExpanded ? "max-h-[95vh] w-full max-w-[1400px] overflow-auto shadow-2xl" : ""}`}
    >
      {/* Toolbar */}
      <div className="mb-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <h2
            className={`font-bold text-[#334155] ${
              compact ? "text-base" : "text-lg sm:text-xl"
            }`}
          >
            {title}
          </h2>

          <div
            role="radiogroup"
            aria-label="Lọc loại lịch"
            className="print:hidden flex flex-wrap items-center gap-3 text-sm text-[#334155]"
          >
            {[
              { id: "all", label: "Tất cả" },
              { id: "class", label: "Lịch học" },
              { id: "exam", label: "Lịch thi" },
            ].map((opt) => (
              <label
                key={opt.id}
                className="inline-flex cursor-pointer items-center gap-1.5 select-none"
              >
                <input
                  type="radio"
                  name={compact ? "schedule-filter-admin" : "schedule-filter-student"}
                  value={opt.id}
                  checked={filterType === opt.id}
                  onChange={() =>
                    setFilterType(opt.id as "all" | "class" | "exam")
                  }
                  className="h-3.5 w-3.5 accent-[#0284C7]"
                />
                <span className="text-xs font-medium sm:text-sm">{opt.label}</span>
              </label>
            ))}
          </div>

          {semesters.length > 1 && (
            <select
              aria-label="Chọn học kỳ"
              value={effectiveSemesterFilter}
              onChange={(e) => setSemesterFilter(e.target.value)}
              className="print:hidden rounded-md border border-[#CBD5E1] bg-[#F8FAFC] px-2.5 py-1 text-xs font-medium text-[#0F172A]"
            >
              <option value="all">Tất cả học kỳ</option>
              {semesters.map((sem) => (
                <option key={sem} value={sem}>
                  Học kỳ {sem}
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="print:hidden flex flex-wrap items-center gap-1.5">
          <input
            type="date"
            aria-label="Chọn ngày để xem tuần"
            value={weekStartIso}
            onChange={(e) => {
              if (e.target.value) jumpToDateIso(e.target.value);
            }}
            className="h-8 rounded border border-[#CBD5E1] bg-white px-2 text-xs text-[#0F172A]"
          />
          <button
            type="button"
            onClick={() => setWeekStart(getWeekStartMonday(new Date()))}
            className="inline-flex h-8 items-center gap-1 rounded bg-[#0EA5E9] px-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#0284C7]"
          >
            <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
            Hiện tại
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex h-8 items-center gap-1 rounded bg-[#0EA5E9] px-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#0284C7]"
          >
            <Printer className="h-3.5 w-3.5" aria-hidden="true" />
            In lịch
          </button>
          <button
            type="button"
            onClick={() => shiftWeek(-7)}
            className="inline-flex h-8 items-center gap-0.5 rounded bg-[#0EA5E9] px-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#0284C7]"
          >
            <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Trở về
          </button>
          <button
            type="button"
            onClick={() => shiftWeek(7)}
            className="inline-flex h-8 items-center gap-0.5 rounded bg-[#0EA5E9] px-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#0284C7]"
          >
            Tiếp
            <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => setIsExpanded((prev) => !prev)}
            aria-label={isExpanded ? "Thu nhỏ lịch tuần" : "Mở rộng lịch tuần"}
            className="inline-flex h-8 w-8 items-center justify-center rounded bg-[#0EA5E9] text-white transition-colors hover:bg-[#0284C7]"
          >
            {isExpanded ? (
              <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
            )}
          </button>
          {isExpanded && (
            <button
              type="button"
              onClick={() => setIsExpanded(false)}
              aria-label="Đóng chế độ toàn màn hình"
              className="inline-flex h-8 w-8 items-center justify-center rounded border border-[#CBD5E1] bg-white text-[#334155] hover:bg-[#F1F5F9]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* Dated schedule quick-jump bar */}
      {outOfWeekDated.length > 0 && (
        <div className="print:hidden mb-3 flex flex-wrap items-center gap-2 rounded-lg border border-amber-200 bg-amber-50/70 px-3 py-2 text-xs text-[#713F12]">
          <span className="font-semibold">Lịch theo ngày ở tuần khác:</span>
          {outOfWeekDated.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                if (item.exam_date) jumpToDateIso(item.exam_date);
              }}
              className="rounded-full border border-amber-300 bg-white px-2.5 py-0.5 font-medium text-[#854D0E] transition-colors hover:bg-amber-100"
            >
              {formatDisplayDate(item.exam_date || "")} · {item.course_code}
            </button>
          ))}
        </div>
      )}

      {/* Weekly Timetable Grid */}
      <div className="overflow-x-auto rounded-lg border border-[#CBD5E1]">
        <table className="w-full min-w-[820px] table-fixed border-collapse text-left">
          <thead>
            <tr className="bg-[#F8FAFC]">
              <th className="w-[68px] border-b border-r border-[#CBD5E1] px-2 py-2.5 text-center text-xs font-bold text-[#0284C7] sm:text-sm">
                Ca học
              </th>
              {weekDates.map((d) => {
                const isToday = d.isoDate === todayIso;
                return (
                  <th
                    key={d.isoDate}
                    className={`border-b border-r border-[#CBD5E1] px-2 py-2.5 text-center last:border-r-0 ${
                      isToday ? "bg-sky-50" : ""
                    }`}
                  >
                    <div className="text-xs font-bold text-[#0284C7] sm:text-sm">
                      {d.dayLabel}
                    </div>
                    <div className="tabular-nums text-[11px] font-semibold text-[#0284C7] sm:text-xs">
                      {d.dateStr}
                    </div>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {SESSIONS.map((sess, sessIdx) => (
              <tr key={sess.key}>
                <td
                  className={`border-r border-[#CBD5E1] bg-[#FEFCE8] px-2 py-4 text-center align-middle text-xs font-bold text-[#334155] sm:text-sm ${
                    sessIdx < SESSIONS.length - 1 ? "border-b" : ""
                  }`}
                >
                  {sess.label}
                </td>
                {weekDates.map((d) => {
                  const key = `${sess.key}:${d.dayIndex}`;
                  const items = gridCells.get(key) ?? [];
                  const isToday = d.isoDate === todayIso;
                  return (
                    <td
                      key={key}
                      className={`border-r border-[#CBD5E1] p-1.5 align-top last:border-r-0 ${
                        sessIdx < SESSIONS.length - 1 ? "border-b" : ""
                      } ${
                        sess.key === "morning"
                          ? "min-h-[120px]"
                          : "min-h-[56px]"
                      } ${
                        isToday ? "bg-sky-50/40" : "bg-white"
                      } bg-[linear-gradient(to_right,#f1f5f9_1px,transparent_1px),linear-gradient(to_bottom,#f1f5f9_1px,transparent_1px)] bg-[size:16px_16px]`}
                    >
                      {items.length > 0 ? (
                        <div className="space-y-1.5">
                          {items.map((item) => {
                            const s = item.schedule;
                            const isCaLabel = item.periodLabel
                              .toLowerCase()
                              .startsWith("ca ");
                            return (
                              <div
                                key={s.id}
                                className={`rounded-md border px-2 py-1.5 text-[11px] leading-snug shadow-xs sm:text-xs ${
                                  CARD_STYLE_MAP[item.style]
                                }`}
                              >
                                <p className="font-bold leading-tight">
                                  {s.course_name}
                                </p>
                                <p className="mt-0.5 text-[#334155]">
                                  {studentClass
                                    ? `${studentClass} - ${s.course_code}`
                                    : `${s.course_code} · HK ${s.semester}`}
                                </p>
                                <p className="tabular-nums mt-0.5">
                                  {isCaLabel
                                    ? item.periodLabel
                                    : `Tiết: ${item.periodLabel}`}
                                </p>
                                {item.timeLabel && (
                                  <p className="tabular-nums">
                                    Giờ: {item.timeLabel}
                                  </p>
                                )}
                                <p>Phòng: {s.room}</p>
                                <p>
                                  GV:{" "}
                                  <span className="font-medium text-[#0284C7]">
                                    {s.lecturer}
                                  </span>
                                </p>
                                {s.exam_date && (
                                  <p
                                    className={`tabular-nums mt-0.5 font-semibold ${
                                      s.schedule_type === "exam"
                                        ? "text-[#854D0E]"
                                        : "text-[#1E3A5F]"
                                    }`}
                                  >
                                    {s.schedule_type === "exam"
                                      ? "Ngày thi"
                                      : "Ngày học"}
                                    : {formatDisplayDate(s.exam_date)}
                                  </p>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      ) : (
                        <div className={sess.key === "morning" ? "h-16" : "h-8"} />
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {visibleCount === 0 && (
        <p className="mt-3 rounded-lg border border-dashed border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-center text-xs text-[#475569]">
          Không có lịch phù hợp trong tuần {weekDates[0].dateStr} – {weekDates[6].dateStr}.
        </p>
      )}

      {/* Legend & Period Time Guide Toggle */}
      <div className="mt-3.5 flex flex-wrap items-center justify-between gap-3 text-xs text-[#334155]">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <span className="inline-flex items-center gap-1.5">
            <span
              className="inline-block h-3.5 w-7 rounded-[2px] border border-[#CBD5E1] bg-[#EDF2F7]"
              aria-hidden="true"
            />
            Lịch học lý thuyết
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              className="inline-block h-3.5 w-7 rounded-[2px] border border-[#4D9E22] bg-[#65C431]"
              aria-hidden="true"
            />
            Lịch học thực hành
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              className="inline-block h-3.5 w-7 rounded-[2px] border border-[#EAB308] bg-[#FEF08A]"
              aria-hidden="true"
            />
            Lịch thi
          </span>
        </div>

        <button
          type="button"
          onClick={() => setShowPeriodGuide((prev) => !prev)}
          className="print:hidden inline-flex items-center gap-1 rounded-md border border-[#CBD5E1] bg-[#F8FAFC] px-2.5 py-1 text-xs font-medium text-[#1E3A5F] hover:bg-[#E9EEF5]"
        >
          <Clock className="h-3.5 w-3.5" aria-hidden="true" />
          {showPeriodGuide
            ? "Ẩn bảng giờ tiết học"
            : "Xem bảng giờ tiết học (Tiết 1–15)"}
        </button>
      </div>

      {/* Period Time Reference Table */}
      {showPeriodGuide && (
        <div className="print:hidden mt-3 overflow-x-auto rounded-lg border border-[#CBD5E1]">
          <table className="w-full min-w-[360px] border-collapse text-center text-xs">
            <thead>
              <tr className="bg-[#F8FAFC] font-bold text-[#0F172A]">
                <th className="border-b border-r border-[#CBD5E1] px-3 py-2">
                  Buổi
                </th>
                <th className="border-b border-r border-[#CBD5E1] px-3 py-2">
                  Tiết học
                </th>
                <th className="border-b border-[#CBD5E1] px-3 py-2">
                  Thời gian
                </th>
              </tr>
            </thead>
            <tbody>
              {PERIOD_TIMES.map((p, idx) => {
                const isFirstOfSession =
                  idx === 0 || PERIOD_TIMES[idx - 1].session !== p.session;
                const rowSpan =
                  p.session === "morning"
                    ? 6
                    : p.session === "afternoon"
                    ? 6
                    : 3;
                return (
                  <tr key={p.period} className="border-b border-[#E2E8F0] last:border-b-0">
                    {isFirstOfSession && (
                      <td
                        rowSpan={rowSpan}
                        className="border-r border-[#CBD5E1] bg-[#FEFCE8] px-3 py-1.5 font-semibold text-[#334155]"
                      >
                        {p.sessionLabel}
                      </td>
                    )}
                    <td className="tabular-nums border-r border-[#CBD5E1] px-3 py-1.5 font-medium text-[#0F172A]">
                      {p.period}
                    </td>
                    <td className="tabular-nums px-3 py-1.5 text-[#334155]">
                      {p.start} – {p.end}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );

  if (isExpanded) {
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-3 sm:p-6"
      >
        {content}
      </div>
    );
  }

  return content;
}
