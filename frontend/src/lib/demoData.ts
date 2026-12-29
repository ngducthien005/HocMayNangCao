import type {
  AdminStudentDTO,
  AnnouncementDTO,
  ChatMessageDTO,
  Citation,
  DashboardData,
  DocumentDTO,
  ProgramCurriculumDTO,
  RecommendedCourseDTO,
  RoadmapRecommendRequest,
  RoadmapResponse,
  ScheduleItemDTO,
  SemesterPlanDTO,
  StudentProfileDTO,
  StudentTranscriptDTO,
  TuitionDTO,
} from "./api";

export const DEMO_PROFILE: StudentProfileDTO = {
  student_id: 1,
  student_code: "21010001",
  full_name: "Nguyễn Minh Tuấn",
  class_name: "66IT3",
  cohort: "K66",
  program_id: 1,
  program_code: "CNTT-K66",
  program_name: "Công nghệ thông tin (Kỹ sư)",
  email: "21010001@st.huce.edu.vn",
  phone: "0912345678",
  advisor_name: "TS. Trần Văn Hùng",
  bank_account_masked: "VietinBank **** 4821",
};

export const DEMO_ANNOUNCEMENTS: AnnouncementDTO[] = [
  {
    id: 1,
    title: "Kế hoạch đăng ký học phần học kỳ 2 năm học 2025-2026",
    category: "Đào tạo",
    content:
      "Sinh viên kiểm tra khung CTĐT, hoàn thành học phí và đăng ký học phần từ 08:00 ngày 15/12/2025 đến 17:00 ngày 22/12/2025.",
    is_pinned: true,
    published_at: "2025-12-01T08:00:00Z",
  },
  {
    id: 2,
    title: "Thông báo xét cấp học bổng khuyến khích học tập kỳ 2025-1",
    category: "Công tác sinh viên",
    content:
      "Điều kiện xét học bổng KKHT (QĐ 1061/QĐ-ĐHXD): đăng ký tối thiểu 15 tín chỉ/kỳ, không có học phần dưới điểm C, GPA học kỳ >= 2.50 (Khá), >= 3.20 (Giỏi), >= 3.60 (Xuất sắc) kèm điểm rèn luyện tương ứng.",
    is_pinned: true,
    published_at: "2025-11-28T09:00:00Z",
  },
  {
    id: 3,
    title: "Lịch thi kết thúc học phần đợt 1 học kỳ 2025-1",
    category: "Khảo thí",
    content:
      "Sinh viên xem chi tiết phòng thi và số báo danh tại mục Học tập -> Lịch thi trước ngày thi tối thiểu 7 ngày.",
    is_pinned: false,
    published_at: "2025-11-22T10:30:00Z",
  },
  {
    id: 4,
    title: "Nhắc hoàn thành học phí học kỳ 2 năm học 2025-2026",
    category: "Tài chính",
    content:
      "Sinh viên hoàn thành học phí đúng thời hạn quy định qua cổng thanh toán trực tuyến hoặc tài khoản VietinBank liên kết.",
    is_pinned: false,
    published_at: "2025-11-18T14:00:00Z",
  },
];

export const DEMO_SCHEDULES: ScheduleItemDTO[] = [
  {
    id: 1,
    course_code: "IT2020",
    course_name: "Lập trình hướng đối tượng",
    semester: "2025-1",
    schedule_type: "class",
    day_of_week: "Thứ 2",
    period_range: "Tiết 1 - 3 (06:30 - 09:10)",
    room: "H1-302",
    lecturer: "ThS. Phạm Quang Minh",
    exam_date: null,
  },
  {
    id: 2,
    course_code: "IT2020",
    course_name: "Lập trình hướng đối tượng",
    semester: "2025-1",
    schedule_type: "exam",
    day_of_week: "Thứ 6",
    period_range: "Ca 1 (07:30 - 09:00)",
    room: "H2-204",
    lecturer: "Phòng Khảo thí",
    exam_date: "2026-01-16",
  },
];

