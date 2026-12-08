"use client";

import { useState } from "react";
import { Compass, Sparkles } from "lucide-react";
import { apiFetch } from "@/lib/api";

interface RecommendedCourse {
  code: string;
  name: string;
  credits: number;
  recommended_semester: number;
  priority_reason: string;
}

interface RoadmapData {
  program_code: string;
  next_semester_credits: number;
  max_credits_limit: number;
  next_semester_courses: RecommendedCourse[];
  blocked_courses: Array<{ code: string; name: string; missing_prerequisites: string[] }>;
  ai_explanation: string;
}

export default function RoadmapPage() {
  const [maxCredits, setMaxCredits] = useState(20);
  const [focus, setFocus] = useState("AI");
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<RoadmapData>({
    program_code: "CNTT-K66",
    next_semester_credits: 6,
    max_credits_limit: 20,
    next_semester_courses: [
      {
        code: "IT1020",
        name: "Cấu trúc dữ liệu & Giải thuật",
        credits: 3,
        recommended_semester: 2,
        priority_reason: "Ưu tiên học lại (học phần chưa đạt)",
      },
      {
        code: "IT2020",
        name: "Lập trình hướng đối tượng",
        credits: 3,
        recommended_semester: 3,
        priority_reason: "Mở khóa 1 học phần tiếp theo",
      },
    ],
    blocked_courses: [
      { code: "IT2010", name: "Cơ sở dữ liệu", missing_prerequisites: ["IT1020"] },
      { code: "IT3020", name: "Trí tuệ nhân tạo", missing_prerequisites: ["IT1020"] },
    ],
    ai_explanation:
      "Hệ thống Rule Engine tự động đọc bảng điểm của bạn: ưu tiên đăng ký học lại IT1020 để mở khóa các môn cơ sở và chuyên ngành tiếp theo (IT2010, IT3020).",
  });

  async function runRecommend() {
    setLoading(true);
    try {
      const res = await apiFetch<RoadmapData>("/roadmap/recommend", {
        method: "POST",
        body: JSON.stringify({
          simulated_passed_codes: [],
          max_credits: maxCredits,
          preferred_focus: focus,
        }),
      });
      setData(res);
    } catch {
      // Giữ trạng thái demo nếu chưa khởi chạy backend
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <Compass className="w-5 h-5 text-emerald-600" />
            Gợi ý Môn học &amp; Lộ trình Cá nhân hóa (Rule Engine + AI)
          </h1>
          <p className="text-sm text-slate-500">
            Đọc trực tiếp từ bảng điểm để kiểm tra môn tiên quyết, giới hạn tín chỉ và nhờ LLM giải thích.
          </p>
        </div>

        <div className="flex items-center gap-3 bg-white p-2.5 rounded-xl border border-slate-200">
          <label className="text-xs font-medium text-slate-600">
            Tín chỉ tối đa:
            <input
              type="number"
              min={12}
              max={26}
              value={maxCredits}
              onChange={(e) => setMaxCredits(Number(e.target.value))}
              className="ml-2 w-16 px-2 py-1 border border-slate-300 rounded text-sm"
            />
          </label>
          <select
            value={focus}
            onChange={(e) => setFocus(e.target.value)}
            className="text-xs px-2.5 py-1.5 border border-slate-300 rounded"
          >
            <option value="AI">Định hướng AI</option>
            <option value="Web">Định hướng Web</option>
          </select>
          <button
            onClick={runRecommend}
            disabled={loading}
            className="px-3.5 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700"
          >
            {loading ? "Đang tính..." : "Tạo gợi ý"}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-slate-800">Danh sách môn đề xuất kỳ tới</h2>
            <span className="text-xs px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 font-semibold">
              {data.next_semester_credits} / {data.max_credits_limit} tín chỉ
            </span>
          </div>

          <div className="space-y-2.5">
            {data.next_semester_courses.map((c) => (
              <div
                key={c.code}
                className="p-3.5 rounded-lg border border-slate-200 flex items-center justify-between gap-4"
              >
                <div>
                  <div className="font-semibold text-sm text-slate-900">
                    <span className="font-mono text-blue-700 mr-2">{c.code}</span>
                    {c.name}
                  </div>
                  <div className="text-xs text-emerald-700 mt-0.5">{c.priority_reason}</div>
                </div>
                <span className="px-2.5 py-1 rounded bg-slate-100 text-xs font-semibold">
                  {c.credits} TC
                </span>
              </div>
            ))}
          </div>

          {data.blocked_courses.length > 0 && (
            <div className="pt-3 border-t border-slate-100">
              <div className="text-xs font-bold text-slate-500 uppercase mb-2">
                Môn chưa đủ điều kiện tiên quyết
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {data.blocked_courses.map((b) => (
                  <div key={b.code} className="p-2.5 rounded-lg bg-slate-50 text-xs text-slate-600">
                    <span className="font-mono font-semibold">{b.code}</span> — {b.name}{" "}
                    <span className="text-rose-600">
                      (thiếu: {b.missing_prerequisites.join(", ")})
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
          <div className="flex items-center gap-2 font-bold text-purple-800">
            <Sparkles className="w-4 h-4" /> Diễn giải từ Trợ lý AI
          </div>
          <p className="text-sm text-slate-700 whitespace-pre-wrap leading-relaxed">
            {data.ai_explanation}
          </p>
          <div className="p-3 rounded-lg bg-amber-50 border border-amber-100 text-[11px] text-amber-800">
            Thông tin cá nhân (tên, MSSV, SĐT) được ẩn danh hoàn toàn trước khi gọi LLM.
          </div>
        </div>
      </div>
    </div>
  );
}
