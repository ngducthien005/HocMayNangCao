export const API_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api/v1";

export interface Citation {
  document_title: string;
  source_filename: string;
  section_ref?: string;
  page_number?: number;
  excerpt: string;
  score: number;
}

export interface DashboardData {
  profile: {
    student_code: string;
    full_name: string;
    class_name: string;
    cohort: string;
    program_code: string;
    program_name: string;
    email?: string;
    phone?: string;
    advisor_name?: string;
    bank_account_masked?: string;
  };
  cpa: number;
  earned_credits: number;
  total_required_credits: number;
  in_progress_count: number;
  failed_count: number;
  academic_warning?: string;
  announcements: Array<{
    id: number;
    title: string;
    category: string;
    content: string;
    is_pinned: boolean;
    published_at: string;
  }>;
  upcoming_schedules: Array<{
    id: number;
    course_code: string;
    course_name: string;
    schedule_type: string;
    day_of_week: string;
    period_range: string;
    room: string;
    lecturer: string;
    exam_date?: string;
  }>;
}

export const DEMO_DASHBOARD: DashboardData = {
  profile: {
    student_code: "21010001",
    full_name: "Nguyễn Minh Tuấn",
    class_name: "66IT3",
    cohort: "K66",
    program_code: "CNTT-K66",
    program_name: "Công nghệ thông tin (Kỹ sư)",
    email: "21010001@st.huce.edu.vn",
    phone: "0912345678",
    advisor_name: "TS. Trần Văn Hùng",
    bank_account_masked: "VietinBank **** 4821",
  },
  cpa: 2.58,
  earned_credits: 10,
  total_required_credits: 150,
  in_progress_count: 1,
  failed_count: 1,
  academic_warning:
    "Bạn hiện có 1 học phần chưa đạt (IT1020 - Cấu trúc dữ liệu & Giải thuật). Nên ưu tiên đăng ký học lại.",
  announcements: [
    {
      id: 1,
      title: "Kế hoạch đăng ký học phần học kỳ 2 năm học 2025-2026",
      category: "Đào tạo",
      content:
        "Sinh viên kiểm tra khung CTĐT, hoàn thành học phí và đăng ký học phần từ 08:00 ngày 15/12/2025.",
      is_pinned: true,
      published_at: "2025-12-01T08:00:00Z",
    },
    {
      id: 2,
      title: "Thông báo xét cấp học bổng khuyến khích học tập kỳ 2025-1",
      category: "Công tác sinh viên",
      content:
        "Điều kiện xét học bổng: đạt tối thiểu 15 tín chỉ/kỳ, GPA >= 3.2 (Khá) hoặc >= 3.6 (Giỏi).",
      is_pinned: true,
      published_at: "2025-11-28T09:00:00Z",
    },
  ],
  upcoming_schedules: [
    {
      id: 1,
      course_code: "IT2020",
      course_name: "Lập trình hướng đối tượng",
      schedule_type: "class",
      day_of_week: "Thứ 2",
      period_range: "Tiết 1-3 (06:45-09:15)",
      room: "H1-302",
      lecturer: "ThS. Phạm Quang Minh",
    },
    {
      id: 2,
      course_code: "IT2020",
      course_name: "Lập trình hướng đối tượng",
      schedule_type: "exam",
      day_of_week: "Thứ 6",
      period_range: "Ca 1 (07:30-09:00)",
      room: "H2-204",
      lecturer: "Phòng Khảo thí",
      exam_date: "2026-01-16",
    },
  ],
};

export function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem("portal_token");
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const token = getToken();
  const headers = new Headers(options.headers || {});
  if (!(options.body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }
  const res = await fetch(`${API_URL}${path}`, { ...options, headers });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(errText || `HTTP ${res.status}`);
  }
  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}