export const DEMO_DASHBOARD: DashboardData = {
  profile: DEMO_PROFILE,
  cpa: 2.58,
  earned_credits: 10,
  total_required_credits: 150,
  in_progress_count: 1,
  failed_count: 1,
  academic_warning:
    "Bạn hiện có 1 học phần chưa đạt (IT1020 - Cấu trúc dữ liệu & Giải thuật). Nên ưu tiên đăng ký học lại.",
  announcements: DEMO_ANNOUNCEMENTS,
  upcoming_schedules: DEMO_SCHEDULES,
};

export const DEMO_GPA_HISTORY = [
  { semester: "2024-1", gpa: 3.21, credits: 7 },
  { semester: "2024-2", gpa: 1.50, credits: 6 },
  { semester: "2025-1 (Dự kiến)", gpa: 3.05, credits: 3 },
  { semester: "Mục tiêu HK2", gpa: 3.35, credits: 15 },
];

export const DEMO_TRANSCRIPT: StudentTranscriptDTO = {
  student_code: "21010001",
  full_name: "Nguyễn Minh Tuấn",
  program_id: 1,
  program_code: "CNTT-K66",
  cpa: 2.58,
  earned_credits: 10,
  total_required_credits: 150,
  passed_codes: ["IT1010", "MA1010", "MA1020"],
  failed_codes: ["IT1020"],
  in_progress_codes: ["IT2020"],
  grades: [
    {
      course_id: 1,
      course_code: "IT1010",
      course_name: "Nhập môn Lập trình",
      credits: 3,
      semester: "2024-1",
      process_score: 8.5,
      final_score: 8.0,
      total_score_10: 8.2,
      gpa_4: 3.5,
      letter_grade: "B+",
      status: "passed",
    },
    {
      course_id: 2,
      course_code: "MA1010",
      course_name: "Giải tích 1",
      credits: 4,
      semester: "2024-1",
      process_score: 7.5,
      final_score: 7.0,
      total_score_10: 7.2,
      gpa_4: 3.0,
      letter_grade: "B",
      status: "passed",
    },
    {
      course_id: 3,
      course_code: "IT1020",
      course_name: "Cấu trúc dữ liệu & Giải thuật",
      credits: 3,
      semester: "2024-2",
      process_score: 5.0,
      final_score: 3.0,
      total_score_10: 3.6,
      gpa_4: 0.0,
      letter_grade: "F",
      status: "failed",
    },
    {
      course_id: 4,
      course_code: "MA1020",
      course_name: "Đại số tuyến tính",
      credits: 3,
      semester: "2024-2",
      process_score: 8.0,
      final_score: 7.5,
      total_score_10: 7.7,
      gpa_4: 3.0,
      letter_grade: "B",
      status: "passed",
    },
    {
      course_id: 6,
      course_code: "IT2020",
      course_name: "Lập trình hướng đối tượng",
      credits: 3,
      semester: "2025-1",
      process_score: null,
      final_score: null,
      total_score_10: null,
      gpa_4: null,
      letter_grade: null,
      status: "in_progress",
    },
  ],
};

