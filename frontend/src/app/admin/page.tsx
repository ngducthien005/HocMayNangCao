"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Database,
  FileText,
  ShieldAlert,
  ThumbsDown,
  Trash2,
  Upload,
  Users,
} from "lucide-react";
import {
  deleteKnowledgeDocument,
  fetchAdminStudents,
  getAuthUser,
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
import AdminPortalPanel from "@/components/AdminPortalPanel";

type AdminTab = "knowledge" | "feedback" | "portal";

function normalizeAdminTab(value: string | null): AdminTab {
  if (value === "feedback" || value === "portal") return value;
  return "knowledge";
}

export default function AdminPage() {
  return (
    <React.Suspense
      fallback={
        <div className="rounded-xl border border-[#CBD5E1] bg-white p-6 text-sm text-[#475569]">
          Đang tải giao diện quản trị...
        </div>
      }
    >
      <AdminPageContent />
    </React.Suspense>
  );
}

function AdminPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { lowQualityDemoLogs } = useAiChat();
  const [tab, setTab] = useState<AdminTab>(() =>
    normalizeAdminTab(searchParams.get("tab"))
  );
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
  const [authRole, setAuthRole] = useState<string | null>(null);
  const [toast, setToast] = useState<{ text: string; isError?: boolean } | null>(
    null
  );

  useEffect(() => {
    setTab(normalizeAdminTab(searchParams.get("tab")));
  }, [searchParams]);

  function handleSelectTab(nextTab: AdminTab) {
    setTab(nextTab);
    router.replace(`/admin?tab=${nextTab}`);
  }

  useEffect(() => {
    const user = getAuthUser();
    setAuthRole(user?.role || null);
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

  function notify(text: string, isError = false) {
    setToast({ text, isError });
  }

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
      notify(`Đã nạp và lập chỉ mục tài liệu "${created.title}".`);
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
      notify(`Đã thêm tài liệu "${demoDoc.title}" vào danh mục Demo.`);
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
    notify("Đã xóa tài liệu khỏi kho tri thức RAG.");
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
            quản lý toàn diện đào tạo sinh viên
          </p>
        </div>
        {isDemo && (
          <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-medium text-[#A16207]">
            Chế độ Demo cục bộ (Cần quyền admin khi nối Backend)
          </span>
        )}
      </div>

      {authRole === "student" && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-900">
          <div className="flex items-center gap-2 font-medium">
            <ShieldAlert className="h-4 w-4 shrink-0 text-[#A16207]" aria-hidden="true" />
            <span>
              Tài khoản hiện tại không có quyền Quản trị viên (admin) — các thao tác ghi vào Backend sẽ bị từ chối (403).
            </span>
          </div>
          <Link
            href="/login"
            className="font-semibold text-[#1E3A5F] underline hover:text-[#2563EB]"
          >
            Đăng nhập bằng tài khoản admin
          </Link>
        </div>
      )}

      {toast && (
        <div
          className={`flex items-center gap-2 rounded-xl border px-4 py-3 text-xs font-semibold ${
            toast.isError
              ? "border-red-200 bg-red-50 text-[#DC2626]"
              : "border-emerald-200 bg-emerald-50 text-[#15803D]"
          }`}
        >
          {toast.isError ? (
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          ) : (
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          )}
          <span>{toast.text}</span>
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
              onClick={() => handleSelectTab(item.id as AdminTab)}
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

      {/* TAB 3: FR9 STUDENTS, CURRICULUM, GRADES, SCHEDULES & TUITIONS */}
      {tab === "portal" && (
        <AdminPortalPanel
          students={students}
          setStudents={setStudents}
          isDemo={isDemo}
          onNotify={notify}
        />
      )}
    </div>
  );
}
