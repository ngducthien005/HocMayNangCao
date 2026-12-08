"use client";

import { useState } from "react";
import { ShieldCheck, Upload } from "lucide-react";

export default function AdminPage() {
  const [tab, setTab] = useState<"knowledge" | "feedback" | "portal">("knowledge");

  return (
    <div className="space-y-5">
      <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
        <ShieldCheck className="w-5 h-5 text-amber-600" />
        Trang Quản trị — Đào tạo, Kho Tri thức RAG &amp; Chất lượng AI
      </h1>

      <div className="flex flex-wrap gap-2">
        {[
          { id: "knowledge", label: "Kho tài liệu RAG (FR5)" },
          { id: "feedback", label: "Theo dõi câu hỏi phản hồi kém (FR6)" },
          { id: "portal", label: "Quản lý Sinh viên & Đào tạo (FR9)" },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id as typeof tab)}
            className={`px-4 py-2 rounded-lg text-sm font-medium ${
              tab === t.id
                ? "bg-amber-600 text-white"
                : "bg-white text-slate-700 border border-slate-200"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === "knowledge" && (
        <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
          <div className="flex items-center gap-2 font-bold text-slate-800">
            <Upload className="w-4 h-4 text-blue-600" />
            Nạp tài liệu quy chế mới vào pgvector
          </div>
          <p className="text-sm text-slate-600">
            Hỗ trợ tệp <code>.pdf</code>, <code>.docx</code>, <code>.txt</code>. Tài liệu sẽ tự
            động tách đoạn (chunking có overlap) và tạo vector embedding qua{" "}
            <code>POST /api/v1/knowledge/documents</code>.
          </p>
        </div>
      )}

      {tab === "feedback" && (
        <div className="bg-white rounded-xl border border-slate-200 p-6 text-sm text-slate-600">
          Hiển thị danh sách các câu hỏi bị sinh viên đánh giá 👎 từ{" "}
          <code>GET /api/v1/rag/admin/feedback/low-quality</code> để bổ sung tài liệu quy chế.
        </div>
      )}

      {tab === "portal" && (
        <div className="bg-white rounded-xl border border-slate-200 p-6 text-sm text-slate-600">
          Quản lý hồ sơ sinh viên, khung CTĐT và đăng thông báo trường/khoa qua{" "}
          <code>/api/v1/portal/admin/students</code>, <code>/api/v1/curriculum/courses</code> và{" "}
          <code>/api/v1/portal/announcements</code>.
        </div>
      )}
    </div>
  );
}