export const DEMO_CURRICULUM: ProgramCurriculumDTO = {
  id: 1,
  code: "CNTT-K66",
  name: "Công nghệ thông tin (Kỹ sư)",
  total_required_credits: 150,
  max_credits_per_term: 22,
  min_credits_per_term: 14,
  courses: [
    {
      id: 1,
      code: "IT1010",
      name: "Nhập môn Lập trình",
      credits: 3,
      recommended_semester: 1,
      is_required: true,
      category: "Cơ sở ngành",
      prerequisite_codes: [],
    },
    {
      id: 2,
      code: "MA1010",
      name: "Giải tích 1",
      credits: 4,
      recommended_semester: 1,
      is_required: true,
      category: "Đại cương",
      prerequisite_codes: [],
    },
    {
      id: 3,
      code: "IT1020",
      name: "Cấu trúc dữ liệu & Giải thuật",
      credits: 3,
      recommended_semester: 2,
      is_required: true,
      category: "Cơ sở ngành",
      prerequisite_codes: ["IT1010"],
    },
    {
      id: 4,
      code: "MA1020",
      name: "Đại số tuyến tính",
      credits: 3,
      recommended_semester: 2,
      is_required: true,
      category: "Đại cương",
      prerequisite_codes: [],
    },
    {
      id: 5,
      code: "IT2010",
      name: "Cơ sở dữ liệu",
      credits: 3,
      recommended_semester: 3,
      is_required: true,
      category: "Cơ sở ngành",
      prerequisite_codes: ["IT1020"],
    },
    {
      id: 6,
      code: "IT2020",
      name: "Lập trình hướng đối tượng",
      credits: 3,
      recommended_semester: 3,
      is_required: true,
      category: "Cơ sở ngành",
      prerequisite_codes: ["IT1010"],
    },
    {
      id: 7,
      code: "IT3010",
      name: "Công nghệ phần mềm",
      credits: 3,
      recommended_semester: 4,
      is_required: true,
      category: "Chuyên ngành",
      prerequisite_codes: ["IT2010", "IT2020"],
    },
    {
      id: 8,
      code: "IT3020",
      name: "Trí tuệ nhân tạo",
      credits: 3,
      recommended_semester: 4,
      is_required: true,
      category: "Chuyên ngành",
      prerequisite_codes: ["IT1020"],
    },
    {
      id: 9,
      code: "IT3030",
      name: "Mạng máy tính",
      credits: 3,
      recommended_semester: 4,
      is_required: true,
      category: "Chuyên ngành",
      prerequisite_codes: [],
    },
    {
      id: 10,
      code: "IT4010",
      name: "Học máy ứng dụng",
      credits: 3,
      recommended_semester: 5,
      is_required: false,
      category: "Tự chọn định hướng AI",
      prerequisite_codes: ["IT3020"],
    },
    {
      id: 11,
      code: "IT4020",
      name: "Phát triển ứng dụng Web nâng cao",
      credits: 3,
      recommended_semester: 5,
      is_required: false,
      category: "Tự chọn định hướng Web",
      prerequisite_codes: ["IT2010"],
    },
  ],
};

export const DEMO_TUITIONS: TuitionDTO[] = [
  {
    id: 1,
    semester: "2025-1",
    amount_due: 8450000,
    amount_paid: 8450000,
    status: "paid",
    due_date: "2025-10-30",
  },
  {
    id: 2,
    semester: "2025-2 (Dự kiến)",
    amount_due: 9120000,
    amount_paid: 0,
    status: "unpaid",
    due_date: "2026-01-25",
  },
];

export const DEMO_ADMIN_STUDENTS: AdminStudentDTO[] = [
  {
    id: 1,
    student_code: "21010001",
    full_name: "Nguyễn Minh Tuấn",
    class_name: "66IT3",
    cohort: "K66",
    email: "21010001@st.huce.edu.vn",
  },
  {
    id: 2,
    student_code: "21010042",
    full_name: "Trần Thị Lan Anh",
    class_name: "66IT3",
    cohort: "K66",
    email: "21010042@st.huce.edu.vn",
  },
  {
    id: 3,
    student_code: "22010118",
    full_name: "Lê Hoàng Nam",
    class_name: "67IT1",
    cohort: "K67",
    email: "22010118@st.huce.edu.vn",
  },
];

export const DEMO_KNOWLEDGE_DOCS: DocumentDTO[] = [
  {
    id: 1,
    title:
      "Quy chế đào tạo trình độ Đại học & Chuyên sâu đặc thù bậc 7 (QĐ 1486/QĐ-ĐHXDHN năm 2023)",
    source_filename: "1486_001.pdf",
    doc_type: "Quy chế đào tạo",
    status: "indexed",
    chunk_count: 78,
    created_at: "2025-11-01T08:00:00Z",
  },
  {
    id: 2,
    title:
      "Quy định về xét, cấp học bổng khuyến khích học tập (QĐ 1061/QĐ-ĐHXD ngày 25/08/2020)",
    source_filename: "QD_1061_DHXD_2020_Hoc_bong_KKHT.pdf",
    doc_type: "Công tác sinh viên",
    status: "indexed",
    chunk_count: 22,
    created_at: "2025-11-12T10:15:00Z",
  },
];

export const DEMO_LOW_QUALITY_FEEDBACK: ChatMessageDTO[] = [
  {
    id: 901,
    role: "assistant",
    content:
      "Học phí tín chỉ khối ngành Kỹ thuật Công nghệ năm học 2025-2026 áp dụng theo biểu phí ban hành của Nhà trường.",
    citations: [],
    feedback: -1,
    feedback_note: "Sinh viên cần đơn giá cụ thể mỗi tín chỉ của ngành CNTT.",
    created_at: "2025-12-02T14:20:00Z",
  },
];

