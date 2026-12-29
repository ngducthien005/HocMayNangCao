export type SessionKey = "morning" | "afternoon" | "evening";

export interface PeriodTimeEntry {
  period: number;
  session: SessionKey;
  sessionLabel: "Sáng" | "Chiều" | "Tối";
  start: string;
  end: string;
}

export const PERIOD_TIMES: readonly PeriodTimeEntry[] = [
  // Sáng (Tiết 1–6)
  { period: 1, session: "morning", sessionLabel: "Sáng", start: "06:30", end: "07:20" },
  { period: 2, session: "morning", sessionLabel: "Sáng", start: "07:25", end: "08:15" },
  { period: 3, session: "morning", sessionLabel: "Sáng", start: "08:20", end: "09:10" },
  { period: 4, session: "morning", sessionLabel: "Sáng", start: "09:20", end: "10:10" },
  { period: 5, session: "morning", sessionLabel: "Sáng", start: "10:15", end: "11:05" },
  { period: 6, session: "morning", sessionLabel: "Sáng", start: "11:10", end: "12:00" },
  // Chiều (Tiết 7–12)
  { period: 7, session: "afternoon", sessionLabel: "Chiều", start: "12:30", end: "13:20" },
  { period: 8, session: "afternoon", sessionLabel: "Chiều", start: "13:25", end: "14:15" },
  { period: 9, session: "afternoon", sessionLabel: "Chiều", start: "14:20", end: "15:10" },
  { period: 10, session: "afternoon", sessionLabel: "Chiều", start: "15:20", end: "16:10" },
  { period: 11, session: "afternoon", sessionLabel: "Chiều", start: "16:15", end: "17:05" },
  { period: 12, session: "afternoon", sessionLabel: "Chiều", start: "17:10", end: "18:00" },
  // Tối (Tiết 13–15)
  { period: 13, session: "evening", sessionLabel: "Tối", start: "18:15", end: "19:05" },
  { period: 14, session: "evening", sessionLabel: "Tối", start: "19:10", end: "20:00" },
  { period: 15, session: "evening", sessionLabel: "Tối", start: "20:05", end: "20:55" },
] as const;

export const SESSIONS: readonly { key: SessionKey; label: "Sáng" | "Chiều" | "Tối" }[] = [
  { key: "morning", label: "Sáng" },
  { key: "afternoon", label: "Chiều" },
  { key: "evening", label: "Tối" },
] as const;

export function buildPeriodRange(startPeriod: number, endPeriod: number): string {
  const safeStart = Math.max(1, Math.min(15, Math.round(startPeriod)));
  const safeEnd = Math.max(safeStart, Math.min(15, Math.round(endPeriod)));
  const startEntry = PERIOD_TIMES[safeStart - 1];
  const endEntry = PERIOD_TIMES[safeEnd - 1];
  if (safeStart === safeEnd) {
    return `Tiết ${safeStart} (${startEntry.start} - ${endEntry.end})`;
  }
  return `Tiết ${safeStart} - ${safeEnd} (${startEntry.start} - ${endEntry.end})`;
}

export const PERIOD_PRESET_GROUPS: readonly { label: string; options: readonly string[] }[] = [
  {
    label: "Sáng (Tiết 1–6)",
    options: [
      buildPeriodRange(1, 3),
      buildPeriodRange(4, 6),
      buildPeriodRange(1, 2),
      buildPeriodRange(2, 3),
      buildPeriodRange(4, 5),
      buildPeriodRange(5, 6),
      buildPeriodRange(1, 4),
      buildPeriodRange(1, 5),
      buildPeriodRange(1, 6),
    ],
  },
  {
    label: "Chiều (Tiết 7–12)",
    options: [
      buildPeriodRange(7, 9),
      buildPeriodRange(10, 12),
      buildPeriodRange(7, 8),
      buildPeriodRange(8, 9),
      buildPeriodRange(10, 11),
      buildPeriodRange(11, 12),
      buildPeriodRange(7, 10),
      buildPeriodRange(7, 12),
    ],
  },
  {
    label: "Tối (Tiết 13–15)",
    options: [
      buildPeriodRange(13, 15),
      buildPeriodRange(13, 14),
      buildPeriodRange(14, 15),
    ],
  },
  {
    label: "Ca thi",
    options: [
      "Ca 1 (07:30 - 09:00)",
      "Ca 2 (09:30 - 11:00)",
      "Ca 3 (13:00 - 14:30)",
      "Ca 4 (15:00 - 16:30)",
      "Ca 5 (18:15 - 19:45)",
    ],
  },
] as const;

export const DAY_OPTIONS: readonly string[] = [
  "Thứ 2",
  "Thứ 3",
  "Thứ 4",
  "Thứ 5",
  "Thứ 6",
  "Thứ 7",
  "Chủ nhật",
] as const;

export const SEMESTER_OPTIONS: readonly string[] = [
  "2024-1",
  "2024-2",
  "2025-1",
  "2025-2",
  "2025-3 (Hè)",
  "2026-1",
  "2026-2",
  "2026-3 (Hè)",
  "2027-1",
  "2027-2",
] as const;

