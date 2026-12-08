"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  BookPlus,
  CheckCircle2,
  Database,
  FileText,
  Megaphone,
  Search,
  ThumbsDown,
  Trash2,
  Upload,
  Users,
} from "lucide-react";
import {
  createAnnouncement,
  createCourse,
  deleteKnowledgeDocument,
  fetchAdminStudents,
  listKnowledgeDocuments,
  listLowQualityFeedback,
  uploadKnowledgeDocument,
  type AdminStudentDTO,
  type ChatMessageDTO,
  type DocumentDTO,
} from "@/lib/api";
import {
  DEMO_ADMIN_STUDENTS,
  DEMO_KNOWLEDGE_DOCS,
  DEMO_LOW_QUALITY_FEEDBACK,
} from "@/lib/demoData";
import { useAiChat } from "@/components/AiChatContext";

type AdminTab = "knowledge" | "feedback" | "portal";

export default function AdminPage() {
  const { lowQualityDemoLogs } = useAiChat();
  const [tab, setTab] = useState<AdminTab>("knowledge");
  const [isDemo, setIsDemo] = useState(true);

  // FR5 Knowledge state
  const [docs, setDocs] = useState<DocumentDTO[]>(DEMO_KNOWLEDGE_DOCS);
  const [docTitle, setDocTitle] = useState("");
  const [docType, setDocType] = useState("Quy chế đào tạo");
  const [docFile, setDocFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);

  // FR6 Feedback state
  const [feedbackList, setFeedbackList] = useState<ChatMessageDTO[]>(
    DEMO_LOW_QUALITY_FEEDBACK
  );
  const [resolvedIds, setResolvedIds] = useState<number[]>([]);

  // FR9 Portal admin state
  const [students, setStudents] =
    useState<AdminStudentDTO[]>(DEMO_ADMIN_STUDENTS);
  const [studentQuery, setStudentQuery] = useState("");
  const [annTitle, setAnnTitle] = useState("");
  const [annCategory, setAnnCategory] = useState("Đào tạo");
  const [annContent, setAnnContent] = useState("");
  const [annPinned, setAnnPinned] = useState(true);

  const [courseCode, setCourseCode] = useState("");
  const [courseName, setCourseName] = useState("");
  const [courseCredits, setCourseCredits] = useState(3);
  const [courseSemester, setCourseSemester] = useState(5);
  const [courseCategory, setCourseCategory] = useState("Chuyên ngành");

  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    Promise.allSettled([
      listKnowledgeDocuments(),
      listLowQualityFeedback(),
      fetchAdminStudents(),
    ]).then(([dRes, fRes, sRes]) => {
      let anyLive = false;
      if (dRes.status === "fulfilled") {
        setDocs(dRes.value);
        anyLive = true;
      }
      if (fRes.status === "fulfilled") {
        setFeedbackList(fRes.value);
        anyLive = true;
      }
      if (sRes.status === "fulfilled") {
        setStudents(sRes.value);
        anyLive = true;
      }
      setIsDemo(!anyLive);
    });
  }, []);

  const mergedFeedback = useMemo(() => {
    const existingIds = new Set(feedbackList.map((f) => f.id));
    const extras = lowQualityDemoLogs.filter((l) => !existingIds.has(l.id));
    return [...extras, ...feedbackList];
  }, [feedbackList, lowQualityDemoLogs]);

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

  async function handleUploadDoc(e: React.FormEvent) {
    e.preventDefault();
    if (!docTitle.trim() || !docFile) return;
    setUploading(true);
    setToast(null);
    try {
      const created = await uploadKnowledgeDocument(
        docFile,
        docTitle.trim(),
        docType
      );
      setDocs((prev) => [created, ...prev]);
      setToast(`Đã nạp và lập chỉ mục tài liệu "${created.title}".`);
    } catch {
      const demoDoc: DocumentDTO = {
        id: Date.now(),
        title: docTitle.trim(),
        source_filename: docFile.name,
        doc_type: docType,
        status: "indexed",
        chunk_count: 4,
        created_at: new Date().toISOString(),
      };
      setDocs((prev) => [demoDoc, ...prev]);
      setToast(`Đã thêm tài liệu "${demoDoc.title}" vào danh mục Demo.`);
    } finally {
      setDocTitle("");
      setDocFile(null);
      setUploading(false);
    }
  }

  async function handleDeleteDoc(id: number) {
    try {
      await deleteKnowledgeDocument(id);
    } catch {
      // fallback demo delete
    }
    setDocs((prev) => prev.filter((d) => d.id !== id));
    setToast("Đã xóa tài liệu khỏi kho tri thức RAG.");
  }

  async function handlePublishAnnouncement(e: React.FormEvent) {
    e.preventDefault();
    if (!annTitle.trim() || !annContent.trim()) return;
    try {
      await createAnnouncement({
        title: annTitle.trim(),
        category: annCategory,
        content: annContent.trim(),
        is_pinned: annPinned,
      });
      setToast("Đã đăng thông báo mới lên Cổng Sinh viên.");
    } catch {
      setToast("Đã mô phỏng đăng thông báo thành công (Chế độ Demo).");
    }
    setAnnTitle("");
    setAnnContent("");
  }

  async function handleCreateCourse(e: React.FormEvent) {
    e.preventDefault();
    if (!courseCode.trim() || !courseName.trim()) return;
    try {
      await createCourse({
        program_code: "CNTT-K66",
        code: courseCode.trim().toUpperCase(),
        name: courseName.trim(),
        credits: courseCredits,
        recommended_semester: courseSemester,
        is_required: true,
        category: courseCategory,
      });
      setToast(`Đã thêm học phần ${courseCode.toUpperCase()} vào CTĐT CNTT-K66.`);
    } catch {
      setToast(
        `Đã mô phỏng thêm học phần ${courseCode.toUpperCase()} (Chế độ Demo).`
      );
    }
    setCourseCode("");
    setCourseName("");
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#0F172A]">
            Quản trị Đào tạo &amp; Tri thức AI (FR5, FR6, FR9)
          </h1>
          <p className="text-sm text-[#475569]">
            Nạp tài liệu quy chế cho RAG, giám sát chất lượng trả lời AI và
            quản lý danh mục sinh viên/thông báo
          </p>
        </div>
        {isDemo && (
          <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-medium text-[#A16207]">
            Chế độ Demo cục bộ (Cần quyền admin khi nối Backend)
          </span>
        )}
      </div>

      {toast && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-[#15803D]">
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{toast}</span>
        </div>
      )}

      {/* Admin Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-[#CBD5E1] pb-3">
        {[
          { id: "knowledge", label: "Kho tài liệu RAG (FR5)", icon: Database },
          {
            id: "feedback",
            label: `Phản hồi AI kém (${mergedFeedback.length})`,
            icon: ThumbsDown,
          },
          { id: "portal", label: "Sinh viên & Đào tạo (FR9)", icon: Users },
        ].map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id as AdminTab)}
              className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-semibold transition-colors duration-150 ${
                active
                  ? "bg-[#1E3A5F] text-white"
                  : "border border-[#CBD5E1] bg-white text-[#475569] hover:bg-[#E9EEF5]"
              }`}
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: FR5 KNOWLEDGE */}
      {tab === "knowledge" && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <form
            onSubmit={handleUploadDoc}
            className="space-y-4 rounded-xl border border-[#CBD5E1] bg-white p-5 lg:col-span-5"
          >
            <div className="flex items-center gap-2">
              <Upload className="h-4 w-4 text-[#1E3A5F]" aria-hidden="true" />
              <h2 className="text-base font-bold text-[#0F172A]">
                Nạp tài liệu mới vào Vector Store
              </h2>
            </div>

            <div>
              <label
                htmlFor="docTitle"
                className="block text-xs font-semibold text-[#0F172A]"
              >
                Tiêu đề tài liệu
              </label>
              <input
                id="docTitle"
                type="text"
                required
                value={docTitle}
                onChange={(e) => setDocTitle(e.target.value)}
                placeholder="VD: Quy chế đào tạo đại học tín chỉ 2026"
                className="mt-1.5 w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-sm text-[#0F172A] focus:border-[#2563EB] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="docType"
                className="block text-xs font-semibold text-[#0F172A]"
              >
                Phân loại văn bản
              </label>
              <select
                id="docType"
                value={docType}
                onChange={(e) => setDocType(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-sm text-[#0F172A]"
              >
                <option value="Quy chế đào tạo">Quy chế đào tạo</option>
                <option value="Công tác sinh viên">Công tác sinh viên</option>
                <option value="Tài chính - Học phí">Tài chính - Học phí</option>
                <option value="Khung chương trình">Khung chương trình</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="docFile"
                className="block text-xs font-semibold text-[#0F172A]"
              >
                Chọn tệp (.pdf, .docx, .txt)
              </label>
              <input
                id="docFile"
                type="file"
                accept=".pdf,.docx,.txt"
                required
                onChange={(e) => setDocFile(e.target.files?.[0] || null)}
                className="mt-1.5 w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] p-2 text-xs text-[#475569]"
              />
            </div>

            <button
              type="submit"
              disabled={uploading || !docTitle.trim() || !docFile}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#1E3A5F] px-4 py-2.5 text-sm font-semibold text-white transition-colors duration-150 hover:bg-[#162B47] disabled:opacity-50"
            >
              <Upload className="h-4 w-4" aria-hidden="true" />
              <span>{uploading ? "Đang phân mảnh & nhúng..." : "Tải lên & Lập chỉ mục"}</span>
            </button>
          </form>

          <section className="rounded-xl border border-[#CBD5E1] bg-white p-5 lg:col-span-7">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-[#0F172A]">
                Danh sách tài liệu đã nạp ({docs.length})
              </h2>
            </div>

            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[540px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-[#CBD5E1] text-xs font-semibold uppercase text-[#475569]">
                    <th className="py-2 pr-3">Tài liệu</th>
                    <th className="py-2 pr-3">Loại</th>
                    <th className="py-2 pr-3 text-center">Chunks</th>
                    <th className="py-2 pr-3">Trạng thái</th>
                    <th className="py-2 text-right">Xóa</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {docs.map((d) => (
                    <tr key={d.id}>
                      <td className="py-2.5 pr-3">
                        <div className="flex items-start gap-2">
                          <FileText
                            className="mt-0.5 h-4 w-4 shrink-0 text-[#1E3A5F]"
                            aria-hidden="true"
                          />
                          <div>
                            <p className="font-semibold text-[#0F172A]">
                              {d.title}
                            </p>
                            <p className="font-mono-code text-xs text-[#475569]">
                              {d.source_filename}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="py-2.5 pr-3 text-xs text-[#475569]">
                        {d.doc_type}
                      </td>
                      <td className="tabular-nums py-2.5 pr-3 text-center font-semibold">
                        {d.chunk_count}
                      </td>
                      <td className="py-2.5 pr-3">
                        <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-[#15803D]">
                          {d.status}
                        </span>
                      </td>
                      <td className="py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => void handleDeleteDoc(d.id)}
                          aria-label={`Xóa tài liệu ${d.title}`}
                          className="rounded-md p-1.5 text-[#475569] hover:bg-red-50 hover:text-[#DC2626]"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* TAB 2: FR6 LOW-QUALITY FEEDBACK */}
      {tab === "feedback" && (
        <section className="rounded-xl border border-[#CBD5E1] bg-white p-5">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-[#A16207]" aria-hidden="true" />
            <h2 className="text-base font-bold text-[#0F172A]">
              Câu trả lời AI bị đánh dấu chưa chính xác (FR6)
            </h2>
          </div>

          <div className="mt-4 space-y-3">
            {mergedFeedback.map((item) => {
              const resolved = resolvedIds.includes(item.id);
              return (
                <div
                  key={item.id}
                  className="rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="rounded-full bg-red-50 px-2.5 py-0.5 text-xs font-semibold text-[#DC2626]">
                      Feedback: Không hài lòng (-1)
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setResolvedIds((prev) =>
                          prev.includes(item.id) ? prev : [...prev, item.id]
                        )
                      }
                      className={`rounded-lg px-3 py-1 text-xs font-semibold ${
                        resolved
                          ? "bg-emerald-50 text-[#15803D]"
                          : "border border-[#CBD5E1] bg-white text-[#1E3A5F] hover:bg-[#E9EEF5]"
                      }`}
                    >
                      {resolved ? "Đã rà soát" : "Đánh dấu đã rà soát"}
                    </button>
                  </div>
                  <p className="mt-2.5 text-sm text-[#0F172A]">
                    {item.content}
                  </p>
                  {item.feedback_note && (
                    <p className="mt-2 text-xs text-[#475569]">
                      <strong>Ghi chú:</strong> {item.feedback_note}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* TAB 3: FR9 STUDENTS, ANNOUNCEMENTS, COURSES */}
      {tab === "portal" && (
        <div className="space-y-6">
          {/* Student Directory */}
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
              <table className="w-full min-w-[540px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-[#CBD5E1] text-xs font-semibold uppercase text-[#475569]">
                    <th className="py-2 pr-4">MSSV</th>
                    <th className="py-2 pr-4">Họ và tên</th>
                    <th className="py-2 pr-4">Lớp</th>
                    <th className="py-2 pr-4">Khóa</th>
                    <th className="py-2">Email</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredStudents.map((s) => (
                    <tr key={s.id}>
                      <td className="font-mono-code py-2.5 pr-4 text-xs font-semibold text-[#1E3A5F]">
                        {s.student_code}
                      </td>
                      <td className="py-2.5 pr-4 font-medium text-[#0F172A]">
                        {s.full_name}
                      </td>
                      <td className="py-2.5 pr-4 text-xs">{s.class_name}</td>
                      <td className="py-2.5 pr-4 text-xs">{s.cohort}</td>
                      <td className="py-2.5 text-xs text-[#475569]">
                        {s.email || "-"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {/* Publish Announcement */}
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

            {/* Add Course */}
            <form
              onSubmit={handleCreateCourse}
              className="space-y-3 rounded-xl border border-[#CBD5E1] bg-white p-5"
            >
              <div className="flex items-center gap-2">
                <BookPlus className="h-4 w-4 text-[#1E3A5F]" aria-hidden="true" />
                <h2 className="text-base font-bold text-[#0F172A]">
                  Bổ sung học phần vào CTĐT CNTT-K66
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
                    max={10}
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
          </div>
        </div>
      )}
    </div>
  );
}