export function computeDemoRoadmap(
  req: RoadmapRecommendRequest
): RoadmapResponse {
  const maxCredits = req.max_credits ?? 18;
  const focus = (req.preferred_focus || "").toLowerCase();
  const simSet = new Set(req.simulated_passed_codes);

  const passed = new Set<string>([...DEMO_TRANSCRIPT.passed_codes, ...simSet]);
  const failed = new Set<string>(
    DEMO_TRANSCRIPT.failed_codes.filter((c) => !passed.has(c))
  );
  const inProgress = new Set<string>(
    DEMO_TRANSCRIPT.in_progress_codes.filter((c) => !passed.has(c))
  );

  const blockedCourses: RoadmapResponse["blocked_courses"] = [];
  const eligible: RecommendedCourseDTO[] = [];

  for (const c of DEMO_CURRICULUM.courses) {
    if (passed.has(c.code) || inProgress.has(c.code)) continue;
    const missing = c.prerequisite_codes.filter((p) => !passed.has(p));
    if (missing.length > 0) {
      blockedCourses.push({
        code: c.code,
        name: c.name,
        missing_prerequisites: missing,
      });
      continue;
    }

    let reason = "Đúng tiến độ khung CTĐT";
    let score = 50 - c.recommended_semester * 5 + (c.is_required ? 15 : 0);

    if (failed.has(c.code)) {
      reason = "Học lại ưu tiên (nợ môn)";
      score += 100;
    } else if (
      focus &&
      (c.category.toLowerCase().includes(focus) ||
        c.name.toLowerCase().includes(focus))
    ) {
      reason = `Ưu tiên định hướng ${req.preferred_focus}`;
      score += 30;
    }

    eligible.push({
      code: c.code,
      name: c.name,
      credits: c.credits,
      recommended_semester: c.recommended_semester,
      priority_reason: `${reason}::${score}`,
    });
  }

  eligible.sort((a, b) => {
    const sa = Number(a.priority_reason.split("::")[1] || 0);
    const sb = Number(b.priority_reason.split("::")[1] || 0);
    return sb - sa;
  });

  const cleanEligible: RecommendedCourseDTO[] = eligible.map((item) => ({
    ...item,
    priority_reason: item.priority_reason.split("::")[0],
  }));

  const nextCourses: RecommendedCourseDTO[] = [];
  let usedCredits = 0;
  for (const item of cleanEligible) {
    if (usedCredits + item.credits <= maxCredits) {
      nextCourses.push(item);
      usedCredits += item.credits;
    }
  }

  // Simulate multi-semester remaining plan
  const remainingSemesters: SemesterPlanDTO[] = [];
  const simulatedAllPassed = new Set(passed);
  for (const nc of nextCourses) simulatedAllPassed.add(nc.code);

  let pool = DEMO_CURRICULUM.courses.filter(
    (c) => !simulatedAllPassed.has(c.code) && !inProgress.has(c.code)
  );
  let semIdx = 2;
  while (pool.length > 0 && semIdx <= 6) {
    const unlocked = pool.filter((c) =>
      c.prerequisite_codes.every((p) => simulatedAllPassed.has(p))
    );
    if (unlocked.length === 0) break;
    const semCourses: RecommendedCourseDTO[] = [];
    let semCredits = 0;
    for (const c of unlocked) {
      if (semCredits + c.credits <= maxCredits) {
        semCourses.push({
          code: c.code,
          name: c.name,
          credits: c.credits,
          recommended_semester: c.recommended_semester,
          priority_reason: "Mở khóa sau khi đạt môn tiên quyết",
        });
        semCredits += c.credits;
        simulatedAllPassed.add(c.code);
      }
    }
    if (semCourses.length === 0) break;
    remainingSemesters.push({
      semester_index: semIdx,
      total_credits: semCredits,
      courses: semCourses,
    });
    pool = pool.filter((c) => !simulatedAllPassed.has(c.code));
    semIdx += 1;
  }

  const explanationParts = [
    `Hệ thống Rule Engine đã kiểm tra đồ thị tiên quyết trên ${DEMO_CURRICULUM.courses.length} học phần khung ${DEMO_CURRICULUM.code}.`,
    failed.size > 0
      ? `Ưu tiên số 1 là đăng ký học lại học phần bị điểm F (${Array.from(failed).join(", ")}) để gỡ khóa chuỗi môn tiên quyết.`
      : "Bạn đã giả lập qua IT1020 nên các học phần chuyên ngành như IT2010 (Cơ sở dữ liệu) và IT3020 (Trí tuệ nhân tạo) đã được mở khóa ngay ở kỳ tới.",
    `Tổng khối lượng đề xuất kỳ tới đạt ${usedCredits}/${maxCredits} tín chỉ${req.preferred_focus ? `, ưu tiên nhánh ${req.preferred_focus}` : ""}.`,
  ];

  return {
    program_code: DEMO_CURRICULUM.code,
    cpa: DEMO_TRANSCRIPT.cpa,
    earned_credits: DEMO_TRANSCRIPT.earned_credits,
    total_required_credits: DEMO_TRANSCRIPT.total_required_credits,
    max_credits_limit: maxCredits,
    next_semester_credits: usedCredits,
    next_semester_courses: nextCourses,
    blocked_courses: blockedCourses,
    remaining_semesters: remainingSemesters,
    ai_explanation: explanationParts.join(" "),
  };
}

