export const API_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api/v1";

export interface AuthLoginResponse {
  access_token: string;
  token_type: string;
  username: string;
  role: "student" | "admin" | string;
}

export interface StudentProfileDTO {
  student_id: number;
  student_code: string;
  full_name: string;
  class_name: string;
  cohort: string;
  program_id: number;
  program_code: string;
  program_name: string;
  email?: string | null;
  phone?: string | null;
  advisor_name?: string | null;
  bank_account_masked?: string | null;
}

export interface UpdateProfileRequest {
  email?: string | null;
  phone?: string | null;
}

export interface GradeItemDTO {
  id?: number | null;
  course_id: number;
  course_code: string;
  course_name: string;
  credits: number;
  semester: string;
  process_score?: number | null;
  final_score?: number | null;
  total_score_10?: number | null;
  gpa_4?: number | null;
  letter_grade?: string | null;
  status: "passed" | "failed" | "in_progress" | string;
}

export interface GpaHistoryItemDTO {
  semester: string;
  gpa: number;
  credits: number;
}

export interface StudentTranscriptDTO {
  student_code: string;
  full_name: string;
  program_id: number;
  program_code: string;
  cpa: number;
  earned_credits: number;
  total_required_credits: number;
  passed_codes: string[];
  failed_codes: string[];
  in_progress_codes: string[];
  grades: GradeItemDTO[];
  gpa_history?: GpaHistoryItemDTO[];
}

export interface ScheduleItemDTO {
  id: number;
  course_code: string;
  course_name: string;
  semester: string;
  schedule_type: "class" | "exam" | string;
  day_of_week: string;
  period_range: string;
  room: string;
  lecturer: string;
  exam_date?: string | null;
}

export interface AnnouncementDTO {
  id: number;
  title: string;
  category: string;
  content: string;
  is_pinned: boolean;
  published_at: string;
}

export interface CreateAnnouncementRequest {
  title: string;
  category: string;
  content: string;
  is_pinned: boolean;
}

export interface UpdateAnnouncementRequest {
  title?: string;
  category?: string;
  content?: string;
  is_pinned?: boolean;
}

export interface TuitionDTO {
  id: number;
  semester: string;
  amount_due: number;
  amount_paid: number;
  status: "paid" | "unpaid" | "partial" | string;
  due_date?: string | null;
}

export interface DashboardData {
  profile: StudentProfileDTO;
  cpa: number;
  earned_credits: number;
  total_required_credits: number;
  in_progress_count: number;
  failed_count: number;
  academic_warning?: string | null;
  announcements: AnnouncementDTO[];
  upcoming_schedules: ScheduleItemDTO[];
  gpa_history?: GpaHistoryItemDTO[];
}

export interface CourseDTO {
  id: number;
  code: string;
  name: string;
  credits: number;
  recommended_semester: number;
  is_required: boolean;
  category: string;
  prerequisite_codes: string[];
}

export interface ProgramSummaryDTO {
  id: number;
  code: string;
  name: string;
  total_required_credits: number;
  max_credits_per_term: number;
  min_credits_per_term: number;
  course_count: number;
  student_count: number;
}

export interface CreateProgramRequest {
  code: string;
  name: string;
  total_required_credits: number;
  max_credits_per_term: number;
  min_credits_per_term: number;
}

export interface UpdateProgramRequest {
  code?: string;
  name?: string;
  total_required_credits?: number;
  max_credits_per_term?: number;
  min_credits_per_term?: number;
}

export interface ProgramCurriculumDTO {
  id: number;
  code: string;
  name: string;
  total_required_credits: number;
  max_credits_per_term: number;
  min_credits_per_term: number;
  courses: CourseDTO[];
}

export interface CreateCourseRequest {
  program_code: string;
  code: string;
  name: string;
  credits: number;
  recommended_semester: number;
  is_required: boolean;
  category: string;
}

export interface UpdateCourseRequest {
  name?: string;
  credits?: number;
  recommended_semester?: number;
  is_required?: boolean;
  category?: string;
}