export const ROOM_OPTION_GROUPS: readonly { label: string; options: readonly string[] }[] = [
  {
    label: "Nhà H1",
    options: [
      "110.H1",
      "204.H1",
      "302.H1",
      "405.H1",
      "501.H1",
      "502.H1",
      "H1-204",
      "H1-205",
      "H1-302",
      "H1-306",
      "H1-405",
    ],
  },
  {
    label: "Nhà H2",
    options: ["H2-102", "H2-204", "H2-301", "H2-402"],
  },
  {
    label: "Nhà H3",
    options: ["H3.23", "H3.41", "H3.55"],
  },
  {
    label: "Phòng máy / Thực hành",
    options: ["PM-A1", "PM-A2", "PM-B1", "PM-B2"],
  },
] as const;

export const LECTURER_OPTIONS: readonly string[] = [
  "TS. Trần Văn Hùng",
  "ThS. Phạm Quang Minh",
  "TS. Nguyễn Thu Hà",
  "ThS. Đỗ Văn Long",
  "Nguyễn Đình Quý",
  "Hoàng Đăng Hải",
  "Nguyễn Hà Dương",
  "Phòng Khảo thí",
] as const;

export interface ParsedPeriodInfo {
  session: SessionKey;
  periodLabel: string;
  timeLabel: string | null;
  startPeriod: number;
}

export function parsePeriodInfo(periodRange: string): ParsedPeriodInfo {
  const raw = (periodRange || "").trim();

  // Extract optional "(HH:mm - HH:mm)" or "(HH:mm-HH:mm)" time span
  const timeMatch = raw.match(/\((\d{1,2}:\d{2})\s*[-–]\s*(\d{1,2}:\d{2})\)/);
  const timeLabel = timeMatch
    ? `${timeMatch[1].padStart(5, "0")} - ${timeMatch[2].padStart(5, "0")}`
    : null;

  // Match "Tiết 1 - 3" or "Tiết 1-3" or "Tiết 4"
  const periodMatch = raw.match(/ti[eế]t\s*(\d{1,2})(?:\s*[-–]\s*(\d{1,2}))?/i);
  if (periodMatch) {
    const startP = Math.max(1, Math.min(15, Number(periodMatch[1])));
    const endP = periodMatch[2]
      ? Math.max(startP, Math.min(15, Number(periodMatch[2])))
      : startP;
    const session: SessionKey =
      startP <= 6 ? "morning" : startP <= 12 ? "afternoon" : "evening";
    const computedTime =
      timeLabel ?? `${PERIOD_TIMES[startP - 1].start} - ${PERIOD_TIMES[endP - 1].end}`;
    return {
      session,
      periodLabel: startP === endP ? `${startP}` : `${startP} - ${endP}`,
      timeLabel: computedTime,
      startPeriod: startP,
    };
  }

  // Match exam shift "Ca 1", "Ca 2", etc. or bare time range
  const caMatch = raw.match(/ca\s*(\d+)/i);
  const bareTimeMatch = !timeLabel ? raw.match(/(\d{1,2}:\d{2})\s*[-–]\s*(\d{1,2}:\d{2})/) : null;
  const resolvedTime =
    timeLabel ??
    (bareTimeMatch
      ? `${bareTimeMatch[1].padStart(5, "0")} - ${bareTimeMatch[2].padStart(5, "0")}`
      : null);

  let session: SessionKey = "morning";
  let startPeriod = 1;
  if (resolvedTime) {
    const startHour = Number(resolvedTime.split(":")[0]);
    if (startHour >= 18) {
      session = "evening";
      startPeriod = 13;
    } else if (startHour >= 12) {
      session = "afternoon";
      startPeriod = 7;
    } else {
      session = "morning";
      startPeriod = 1;
    }
  } else if (caMatch) {
    const caNum = Number(caMatch[1]);
    if (caNum >= 5) {
      session = "evening";
      startPeriod = 13;
    } else if (caNum >= 3) {
      session = "afternoon";
      startPeriod = 7;
    }
  }

  return {
    session,
    periodLabel: caMatch ? `Ca ${caMatch[1]}` : raw || "—",
    timeLabel: resolvedTime,
    startPeriod,
  };
}

export function normalizeDayIndex(dayOfWeek: string): number {
  const s = (dayOfWeek || "").trim().toLowerCase();
  if (s.includes("chủ nhật") || s.includes("chu nhat") || s === "cn") return 6;
  const digitMatch = s.match(/([2-7])/);
  if (digitMatch) {
    return Number(digitMatch[1]) - 2;
  }
  return 0;
}

export function dateToDayLabel(isoDate: string): string {
  const parts = isoDate.split("-");
  if (parts.length !== 3) return DAY_OPTIONS[0];
  const y = Number(parts[0]);
  const m = Number(parts[1]);
  const d = Number(parts[2]);
  if (!y || !m || !d) return DAY_OPTIONS[0];
  const dt = new Date(y, m - 1, d);
  const jsDay = dt.getDay(); // 0 = Sun, 1 = Mon, ... 6 = Sat
  const mondayIdx = jsDay === 0 ? 6 : jsDay - 1;
  return DAY_OPTIONS[mondayIdx];
}