export function answerDemoRag(question: string): {
  answer: string;
  citations: Citation[];
  usedTools?: string[];
  disclaimer: string;
} {
  const q = question.toLowerCase();
  const disclaimer =
    "Trợ lý AI chỉ mang tính tham khảo dựa trên dữ liệu học vụ & tài liệu quy chế đã nạp. Với vấn đề học vụ hoặc học phí quan trọng, vui lòng đối chiếu với Phòng Đào tạo.";
  const isPersonal =
    q.includes("của em") ||
    q.includes("của tôi") ||
    q.includes("em đang") ||
    q.includes("em còn") ||
    q.includes("em nên") ||
    q.includes("cpa") ||
    q.includes("lịch thi") ||
    q.includes("công nợ");

  if (
    isPersonal &&
    (q.includes("lịch thi") || q.includes("lịch học") || q.includes("thời khóa biểu"))
  ) {
    return {
      answer:
        "Dựa trên dữ liệu cá nhân của bạn trên Cổng Đào tạo:\n• **Lịch học:** `IT2020` (Lập trình hướng đối tượng) — Thứ 2, Tiết 1-3 (06:45-09:15), phòng **H1-302** (ThS. Phạm Quang Minh).\n• **Lịch thi sắp tới:** `IT2020` — Thứ 6 ngày **16/01/2026**, Ca 1 (07:30-09:00), phòng **H2-204**.",
      citations: [],
      usedTools: ["Thời khóa biểu & Lịch thi"],
      disclaimer,
    };
  }

  if (
    isPersonal &&
    (q.includes("học phí") || q.includes("công nợ") || q.includes("nợ bao nhiêu"))
  ) {
    return {
      answer:
        "Tổng hợp công nợ học phí cá nhân của bạn:\n• **Học kỳ 2025-1:** 8.450.000 VNĐ — **Đã hoàn thành**.\n• **Học kỳ 2025-2 (Dự kiến):** Còn nợ **9.120.000 VNĐ** (chưa thanh toán, hạn nộp **25/01/2026**).\n• Lưu ý theo Quy chế 1486/QĐ-ĐHXDHN (Điều 19): sinh viên nộp học phí muộn sẽ không được đăng ký học tập ở học kỳ tiếp theo.",
      citations: [
        {
          document_title: "Thông báo thu học phí năm học 2025-2026",
          source_filename: "ke_hoach_thu_hoc_phi_2025_2026.pdf",
          section_ref: "Mục 2 - Thời hạn và phương thức nộp học phí",
          page_number: 2,
          excerpt:
            "Sinh viên hoàn thành học phí đúng thời hạn qua cổng thanh toán hoặc tài khoản VietinBank liên kết.",
          score: 0.89,
        },
      ],
      usedTools: ["Công nợ học phí cá nhân"],
      disclaimer,
    };
  }

  if (
    isPersonal &&
    (q.includes("lộ trình") || q.includes("kỳ tới") || q.includes("nên đăng ký"))
  ) {
    const plan = computeDemoRoadmap({
      simulated_passed_codes: DEMO_TRANSCRIPT.in_progress_codes,
      max_credits: 18,
    });
    const list = plan.next_semester_courses
      .map((c) => `• \`${c.code}\` — **${c.name}** (${c.credits} TC): ${c.priority_reason}`)
      .join("\n");
    return {
      answer: `Rule Engine đã đối chiếu bảng điểm cá nhân (CPA **${DEMO_TRANSCRIPT.cpa}**, tích lũy **${DEMO_TRANSCRIPT.earned_credits}/${DEMO_TRANSCRIPT.total_required_credits}** TC) và đề xuất **${plan.next_semester_credits} tín chỉ** cho kỳ tới:\n${list}`,
      citations: [],
      usedTools: ["Lộ trình học kỳ tới (Rule Engine)"],
      disclaimer,
    };
  }

  if (
    isPersonal &&
    (q.includes("cpa") || q.includes("bảng điểm") || q.includes("môn nợ") || q.includes("học bổng"))
  ) {
    return {
      answer:
        "Kết quả học tập cá nhân hiện tại của bạn (Ngành `CNTT-K66`):\n• **CPA tích lũy:** **2.58 / 4.00** (xếp hạng học lực Bình thường theo QĐ 1486/QĐ-ĐHXDHN).\n• **Tín chỉ tích lũy:** **10 / 150** tín chỉ (đang học `IT2020` - 3 TC).\n• **Học phần nợ (điểm F):** `IT1020` (Cấu trúc dữ liệu & Giải thuật - 3.6/10).\n• **Đối chiếu học bổng (QĐ 1061/QĐ-ĐHXD):** Hiện chưa đủ điều kiện xét học bổng KKHT (yêu cầu đăng ký tối thiểu 15 TC/kỳ, GPA kỳ ≥ 2.50 và không có môn dưới điểm C).",
      citations: [
        {
          document_title:
            "Quy định về xét, cấp học bổng khuyến khích học tập (QĐ 1061/QĐ-ĐHXD)",
          source_filename: "QD_1061_DHXD_2020_Hoc_bong_KKHT.pdf",
          section_ref: "Chương II - Điều 4, 5, 6",
          page_number: 4,
          excerpt:
            "Tối thiểu 15 tín chỉ/kỳ, không có học phần dưới điểm C; GPA học kỳ: Khá (2,50 ÷ 3,19), Giỏi (3,20 ÷ 3,59), Xuất sắc (3,60 ÷ 4,00).",
          score: 0.95,
        },
      ],
      usedTools: ["Bảng điểm & CPA cá nhân"],
      disclaimer,
    };
  }

  if (q.includes("học bổng") || q.includes("2.5") || q.includes("3.2") || q.includes("gpa")) {
    return {
      answer:
        "Theo QĐ 1061/QĐ-ĐHXD, để đủ điều kiện xét học bổng khuyến khích học tập, sinh viên cần:\n• Đăng ký học và thi tối thiểu **15 tín chỉ** trong học kỳ xét.\n• Không có học phần nào dưới mức **điểm C** và không bị kỷ luật từ khiển trách trở lên.\n• GPA học kỳ đạt từ **2.50–3.19** (loại Khá), **3.20–3.59** (loại Giỏi), hoặc **3.60–4.00** (loại Xuất sắc) kết hợp điểm rèn luyện tương ứng.",
      citations: [
        {
          document_title:
            "Quy định về xét, cấp học bổng khuyến khích học tập (QĐ 1061/QĐ-ĐHXD)",
          source_filename: "QD_1061_DHXD_2020_Hoc_bong_KKHT.pdf",
          section_ref: "Chương II - Điều 4, 5, 6",
          page_number: 4,
          excerpt:
            "Số tín chỉ học phần đăng ký học và thi trong kỳ tối thiểu 15 tín chỉ; điểm trung bình chung học tập >= 2,5 (thang điểm 4) và không có học phần nào có kết quả dưới mức điểm C.",
          score: 0.96,
        },
      ],
      disclaimer,
    };
  }

  if (
    q.includes("it1020") ||
    q.includes("học lại") ||
    q.includes("rớt") ||
    q.includes("tiên quyết") ||
    q.includes("điểm f")
  ) {
    return {
      answer:
        "Với học phần bị điểm F (ví dụ IT1020 - Cấu trúc dữ liệu & Giải thuật), sinh viên bắt buộc phải đăng ký học lại và được ưu tiên xếp lớp ở kỳ kế tiếp.\nLưu ý: IT1020 là môn tiên quyết của IT2010 (Cơ sở dữ liệu) và IT3020 (Trí tuệ nhân tạo). Bạn cần hoàn thành IT1020 trước khi hệ thống cho phép đăng ký các môn kế tiếp.",
      citations: [
        {
          document_title:
            "Quy chế đào tạo trình độ Đại học & Chuyên sâu đặc thù bậc 7 (QĐ 1486/QĐ-ĐHXDHN)",
          source_filename: "1486_001.pdf",
          section_ref: "Chương II - Điều 10",
          page_number: 8,
          excerpt:
            "Sinh viên bắt buộc phải hoàn thành học phần tiên quyết mới được đăng ký học phần tiếp theo, và được ưu tiên đăng ký học lại các học phần điểm F.",
          score: 0.92,
        },
      ],
      disclaimer,
    };
  }

  if (q.includes("tín chỉ") || q.includes("tối đa") || q.includes("tối thiểu")) {
    return {
      answer:
        "Theo Điều 10 Quy chế đào tạo tín chỉ, mỗi học kỳ chính sinh viên được đăng ký tối thiểu 14 tín chỉ và tối đa 22 tín chỉ (trừ học kỳ cuối khóa). Sinh viên nên cân đối số tín chỉ học lại và học mới để đảm bảo CPA.",
      citations: [
        {
          document_title:
            "Quy chế đào tạo trình độ Đại học & Chuyên sâu đặc thù bậc 7 (QĐ 1486/QĐ-ĐHXDHN)",
          source_filename: "1486_001.pdf",
          section_ref: "Chương II - Điều 10",
          page_number: 8,
          excerpt:
            "Mỗi học kỳ chính sinh viên được đăng ký tối thiểu 14 tín chỉ và tối đa 22 tín chỉ (trừ học kỳ cuối).",
          score: 0.9,
        },
      ],
      disclaimer,
    };
  }

  if (q.includes("học phí") || q.includes("nộp tiền") || q.includes("công nợ")) {
    return {
      answer:
        "Sinh viên kiểm tra công nợ chi tiết theo từng học kỳ tại mục Học tập -> Công nợ học phí. Học phí kỳ 2025-1 (8.450.000đ) đã hoàn thành; kỳ 2025-2 dự kiến hạn nộp vào 25/01/2026 qua tài khoản VietinBank liên kết.",
      citations: [
        {
          document_title: "Thông báo thu học phí năm học 2025-2026",
          source_filename: "ke_hoach_thu_hoc_phi_2025_2026.pdf",
          section_ref: "Mục 2 - Thời hạn và phương thức nộp học phí",
          page_number: 2,
          excerpt:
            "Sinh viên hoàn thành học phí đúng thời hạn qua cổng thanh toán hoặc tài khoản VietinBank liên kết.",
          score: 0.86,
        },
      ],
      disclaimer,
    };
  }

  return {
    answer:
      "Tôi đã tiếp nhận câu hỏi của bạn trên Cổng Sinh viên. Hệ thống RAG hiện đang sẵn sàng giải đáp về Quy chế tín chỉ (Điều 10, Điều 14), điều kiện học bổng, môn tiên quyết (IT1020 -> IT2010/IT3020), lịch thi và học phí. Bạn có thể hỏi cụ thể tên học phần hoặc quy định cần tra cứu.",
    citations: [
      {
        document_title:
          "Quy chế đào tạo trình độ Đại học & Chuyên sâu đặc thù bậc 7 (QĐ 1486/QĐ-ĐHXDHN)",
        source_filename: "1486_001.pdf",
        section_ref: "Chương I - Quy định chung",
        page_number: 1,
        excerpt:
          "Hệ thống đào tạo theo tín chỉ áp dụng cho sinh viên chính quy Trường Đại học Xây dựng.",
        score: 0.81,
      },
    ],
    disclaimer,
  };
}