export interface PrerequisiteResponse {
  course_id: number;
  course_code: string;
  prerequisite_course_id: number;
  prerequisite_code: string;
}

export interface AdminCreateStudentRequest {
  student_code: string;
  full_name: string;
  class_name: string;
  cohort: string;
  program_code?: string;
  password?: string;
  email?: string | null;
  phone?: string | null;
  advisor_name?: string | null;
  bank_account_masked?: string | null;
}

export interface AdminUpdateStudentRequest {
  full_name?: string;
  class_name?: string;
  cohort?: string;
  program_code?: string;
  email?: string | null;
  phone?: string | null;
  advisor_name?: string | null;
  bank_account_masked?: string | null;
}

export interface AdminCreateGradeRequest {
  student_code: string;
  course_code: string;
  semester: string;
  process_score?: number | null;
  final_score?: number | null;
  total_score_10?: number | null;
  status?: "passed" | "failed" | "in_progress" | null;
}

export interface AdminUpdateGradeRequest {
  process_score?: number | null;
  final_score?: number | null;
  total_score_10?: number | null;
  status?: "passed" | "failed" | "in_progress" | null;
}

export interface AdminCreateScheduleRequest {
  program_code?: string;
  course_code: string;
  semester: string;
  schedule_type: "class" | "exam";
  day_of_week: string;
  period_range: string;
  room: string;
  lecturer: string;
  exam_date?: string | null;
}

export interface AdminUpdateScheduleRequest {
  semester?: string;
  schedule_type?: "class" | "exam";
  day_of_week?: string;
  period_range?: string;
  room?: string;
  lecturer?: string;
  exam_date?: string | null;
}

export interface AdminTuitionDTO extends TuitionDTO {
  student_id: number;
  student_code: string;
  student_name: string;
}

export interface AdminCreateTuitionRequest {
  student_code: string;
  semester: string;
  amount_due: number;
  amount_paid?: number;
  due_date?: string | null;
}

export interface AdminUpdateTuitionRequest {
  amount_due?: number;
  amount_paid?: number;
  due_date?: string | null;
}

export interface RoadmapRecommendRequest {
  simulated_passed_codes: string[];
  max_credits?: number | null;
  preferred_focus?: string | null;
}

export interface RecommendedCourseDTO {
  code: string;
  name: string;
  credits: number;
  recommended_semester: number;
  priority_reason: string;
}

export interface SemesterPlanDTO {
  semester_index: number;
  total_credits: number;
  courses: RecommendedCourseDTO[];
}

export interface BlockedCourseDTO {
  code: string;
  name: string;
  missing_prerequisites: string[];
}

export interface RoadmapResponse {
  program_code: string;
  cpa: number;
  earned_credits: number;
  total_required_credits: number;
  max_credits_limit: number;
  next_semester_credits: number;
  next_semester_courses: RecommendedCourseDTO[];
  blocked_courses: BlockedCourseDTO[];
  remaining_semesters: SemesterPlanDTO[];
  ai_explanation: string;
}

export interface Citation {
  document_title: string;
  source_filename: string;
  section_ref?: string | null;
  page_number?: number | null;
  excerpt: string;
  score: number;
}

export interface AskRequest {
  question: string;
  session_id?: number | null;
}

export interface AskResponse {
  session_id: number;
  message_id: number;
  answer: string;
  citations: Citation[];
  used_tools?: string[];
  disclaimer: string;
}

export interface ChatSessionDTO {
  id: number;
  title: string;
  created_at: string;
}

export interface ChatMessageDTO {
  id: number;
  role: "user" | "assistant" | string;
  content: string;
  citations: Citation[];
  feedback?: number | null;
  feedback_note?: string | null;
  is_resolved?: boolean;
  created_at: string;
}

export interface AiProviderStatusDTO {
  provider: string;
  mode: "gemini" | "mock" | "missing_key" | string;
  ready: boolean;
  model: string;
  embed_model: string;
}

export class ApiHttpError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiHttpError";
    this.status = status;
  }
}

export interface DocumentDTO {
  id: number;
  title: string;
  source_filename: string;
  doc_type: string;
  status: string;
  chunk_count: number;
  created_at: string;
}

