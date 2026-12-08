"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AlertTriangle, Bell, Calendar, Compass, GraduationCap } from "lucide-react";
import { apiFetch, DashboardData, DEMO_DASHBOARD } from "@/lib/api";

export default function DashboardPage() {
  const [data, setData] = useState<DashboardData>(DEMO_DASHBOARD);
  const [isDemo, setIsDemo] = useState(true);

  useEffect(() => {
    apiFetch<DashboardData>("/portal/dashboard")
      .then((res) => {
        setData(res);
        setIsDemo(false);
      })
      .catch(() => setIsDemo(true));
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            Xin chào, {data.profile.full_name}
          </h1>
          <p className="text-sm text-slate-500">
            Lớp {data.profile.class_name} · Ngành {data.profile.program_name} · CVHT:{" "}
            {data.profile.advisor_name || "Đang cập nhật"}
          </p>
        </div>
        {isDemo && (
          <span className="text-xs px-3 py-1 rounded-full bg-amber-100 text-amber-800 font-medium">
            Đang hiển thị dữ liệu mẫu (chưa đăng nhập Backend)
          </span>
        )}
      </div>

      {data.academic_warning && (
        <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <div className="text-sm text-amber-900">
            <span className="font-semibold">Lưu ý học tập:</span> {data.academic_warning}{" "}
            <Link href="/roadmap" className="underline font-semibold text-blue-700 ml-1">
              Xem gợi ý lộ trình AI →
            </Link>
          </div>
        </div>
      )}

      {/* Cards thống kê */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
          <div className="text-xs text-slate-500 font-medium">Điểm tích lũy (CPA)</div>
          <div className="mt-1 text-2xl font-bold text-[#0f3d7a]">{data.cpa.toFixed(2)} / 4.00</div>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
          <div className="text-xs text-slate-500 font-medium">Tín chỉ tích lũy</div>
          <div className="mt-1 text-2xl font-bold text-emerald-700">
            {data.earned_credits} / {data.total_required_credits}
          </div>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
          <div className="text-xs text-slate-500 font-medium">Môn đang theo học</div>
          <div className="mt-1 text-2xl font-bold text-blue-700">{data.in_progress_count} học phần</div>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
          <div className="text-xs text-slate-500 font-medium">Học phần cần học lại</div>
          <div className="mt-1 text-2xl font-bold text-rose-600">{data.failed_count} học phần</div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Thông báo */}
        <section className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
          <div className="flex items-center gap-2 font-bold text-slate-800 mb-4">
            <Bell className="w-4 h-4 text-blue-600" />
            Thông báo từ Nhà trường &amp; Khoa
          </div>
          <div className="space-y-3">
            {data.announcements.map((a) => (
              <div key={a.id} className="p-3 rounded-lg bg-slate-50 border border-slate-100">
                <div className="flex items-center gap-2 text-xs text-blue-700 font-semibold mb-1">
                  <span className="px-2 py-0.5 rounded bg-blue-100">{a.category}</span>
                  {a.is_pinned && <span className="text-rose-600">• Ghim</span>}
                </div>
                <h3 className="font-semibold text-sm text-slate-900">{a.title}</h3>
                <p className="text-xs text-slate-600 mt-1">{a.content}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Lịch học & thi sắp tới */}
        <section className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2 font-bold text-slate-800">
              <Calendar className="w-4 h-4 text-emerald-600" />
              Lịch học &amp; Lịch thi sắp tới
            </div>
            <Link href="/academics" className="text-xs text-blue-600 font-medium hover:underline">
              Xem tất cả →
            </Link>
          </div>
          <div className="space-y-3">
            {data.upcoming_schedules.map((s) => (
              <div key={s.id} className="p-3 rounded-lg border border-slate-100 flex justify-between gap-3">
                <div>
                  <div className="text-xs font-semibold text-slate-500">
                    {s.course_code} · {s.schedule_type === "exam" ? "Lịch thi" : "Lịch học"}
                  </div>
                  <div className="font-semibold text-sm text-slate-900">{s.course_name}</div>
                  <div className="text-xs text-slate-600 mt-0.5">
                    {s.day_of_week} · {s.period_range} · Phòng {s.room}
                  </div>
                </div>
                <span className="self-start text-[11px] px-2 py-1 rounded bg-slate-100 text-slate-700">
                  {s.exam_date || "Hàng tuần"}
                </span>
              </div>
            ))}
          </div>

          <div className="mt-5 pt-4 border-t border-slate-100 flex flex-wrap gap-3">
            <Link
              href="/roadmap"
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700"
            >
              <Compass className="w-4 h-4" /> Gợi ý lộ trình kỳ tới
            </Link>
            <Link
              href="/academics"
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-slate-100 text-slate-800 text-xs font-semibold hover:bg-slate-200"
            >
              <GraduationCap className="w-4 h-4" /> Tra cứu bảng điểm &amp; CTĐT
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