export function formatIsoDateLocal(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function formatDisplayDate(isoDate: string): string {
  const parts = isoDate.split("-");
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export function getWeekStartMonday(date: Date): Date {
  const result = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const jsDay = result.getDay(); // 0 = Sun, 1 = Mon, ..., 6 = Sat
  const diff = jsDay === 0 ? -6 : 1 - jsDay;
  result.setDate(result.getDate() + diff);
  return result;
}

export interface WeekDateCell {
  dayIndex: number;
  dayLabel: string;
  dateStr: string; // dd/MM/yyyy
  isoDate: string; // YYYY-MM-DD
}

export function getWeekDates(monday: Date): WeekDateCell[] {
  const start = getWeekStartMonday(monday);
  return DAY_OPTIONS.map((dayLabel, idx) => {
    const dt = new Date(start.getFullYear(), start.getMonth(), start.getDate() + idx);
    const isoDate = formatIsoDateLocal(dt);
    return {
      dayIndex: idx,
      dayLabel,
      dateStr: formatDisplayDate(isoDate),
      isoDate,
    };
  });
}

export function classifyScheduleStyle(item: {
  schedule_type: string;
  course_name: string;
  room: string;
}): "theory" | "practice" | "exam" {
  if (item.schedule_type === "exam") return "exam";
  const text = `${item.course_name} ${item.room}`;
  if (/thực hành|đồ án|thí nghiệm|\bpm[-.\s]/i.test(text)) {
    return "practice";
  }
  return "theory";
}

export type TuitionStatus = "paid" | "partial" | "unpaid";

/** Tính trạng thái học phí theo số tiền phải nộp / đã nộp. */
export function computeTuitionStatus(
  amountDue: number,
  amountPaid: number
): TuitionStatus {
  if (amountPaid >= amountDue) return "paid";
  if (amountPaid <= 0) return "unpaid";
  return "partial";
}

export interface TuitionEditInput {
  amountDue: string;
  amountPaid: string;
  dueDate: string;
}

export type TuitionEditResult =
  | {
      ok: true;
      payload: {
        amount_due: number;
        amount_paid: number;
        due_date: string | null;
      };
    }
  | { ok: false; error: string };

/** Kiểm tra dữ liệu sửa học phí ở client trước khi gọi PATCH. */
export function validateTuitionEdit(input: TuitionEditInput): TuitionEditResult {
  const due = Number(input.amountDue);
  const paid = Number(input.amountPaid);
  if (input.amountDue.trim() === "" || !Number.isFinite(due) || due < 0) {
    return { ok: false, error: "Số tiền phải nộp phải là số không âm." };
  }
  if (input.amountPaid.trim() === "" || !Number.isFinite(paid) || paid < 0) {
    return { ok: false, error: "Số tiền đã nộp phải là số không âm." };
  }
  return {
    ok: true,
    payload: {
      amount_due: due,
      amount_paid: paid,
      due_date: input.dueDate ? input.dueDate : null,
    },
  };
}

export interface ScheduleEditInput {
  semester: string;
  scheduleType: "class" | "exam";
  dayOfWeek: string;
  periodRange: string;
  room: string;
  lecturer: string;
  examDate: string;
}

export type ScheduleEditResult =
  | {
      ok: true;
      payload: {
        semester: string;
        schedule_type: "class" | "exam";
        day_of_week: string;
        period_range: string;
        room: string;
        lecturer: string;
        exam_date: string | null;
      };
    }
  | { ok: false; error: string };

/** Kiểm tra và dựng payload PATCH sửa TKB / lịch thi. */
export function buildScheduleUpdatePayload(
  input: ScheduleEditInput
): ScheduleEditResult {
  const semester = input.semester.trim();
  const room = input.room.trim();
  const lecturer = input.lecturer.trim();
  const periodRange = input.periodRange.trim();
  if (!semester) return { ok: false, error: "Vui lòng chọn hoặc nhập tên kỳ học." };
  if (!room) return { ok: false, error: "Vui lòng chọn hoặc nhập phòng học." };
  if (!lecturer) {
    return { ok: false, error: "Vui lòng chọn hoặc nhập tên giảng viên." };
  }
  if (!periodRange) return { ok: false, error: "Vui lòng chọn khung giờ tiết học." };
  if (input.scheduleType === "exam" && !input.examDate) {
    return { ok: false, error: "Lịch thi bắt buộc phải chọn ngày thi." };
  }
  return {
    ok: true,
    payload: {
      semester,
      schedule_type: input.scheduleType,
      day_of_week: input.dayOfWeek,
      period_range: periodRange,
      room,
      lecturer,
      exam_date: input.scheduleType === "exam" ? input.examDate : null,
    },
  };
}