export interface AdminStudentDTO {
  id: number;
  student_code: string;
  full_name: string;
  class_name: string;
  cohort: string;
  program_code?: string | null;
  email?: string | null;
  phone?: string | null;
}

export function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem("portal_token");
}

export function getAuthUser(): { username: string; role: string } | null {
  if (typeof window === "undefined") return null;
  const token = localStorage.getItem("portal_token");
  const username = localStorage.getItem("portal_username");
  const role = localStorage.getItem("portal_role");
  if (!token || token === "demo-local-token" || !username) return null;
  return { username, role: role || "student" };
}

export const AUTH_CHANGED_EVENT = "portal-auth-changed";

export function setAuthSession(token: string, username: string, role: string): void {
  if (typeof window === "undefined") return;
  localStorage.setItem("portal_token", token);
  localStorage.setItem("portal_username", username);
  localStorage.setItem("portal_role", role);
  window.dispatchEvent(new Event(AUTH_CHANGED_EVENT));
}

export function clearAuthSession(): void {
  if (typeof window === "undefined") return;
  localStorage.removeItem("portal_token");
  localStorage.removeItem("portal_username");
  localStorage.removeItem("portal_role");
  window.dispatchEvent(new Event(AUTH_CHANGED_EVENT));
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
    if (res.status === 401 && token && token !== "demo-local-token") {
      clearAuthSession();
    }
    const errText = await res.text();
    let message = errText || `HTTP ${res.status}`;
    try {
      const parsed = JSON.parse(errText) as { detail?: string };
      if (parsed && typeof parsed.detail === "string") {
        message = parsed.detail;
      }
    } catch {
      // keep raw error text
    }
    throw new ApiHttpError(message, res.status);
  }
  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

export async function login(
  username: string,
  password: string
): Promise<AuthLoginResponse> {
  return apiFetch<AuthLoginResponse>("/auth/login", {
    method: "POST",
    body: JSON.stringify({ username, password }),
  });
}

export interface CurrentUserDTO {
  user_id: number;
  username: string;
  role: string;
}

export function fetchMe(): Promise<CurrentUserDTO> {
  return apiFetch<CurrentUserDTO>("/auth/me");
}

export function changePassword(
  oldPassword: string,
  newPassword: string
): Promise<{ message: string }> {
  return apiFetch<{ message: string }>("/auth/change-password", {
    method: "POST",
    body: JSON.stringify({ old_password: oldPassword, new_password: newPassword }),
  });
}

export function fetchDashboard(): Promise<DashboardData> {
  return apiFetch<DashboardData>("/portal/dashboard");
}

export function fetchProfile(): Promise<StudentProfileDTO> {
  return apiFetch<StudentProfileDTO>("/portal/profile");
}

