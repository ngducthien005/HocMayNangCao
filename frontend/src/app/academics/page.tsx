"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";

interface Grade {
  course_code: string;
  course_name: string;
  credits: number;
  semester: string;
  total_score_10?: number;
  gpa_4?: number;
  letter_grade?: string;
  status: string;
}

export default function AcademicsPage() {
  const [tab, setTab] = useState<"grades" | "curriculum" | "schedules" | "tuition">("grades");
  const [grades, setGrades] = useState<Grade[]>([
    { course_code: "IT1010", course_name: "Nhập môn Lập trình", credits: 3, semester: "2024-1", total_score_10: 8.2, gpa_4: 3.5, letter_grade: "B+", status: "passed" },
    { course_code: "IT1020", course_name: "Cấu trúc dữ liệu & Giải thuật", credits: 3, semester: "2024-2", total_score_10: 3.6, gpa_4: 0.0, letter_grade: "F", status: "failed" },
    { course_code: "IT2020", course_name: "Lập trình hướng đối tượng", credits: 3, semester: "2025-1", status: "in_progress" },
  ]);

  useEffect(() => {
    apiFetch<{ grades: Grade[] }>("/portal/transcript")
      .then((res) => setGrades(res.grades))
      .catch(() => undefined);
  }, []);

  return (
    <div className="space-y-5">
      <h1 className="text-xl font-bold text-slate-900">Học tập, Điểm số &amp; Lịch biểu</h1>

      <div className="flex flex-wrap gap-2">
        {[
          { id: "grades", label: "Bảng điểm theo kỳ" },
          { id: "curriculum", label: "Khung chương trình đào tạo" },
          { id: "schedules", label: "Thời khóa biểu & Lịch thi" },
          { id: "tuition", label: "Công nợ học phí" },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id as typeof tab)}
            className={`px-4 py-2 rounded-lg text-sm font-medium ${
              tab === t.id
                ? "bg-[#0f3d7a] text-white"
                : "bg-white text-slate-700 border border-slate-200 hover:bg-slate-50"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === "grades" && (
        <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
              <tr>
                <th className="p-3">Học kỳ</th>
                <th className="p-3">Mã HP</th>
                <th className="p-3">Tên học phần</th>
                <th className="p-3">TC</th>
                <th className="p-3">Hệ 10</th>
                <th className="p-3">Điểm chữ</th>
                <th className="p-3">Trạng thái</th>
              </tr>
            </thead>
            <tbody>
              {grades.map((g, i) => (
                <tr key={i} className="border-b border-slate-100">
                  <td className="p-3">{g.semester}</td>
                  <td className="p-3 font-mono font-semibold">{g.course_code}</td>
                  <td className="p-3">{g.course_name}</td>
                  <td className="p-3">{g.credits}</td>
                  <td className="p-3">{g.total_score_10 ?? "—"}</td>
                  <td className="p-3 font-semibold">{g.letter_grade ?? "—"}</td>
                  <td className="p-3">
                    <span
                      className={`px-2 py-0.5 rounded text-xs font-medium ${
                        g.status === "passed"
                          ? "bg-emerald-100 text-emerald-700"
                          : g.status === "failed"
                            ? "bg-rose-100 text-rose-700"
                            : "bg-blue-100 text-blue-700"
                      }`}
                    >
                      {g.status === "passed" ? "Đạt" : g.status === "failed" ? "Chưa đạt" : "Đang học"}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab !== "grades" && (
        <div className="bg-white rounded-xl border border-slate-200 p-6 text-sm text-slate-600">
          Phân hệ <strong>{tab}</strong> kết nối trực tiếp tới các API <code>/api/v1/curriculum/CNTT-K66</code>,{" "}
          <code>/api/v1/portal/schedules</code> và <code>/api/v1/portal/tuitions</code>.
        </div>
      )}
    </div>
  );
}
