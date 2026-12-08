"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  Compass,
  Layers,
  Lock,
  RefreshCw,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import {
  fetchTranscript,
  recommendRoadmap,
  type RoadmapResponse,
} from "@/lib/api";
import { computeDemoRoadmap } from "@/lib/demoData";
import { useAiChat } from "@/components/AiChatContext";

const DEFAULT_SIMULATED_OPTIONS = [
  { code: "IT2020", label: "IT2020 - Lập trình hướng đối tượng (Đang học)" },
  { code: "IT1020", label: "IT1020 - Cấu trúc dữ liệu & Giải thuật (Học lại)" },
];

export default function RoadmapPage() {
  const { openChat } = useAiChat();
  const [maxCredits, setMaxCredits] = useState(18);
  const [preferredFocus, setPreferredFocus] = useState<string>("");
  const [simulatedOptions, setSimulatedOptions] = useState(
    DEFAULT_SIMULATED_OPTIONS
  );
  const [simulatedCodes, setSimulatedCodes] = useState<string[]>(["IT2020"]);
  const [result, setResult] = useState<RoadmapResponse>(() =>
    computeDemoRoadmap({
      simulated_passed_codes: ["IT2020"],
      max_credits: 18,
      preferred_focus: null,
    })
  );
  const [loading, setLoading] = useState(false);
  const [isDemo, setIsDemo] = useState(true);

  const runSimulation = useCallback(
    async (codes: string[], credits: number, focus: string) => {
      setLoading(true);
      const payload = {
        simulated_passed_codes: codes,
        max_credits: credits,
        preferred_focus: focus || null,
      };
      try {
        const res = await recommendRoadmap(payload);
        setResult(res);
        setIsDemo(false);
      } catch {
        setResult(computeDemoRoadmap(payload));
        setIsDemo(true);
      } finally {
        setLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    let active = true;
    fetchTranscript()
      .then((t) => {
        if (!active) return;
        const dynamicOpts: Array<{ code: string; label: string }> = [];
        for (const g of t.grades) {
          if (g.status === "in_progress") {
            dynamicOpts.push({
              code: g.course_code,
              label: `${g.course_code} - ${g.course_name} (Đang học)`,
            });
          } else if (g.status === "failed" && !t.passed_codes.includes(g.course_code)) {
            dynamicOpts.push({
              code: g.course_code,
              label: `${g.course_code} - ${g.course_name} (Học lại)`,
            });
          }
        }
        if (dynamicOpts.length > 0) {
          setSimulatedOptions(dynamicOpts);
          const initial = t.in_progress_codes.length > 0 ? t.in_progress_codes : [];
          setSimulatedCodes(initial);
          void runSimulation(initial, 18, "");
        } else {
          setSimulatedOptions([]);
          setSimulatedCodes([]);
          void runSimulation([], 18, "");
        }
      })
      .catch(() => {
        void runSimulation(["IT2020"], 18, "");
      });
    return () => {
      active = false;
    };
  }, [runSimulation]);

  function toggleSimCode(code: string) {
    setSimulatedCodes((prev) =>
      prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code]
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#0F172A]">
            Gợi ý Lộ trình Học tập AI &amp; What-If (FR2–FR3)
          </h1>
          <p className="text-sm text-[#475569]">
            Rule Engine kiểm tra môn tiên quyết, ưu tiên môn nợ và mô phỏng kịch
            bản kỳ tới
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-[#15803D]">
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            Dữ liệu gửi LLM đã ẩn danh PII
          </span>
          {isDemo && (
            <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-medium text-[#A16207]">
              Rule Engine cục bộ (Demo)
            </span>
          )}
        </div>
      </div>

      {/* Controls Panel */}
      <section className="rounded-xl border border-[#CBD5E1] bg-white p-5">
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <div className="flex items-center justify-between">
              <label
                htmlFor="maxCredits"
                className="text-xs font-semibold uppercase tracking-wide text-[#475569]"
              >
                Giới hạn tín chỉ / kỳ
              </label>
              <span className="tabular-nums rounded bg-[#E9EEF5] px-2.5 py-0.5 text-sm font-bold text-[#1E3A5F]">
                {maxCredits} TC
              </span>
            </div>
            <input
              id="maxCredits"
              type="range"
              min={9}
              max={22}
              step={1}
              value={maxCredits}
              onChange={(e) => setMaxCredits(Number(e.target.value))}
              className="mt-3 w-full accent-[#1E3A5F]"
            />
            <div className="mt-1 flex justify-between text-xs text-[#475569]">
              <span>9 TC</span>
              <span>14 TC (Chuẩn)</span>
              <span>22 TC (Tối đa)</span>
            </div>
          </div>

          <div className="lg:col-span-3">
            <label
              htmlFor="focusSelect"
              className="block text-xs font-semibold uppercase tracking-wide text-[#475569]"
            >
              Định hướng chuyên ngành
            </label>
            <select
              id="focusSelect"
              value={preferredFocus}
              onChange={(e) => setPreferredFocus(e.target.value)}
              className="mt-2.5 w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-sm text-[#0F172A] focus:border-[#2563EB] focus:bg-white focus:outline-none"
            >
              <option value="">Mặc định theo khung CTĐT</option>
              <option value="AI">Trí tuệ nhân tạo (AI)</option>
              <option value="Web">Phát triển Web nâng cao</option>
            </select>
          </div>

          <div className="lg:col-span-5">
            <p className="text-xs font-semibold uppercase tracking-wide text-[#475569]">
              Giả lập (What-If) sẽ qua trong kỳ này
            </p>
            <div className="mt-2 space-y-2">
              {simulatedOptions.length === 0 ? (
                <p className="rounded-lg border border-dashed border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-xs text-[#475569]">
                  Không có học phần đang học hoặc nợ môn cần giả lập.
                </p>
              ) : (
                simulatedOptions.map((opt) => (
                  <label
                    key={opt.code}
                    className="flex items-center gap-2.5 rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-xs font-medium text-[#0F172A]"
                  >
                    <input
                      type="checkbox"
                      checked={simulatedCodes.includes(opt.code)}
                      onChange={() => toggleSimCode(opt.code)}
                      className="h-4 w-4 rounded accent-[#1E3A5F]"
                    />
                    <span>{opt.label}</span>
                  </label>
                ))
              )}
            </div>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#CBD5E1] pt-4">
          <p className="text-xs text-[#475569]">
            Chương trình: <strong className="text-[#0F172A]">{result.program_code}</strong>{" "}
            · CPA hiện tại:{" "}
            <strong className="tabular-nums text-[#0F172A]">
              {result.cpa.toFixed(2)}
            </strong>{" "}
            · Đã tích lũy:{" "}
            <strong className="tabular-nums text-[#0F172A]">
              {result.earned_credits}/{result.total_required_credits} TC
            </strong>
          </p>
          <button
            type="button"
            disabled={loading}
            onClick={() =>
              void runSimulation(simulatedCodes, maxCredits, preferredFocus)
            }
            className="inline-flex items-center gap-2 rounded-lg bg-[#1E3A5F] px-4 py-2 text-sm font-semibold text-white transition-colors duration-150 hover:bg-[#162B47] disabled:opacity-60"
          >
            <RefreshCw
              className={`h-4 w-4 ${loading ? "animate-spin" : ""}`}
              aria-hidden="true"
            />
            <span>{loading ? "Đang tính toán..." : "Tính lại lộ trình"}</span>
          </button>
        </div>
      </section>

      {/* Recommended & Blocked */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Next Semester Recommended */}
        <section className="rounded-xl border border-[#CBD5E1] bg-white p-5 lg:col-span-7">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Compass className="h-5 w-5 text-[#1E3A5F]" aria-hidden="true" />
              <h2 className="text-base font-bold text-[#0F172A]">
                Đề xuất đăng ký kỳ tiếp theo
              </h2>
            </div>
            <span className="tabular-nums rounded-full bg-[#E9EEF5] px-3 py-1 text-xs font-bold text-[#1E3A5F]">
              {result.next_semester_credits} / {result.max_credits_limit} TC
            </span>
          </div>

          <div className="mt-4 space-y-2.5">
            {result.next_semester_courses.map((course) => {
              const isRetake = course.priority_reason
                .toLowerCase()
                .includes("học lại");
              return (
                <div
                  key={course.code}
                  className="flex flex-col justify-between gap-2 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] p-3.5 sm:flex-row sm:items-center"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono-code rounded bg-[#1E3A5F] px-2 py-0.5 text-xs font-semibold text-white">
                        {course.code}
                      </span>
                      <span className="text-sm font-semibold text-[#0F172A]">
                        {course.name}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-[#475569]">
                      Kỳ gợi ý theo khung: HK{course.recommended_semester} ·{" "}
                      <strong className="tabular-nums">{course.credits} TC</strong>
                    </p>
                  </div>
                  <span
                    className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ${
                      isRetake
                        ? "bg-red-50 text-[#DC2626]"
                        : "bg-emerald-50 text-[#15803D]"
                    }`}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    {course.priority_reason}
                  </span>
                </div>
              );
            })}
          </div>
        </section>

        {/* Blocked Courses & AI Explanation */}
        <div className="space-y-6 lg:col-span-5">
          <section className="rounded-xl border border-[#CBD5E1] bg-white p-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Lock className="h-4 w-4 text-[#DC2626]" aria-hidden="true" />
                <h2 className="text-base font-bold text-[#0F172A]">
                  Học phần đang bị chặn tiên quyết
                </h2>
              </div>
              <span className="tabular-nums text-xs font-semibold text-[#475569]">
                {result.blocked_courses.length} môn
              </span>
            </div>

            {result.blocked_courses.length === 0 ? (
              <p className="mt-3 rounded-lg bg-emerald-50 p-3 text-xs font-medium text-[#15803D]">
                Tất cả các học phần còn lại đã đủ điều kiện tiên quyết theo
                kịch bản giả lập hiện tại.
              </p>
            ) : (
              <div className="mt-3 space-y-2.5">
                {result.blocked_courses.map((b) => (
                  <div
                    key={b.code}
                    className="rounded-lg border border-red-200 bg-red-50/70 p-3"
                  >
                    <p className="text-sm font-semibold text-[#0F172A]">
                      <span className="font-mono-code mr-1.5 text-xs text-[#DC2626]">
                        {b.code}
                      </span>
                      {b.name}
                    </p>
                    <p className="mt-1 text-xs text-[#DC2626]">
                      Thiếu tiên quyết:{" "}
                      <strong className="font-mono-code">
                        {b.missing_prerequisites.join(", ")}
                      </strong>
                    </p>
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() =>
                    openChat(
                      "Làm sao gỡ khóa các học phần đang bị chặn tiên quyết ở kỳ sau?",
                      true
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5 text-xs font-semibold text-[#1E3A5F] hover:bg-[#E9EEF5]"
                >
                  <Sparkles className="h-3.5 w-3.5 text-[#2563EB]" aria-hidden="true" />
                  Hỏi AI về môn tiên quyết
                </button>
              </div>
            )}
          </section>

          <section className="rounded-xl border border-[#CBD5E1] bg-white p-5">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-[#2563EB]" aria-hidden="true" />
              <h2 className="text-base font-bold text-[#0F172A]">
                Giải thích lộ trình từ Trợ lý AI
              </h2>
            </div>
            <p className="mt-2.5 text-sm leading-relaxed text-[#0F172A]">
              {result.ai_explanation}
            </p>
            <p className="mt-3 border-t border-[#CBD5E1] pt-2.5 text-xs text-[#475569]">
              Gợi ý dựa trên Rule Engine xác định kết hợp mô hình ngôn ngữ; sinh
              viên cần kiểm tra lịch mở lớp thực tế khi đăng ký tín chỉ.
            </p>
          </section>
        </div>
      </div>

      {/* Multi-Semester Remaining Timeline */}
      {result.remaining_semesters.length > 0 && (
        <section className="rounded-xl border border-[#CBD5E1] bg-white p-5">
          <div className="flex items-center gap-2">
            <Layers className="h-5 w-5 text-[#1E3A5F]" aria-hidden="true" />
            <h2 className="text-base font-bold text-[#0F172A]">
              Dự kiến các học kỳ kế tiếp
            </h2>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {result.remaining_semesters.map((sem) => (
              <div
                key={sem.semester_index}
                className="rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] p-4"
              >
                <div className="flex items-center justify-between border-b border-[#CBD5E1] pb-2">
                  <span className="text-sm font-bold text-[#1E3A5F]">
                    Kỳ dự kiến +{sem.semester_index}
                  </span>
                  <span className="tabular-nums text-xs font-semibold text-[#475569]">
                    {sem.total_credits} TC
                  </span>
                </div>
                <ul className="mt-3 space-y-2">
                  {sem.courses.map((c) => (
                    <li
                      key={c.code}
                      className="flex items-center justify-between gap-2 text-xs"
                    >
                      <span className="font-medium text-[#0F172A]">
                        <span className="font-mono-code mr-1.5 text-[#1E3A5F]">
                          {c.code}
                        </span>
                        {c.name}
                      </span>
                      <span className="tabular-nums shrink-0 text-[#475569]">
                        {c.credits} TC
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