export function updateProfile(payload: UpdateProfileRequest): Promise<StudentProfileDTO> {
  return apiFetch<StudentProfileDTO>("/portal/profile", {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export function fetchTranscript(): Promise<StudentTranscriptDTO> {
  return apiFetch<StudentTranscriptDTO>("/portal/transcript");
}

export function fetchSchedules(): Promise<ScheduleItemDTO[]> {
  return apiFetch<ScheduleItemDTO[]>("/portal/schedules");
}

export function fetchTuitions(): Promise<TuitionDTO[]> {
  return apiFetch<TuitionDTO[]>("/portal/tuitions");
}

export function fetchAnnouncements(): Promise<AnnouncementDTO[]> {
  return apiFetch<AnnouncementDTO[]>("/portal/announcements");
}

export function createAnnouncement(
  payload: CreateAnnouncementRequest
): Promise<AnnouncementDTO> {
  return apiFetch<AnnouncementDTO>("/portal/announcements", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function updateAnnouncement(
  announcementId: number,
  payload: UpdateAnnouncementRequest
): Promise<AnnouncementDTO> {
  return apiFetch<AnnouncementDTO>(`/portal/announcements/${announcementId}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export function deleteAnnouncement(announcementId: number): Promise<void> {
  return apiFetch<void>(`/portal/announcements/${announcementId}`, {
    method: "DELETE",
  });
}

export function fetchAdminStudents(): Promise<AdminStudentDTO[]> {
  return apiFetch<AdminStudentDTO[]>("/portal/admin/students");
}

export function createAdminStudent(
  payload: AdminCreateStudentRequest
): Promise<AdminStudentDTO> {
  return apiFetch<AdminStudentDTO>("/portal/admin/students", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function updateAdminStudent(
  studentId: number,
  payload: AdminUpdateStudentRequest
): Promise<AdminStudentDTO> {
  return apiFetch<AdminStudentDTO>(`/portal/admin/students/${studentId}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export function deleteAdminStudent(studentId: number): Promise<void> {
  return apiFetch<void>(`/portal/admin/students/${studentId}`, {
    method: "DELETE",
  });
}

export function fetchAdminStudentTranscript(
  studentCode: string
): Promise<StudentTranscriptDTO> {
  return apiFetch<StudentTranscriptDTO>(
    `/portal/admin/students/${encodeURIComponent(studentCode)}/transcript`
  );
}

export function createAdminGrade(
  payload: AdminCreateGradeRequest
): Promise<GradeItemDTO> {
  return apiFetch<GradeItemDTO>("/portal/admin/grades", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function updateAdminGrade(
  gradeId: number,
  payload: AdminUpdateGradeRequest
): Promise<GradeItemDTO> {
  return apiFetch<GradeItemDTO>(`/portal/admin/grades/${gradeId}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export function deleteAdminGrade(gradeId: number): Promise<void> {
  return apiFetch<void>(`/portal/admin/grades/${gradeId}`, {
    method: "DELETE",
  });
}

export function fetchAdminSchedules(programCode?: string): Promise<ScheduleItemDTO[]> {
  const qs = programCode
    ? `?program_code=${encodeURIComponent(programCode)}`
    : "";
  return apiFetch<ScheduleItemDTO[]>(`/portal/admin/schedules${qs}`);
}

export function createAdminSchedule(
  payload: AdminCreateScheduleRequest
): Promise<ScheduleItemDTO> {
  return apiFetch<ScheduleItemDTO>("/portal/admin/schedules", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function updateAdminSchedule(
  scheduleId: number,
  payload: AdminUpdateScheduleRequest
): Promise<ScheduleItemDTO> {
  return apiFetch<ScheduleItemDTO>(`/portal/admin/schedules/${scheduleId}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export function deleteAdminSchedule(scheduleId: number): Promise<void> {
  return apiFetch<void>(`/portal/admin/schedules/${scheduleId}`, {
    method: "DELETE",
  });
}

export function fetchAdminTuitions(): Promise<AdminTuitionDTO[]> {
  return apiFetch<AdminTuitionDTO[]>("/portal/admin/tuitions");
}

export function createAdminTuition(
  payload: AdminCreateTuitionRequest
): Promise<AdminTuitionDTO> {
  return apiFetch<AdminTuitionDTO>("/portal/admin/tuitions", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function updateAdminTuition(
  tuitionId: number,
  payload: AdminUpdateTuitionRequest
): Promise<AdminTuitionDTO> {
  return apiFetch<AdminTuitionDTO>(`/portal/admin/tuitions/${tuitionId}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export function fetchPrograms(): Promise<ProgramSummaryDTO[]> {
  return apiFetch<ProgramSummaryDTO[]>("/curriculum/programs");
}

export function createProgram(
  payload: CreateProgramRequest
): Promise<ProgramSummaryDTO> {
  return apiFetch<ProgramSummaryDTO>("/curriculum/programs", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function updateProgram(
  programId: number,
  payload: UpdateProgramRequest
): Promise<ProgramSummaryDTO> {
  return apiFetch<ProgramSummaryDTO>(`/curriculum/programs/${programId}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export function deleteProgram(programId: number): Promise<void> {
  return apiFetch<void>(`/curriculum/programs/${programId}`, {
    method: "DELETE",
  });
}

export function fetchCurriculum(
  programCode = "CNTT-K66"
): Promise<ProgramCurriculumDTO> {
  return apiFetch<ProgramCurriculumDTO>(`/curriculum/${encodeURIComponent(programCode)}`);
}

export function createCourse(payload: CreateCourseRequest): Promise<CourseDTO> {
  return apiFetch<CourseDTO>("/curriculum/courses", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function updateCourse(
  courseId: number,
  payload: UpdateCourseRequest
): Promise<CourseDTO> {
  return apiFetch<CourseDTO>(`/curriculum/courses/${courseId}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export function deleteCourse(courseId: number): Promise<void> {
  return apiFetch<void>(`/curriculum/courses/${courseId}`, {
    method: "DELETE",
  });
}

export function addPrerequisite(
  courseCode: string,
  prerequisiteCode: string,
  programCode?: string
): Promise<PrerequisiteResponse> {
  return apiFetch<PrerequisiteResponse>("/curriculum/prerequisites", {
    method: "POST",
    body: JSON.stringify({
      ...(programCode ? { program_code: programCode } : {}),
      course_code: courseCode,
      prerequisite_code: prerequisiteCode,
    }),
  });
}

export function removePrerequisite(
  courseCode: string,
  prerequisiteCode: string,
  programCode?: string
): Promise<void> {
  const params: Record<string, string> = {
    course_code: courseCode,
    prerequisite_code: prerequisiteCode,
  };
  if (programCode) {
    params.program_code = programCode;
  }
  const qs = new URLSearchParams(params).toString();
  return apiFetch<void>(`/curriculum/prerequisites?${qs}`, {
    method: "DELETE",
  });
}

export function recommendRoadmap(
  payload: RoadmapRecommendRequest
): Promise<RoadmapResponse> {
  return apiFetch<RoadmapResponse>("/roadmap/recommend", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function fetchRagStatus(): Promise<AiProviderStatusDTO> {
  return apiFetch<AiProviderStatusDTO>("/rag/status");
}

export function askRag(
  question: string,
  sessionId?: number | null
): Promise<AskResponse> {
  return apiFetch<AskResponse>("/rag/ask", {
    method: "POST",
    body: JSON.stringify({ question, session_id: sessionId ?? null }),
  });
}

export interface StreamRagHandlers {
  onMeta?: (data: { session_id: number; citations: Citation[] }) => void;
  onTool?: (data: { name: string; label: string }) => void;
  onToken?: (text: string) => void;
  onDone?: (data: {
    message_id: number;
    citations?: Citation[];
    used_tools?: string[];
  }) => void;
}

export function processSseEventBlock(
  block: string,
  handlers: StreamRagHandlers
): void {
  const lines = block.split(/\r?\n/);
  for (const line of lines) {
    if (!line.startsWith("data:")) continue;
    const rawJson = line.slice(5).trim();
    if (!rawJson || rawJson === "[DONE]") continue;
    const evt = JSON.parse(rawJson) as {
      type?: string;
      session_id?: number;
      citations?: Citation[];
      used_tools?: string[];
      name?: string;
      label?: string;
      text?: string;
      message_id?: number;
      detail?: string;
      status_code?: number;
    };
    if (evt.type === "meta" && typeof evt.session_id === "number") {
      handlers.onMeta?.({
        session_id: evt.session_id,
        citations: evt.citations || [],
      });
    } else if (evt.type === "tool" && typeof evt.name === "string") {
      handlers.onTool?.({
        name: evt.name,
        label: evt.label || evt.name,
      });
    } else if (evt.type === "token" && typeof evt.text === "string") {
      handlers.onToken?.(evt.text);
    } else if (evt.type === "done" && typeof evt.message_id === "number") {
      handlers.onDone?.({
        message_id: evt.message_id,
        citations: evt.citations,
        used_tools: evt.used_tools,
      });
    } else if (evt.type === "error") {
      throw new ApiHttpError(
        evt.detail || "Lỗi khi nhận luồng phản hồi từ mô hình AI.",
        evt.status_code || 502
      );
    }
  }
}

export async function streamAskRag(
  question: string,
  sessionId: number | null | undefined,
  handlers: StreamRagHandlers,
  signal?: AbortSignal
): Promise<void> {
  const token = getToken();
  if (!token || token === "demo-local-token") {
    throw new TypeError("DEMO_LOCAL_TOKEN");
  }

  const headers = new Headers({
    "Content-Type": "application/json",
    Accept: "text/event-stream",
  });
  headers.set("Authorization", `Bearer ${token}`);

  const res = await fetch(`${API_URL}/rag/ask/stream`, {
    method: "POST",
    headers,
    body: JSON.stringify({ question, session_id: sessionId ?? null }),
    signal,
  });

  if (!res.ok) {
    if (res.status === 401) {
      clearAuthSession();
      throw new ApiHttpError(
        "Phiên đăng nhập đã hết hạn hoặc không hợp lệ. Vui lòng đăng nhập lại hoặc hỏi tiếp ở chế độ Demo.",
        401
      );
    }
    const errText = await res.text();
    let message = errText || `HTTP ${res.status}`;
    try {
      const parsed = JSON.parse(errText) as { detail?: string };
      if (parsed && typeof parsed.detail === "string") {
        message = parsed.detail;
      }
    } catch {
      // keep raw text
    }
    throw new ApiHttpError(message, res.status);
  }

  if (!res.body) {
    const fallback = await askRag(question, sessionId);
    handlers.onMeta?.({
      session_id: fallback.session_id,
      citations: fallback.citations,
    });
    handlers.onToken?.(fallback.answer);
    handlers.onDone?.({ message_id: fallback.message_id });
    return;
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder("utf-8");
  let buffer = "";

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const parts = buffer.split(/\r?\n\r?\n/);
    buffer = parts.pop() || "";
    for (const part of parts) {
      if (part.trim()) {
        processSseEventBlock(part, handlers);
      }
    }
  }
  buffer += decoder.decode();
  if (buffer.trim()) {
    processSseEventBlock(buffer, handlers);
  }
}

export function listRagSessions(): Promise<ChatSessionDTO[]> {
  return apiFetch<ChatSessionDTO[]>("/rag/sessions");
}

export function listRagMessages(sessionId: number): Promise<ChatMessageDTO[]> {
  return apiFetch<ChatMessageDTO[]>(`/rag/sessions/${sessionId}/messages`);
}

export function deleteRagSession(sessionId: number): Promise<void> {
  return apiFetch<void>(`/rag/sessions/${sessionId}`, {
    method: "DELETE",
  });
}

export function submitRagFeedback(
  messageId: number,
  feedback: 1 | -1,
  note?: string
): Promise<{ status: string }> {
  return apiFetch<{ status: string }>(`/rag/messages/${messageId}/feedback`, {
    method: "POST",
    body: JSON.stringify({ feedback, note: note ?? null }),
  });
}

export function listLowQualityFeedback(): Promise<ChatMessageDTO[]> {
  return apiFetch<ChatMessageDTO[]>("/rag/admin/feedback/low-quality");
}

export function resolveLowQualityFeedback(
  messageId: number,
  isResolved = true
): Promise<ChatMessageDTO> {
  return apiFetch<ChatMessageDTO>(
    `/rag/admin/feedback/${messageId}/resolve`,
    {
      method: "PATCH",
      body: JSON.stringify({ is_resolved: isResolved }),
    }
  );
}

export function listKnowledgeDocuments(): Promise<DocumentDTO[]> {
  return apiFetch<DocumentDTO[]>("/knowledge/documents");
}

export function uploadKnowledgeDocument(
  file: File,
  title: string,
  docType: string
): Promise<DocumentDTO> {
  const formData = new FormData();
  formData.append("file", file);
  formData.append("title", title);
  formData.append("doc_type", docType);
  return apiFetch<DocumentDTO>("/knowledge/documents", {
    method: "POST",
    body: formData,
  });
}

export function deleteKnowledgeDocument(documentId: number): Promise<void> {
  return apiFetch<void>(`/knowledge/documents/${documentId}`, {
    method: "DELETE",
  });
}
