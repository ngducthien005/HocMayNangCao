"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Award,
  Bell,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  Compass,
  CreditCard,
  FileSpreadsheet,
  Pin,
  Sparkles,
  UserCheck,
} from "lucide-react";
import { fetchDashboard, type DashboardData } from "@/lib/api";
import { DEMO_DASHBOARD, DEMO_GPA_HISTORY } from "@/lib/demoData";
import { formatDisplayDate } from "@/lib/scheduleUtils";
import { useAiChat } from "@/components/AiChatContext";
import { CreditGaugeRing, GpaTrendChart } from "@/components/AcademicCharts";

const QUICK_ACTIONS = [
  {
    title: "Bảng điểm chi tiết",
    subtitle: "Điểm QT, CK & GPA",
    href: "/academics?tab=grades",
    icon: FileSpreadsheet,
  },
  {
    title: "Chương trình khung",
    subtitle: "Môn tiên quyết & TC",
    href: "/academics?tab=curriculum",
    icon: BookOpen,
  },
  {
    title: "Lịch học & Lịch thi",
    subtitle: "Phòng học, ca thi",
    href: "/academics?tab=schedules",
    icon: CalendarDays,
  },
  {
    title: "Công nợ học phí",
    subtitle: "Biên lai & hạn nộp",
    href: "/academics?tab=tuition",
    icon: CreditCard,
  },
  {
    title: "Lộ trình AI",
    subtitle: "Rule Engine & What-If",
    href: "/roadmap",
    icon: Compass,
  },
  {
    title: "Hồ sơ sinh viên",
    subtitle: "Cập nhật liên hệ",
    href: "/profile",
    icon: UserCheck,
  },
];

export default function DashboardPage() {
  const { openChat } = useAiChat();
  const [data, setData] = useState<DashboardData>(DEMO_DASHBOARD);
  const [isDemo, setIsDemo] = useState(true);
  const [categoryFilter, setCategoryFilter] = useState("Tất cả");
  const [expandedAnnouncementId, setExpandedAnnouncementId] = useState<
    number | null
  >(null);

  useEffect(() => {
    let active = true;
    fetchDashboard()
      .then((res) => {
        if (active) {
          setData(res);
          setIsDemo(false);
        }
      })
      .catch(() => {
        if (active) setIsDemo(true);
      });
    return () => {
      active = false;
    };
  }, []);

  const categories = useMemo(() => {
    const set = new Set(data.announcements.map((a) => a.category));
    return ["Tất cả", ...Array.from(set)];
  }, [data.announcements]);

  const filteredAnnouncements = useMemo(() => {
    if (categoryFilter === "Tất cả") return data.announcements;
    return data.announcements.filter((a) => a.category === categoryFilter);
  }, [data.announcements, categoryFilter]);

  return (
    <div className="space-y-6">
      {/* Top Header Strip */}
      <section className="rounded-xl border border-[#CBD5E1] bg-white p-5">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-[#E9EEF5] px-2.5 py-1 text-xs font-semibold text-[#1E3A5F]">
                MSSV: {data.profile.student_code}
              </span>
              <span className="rounded-full border border-[#CBD5E1] px-2.5 py-1 text-xs font-medium text-[#475569]">
                Lớp {data.profile.class_name} · Khóa {data.profile.cohort}
              </span>
              {isDemo && (
                <span className="rounded-full bg-amber-50 px-2.5 py-1 text-xs font-medium text-[#A16207]">
                  Chế độ Demo cục bộ
                </span>
              )}
            </div>

            <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">
              Xin chào, {data.profile.full_name}
            </h1>
            <p className="text-sm text-[#475569]">
              Ngành:{" "}
              <strong className="font-semibold text-[#0F172A]">
                {data.profile.program_name} ({data.profile.program_code})
              </strong>{" "}
              {data.profile.advisor_name
                ? `· Cố vấn học tập: ${data.profile.advisor_name}`
                : ""}
            </p>
          </div>

          <CreditGaugeRing
            earned={data.earned_credits}
            total={data.total_required_credits}
          />
        </div>

        {data.academic_warning && (
          <div className="mt-4 flex flex-col justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 sm:flex-row sm:items-center">
            <div className="flex items-start gap-2.5">
              <AlertTriangle
                className="mt-0.5 h-5 w-5 shrink-0 text-[#DC2626]"
                aria-hidden="true"
              />
              <div>
                <p className="text-sm font-semibold text-[#DC2626]">
                  Cảnh báo học vụ cần chú ý
                </p>
                <p className="text-xs text-red-800">{data.academic_warning}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() =>
                openChat(
                  "Tôi bị điểm F môn IT1020 thì nên đăng ký học lại và xử lý các môn tiên quyết tiếp theo như thế nào?",
                  true
                )
              }
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[#DC2626] px-3 py-1.5 text-xs font-semibold text-white transition-colors duration-150 hover:bg-red-700"
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              Hỏi AI cách xử lý
            </button>
          </div>
        )}
      </section>

      {/* 4 KPI Cards */}
      <section
        aria-label="Chỉ số học tập tổng hợp"
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        <div className="rounded-xl border border-[#CBD5E1] bg-white p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-[#475569]">
              CPA tích lũy (Hệ 4)
            </span>
            <Award className="h-4 w-4 text-[#1E3A5F]" aria-hidden="true" />
          </div>
          <p className="tabular-nums mt-2 text-2xl font-bold text-[#0F172A]">
            {data.cpa.toFixed(2)}
          </p>
          <p className="mt-1 text-xs text-[#475569]">
            Mục tiêu học bổng Khá: &ge; 3.20
          </p>
        </div>

        <div className="rounded-xl border border-[#CBD5E1] bg-white p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-[#475569]">
              Học phần đang học
            </span>
            <BookOpen className="h-4 w-4 text-[#2563EB]" aria-hidden="true" />
          </div>
          <p className="tabular-nums mt-2 text-2xl font-bold text-[#0F172A]">
            {data.in_progress_count} môn
          </p>
          <p className="mt-1 text-xs text-[#475569]">
            Học kỳ hiện tại (HK2 2026-2027)
          </p>
        </div>

        <div className="rounded-xl border border-[#CBD5E1] bg-white p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-[#475569]">
              Lịch học &amp; Lịch thi tới
            </span>
            <CalendarDays className="h-4 w-4 text-[#A16207]" aria-hidden="true" />
          </div>
          <p className="tabular-nums mt-2 text-2xl font-bold text-[#0F172A]">
            {data.upcoming_schedules.length} lịch
          </p>
          <p className="mt-1 text-xs text-[#475569]">
            Cập nhật phòng học &amp; ca thi
          </p>
        </div>

        <div className="rounded-xl border border-[#CBD5E1] bg-white p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-[#475569]">
              Học phần cần học lại
            </span>
            {data.failed_count > 0 ? (
              <AlertTriangle
                className="h-4 w-4 text-[#DC2626]"
                aria-hidden="true"
              />
            ) : (
              <CheckCircle2
                className="h-4 w-4 text-[#15803D]"
                aria-hidden="true"
              />
            )}
          </div>
          <p
            className={`tabular-nums mt-2 text-2xl font-bold ${
              data.failed_count > 0 ? "text-[#DC2626]" : "text-[#15803D]"
            }`}
          >
            {data.failed_count} môn
          </p>
          <p className="mt-1 text-xs text-[#475569]">
            {data.failed_count > 0
              ? "Ưu tiên đăng ký ở học kỳ kế tiếp"
              : "Không có môn nợ"}
          </p>
        </div>
      </section>

      {/* 6 Quick-Action Tiles */}
      <section aria-label="Chức năng sinh viên nhanh">
        <h2 className="mb-3 text-base font-semibold text-[#0F172A]">
          Tiện ích Cổng Sinh viên
        </h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          {QUICK_ACTIONS.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className="group flex flex-col justify-between rounded-xl border border-[#CBD5E1] bg-white p-4 transition-colors duration-150 hover:border-[#2563EB] hover:bg-[#F8FAFC]"
              >
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#E9EEF5] text-[#1E3A5F] transition-colors duration-150 group-hover:bg-[#1E3A5F] group-hover:text-white">
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </div>
                <div className="mt-3">
                  <p className="text-sm font-semibold text-[#0F172A]">
                    {item.title}
                  </p>
                  <p className="text-xs text-[#475569]">{item.subtitle}</p>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* 12-col Analytics & Announcements */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-xl border border-[#CBD5E1] bg-white p-5 lg:col-span-7">
          <GpaTrendChart
            data={
              data.gpa_history && data.gpa_history.length > 0
                ? data.gpa_history
                : isDemo
                  ? DEMO_GPA_HISTORY
                  : []
            }
          />
        </div>

        <div className="rounded-xl border border-[#CBD5E1] bg-white p-5 lg:col-span-5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Bell className="h-4 w-4 text-[#1E3A5F]" aria-hidden="true" />
              <h3 className="text-base font-semibold text-[#0F172A]">
                Thông báo Phòng Đào tạo
              </h3>
            </div>
          </div>

          <div className="mt-3 flex flex-wrap gap-1.5">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`rounded-full px-2.5 py-1 text-xs font-medium transition-colors duration-150 ${
                  categoryFilter === cat
                    ? "bg-[#1E3A5F] text-white"
                    : "border border-[#CBD5E1] bg-[#F8FAFC] text-[#475569] hover:bg-[#E9EEF5]"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="mt-3 space-y-2.5">
            {filteredAnnouncements.map((ann) => {
              const expanded = expandedAnnouncementId === ann.id;
              return (
                <div
                  key={ann.id}
                  className="rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] p-3"
                >
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedAnnouncementId(expanded ? null : ann.id)
                    }
                    className="w-full text-left"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded bg-[#E9EEF5] px-2 py-0.5 text-xs font-semibold text-[#1E3A5F]">
                        {ann.category}
                      </span>
                      {ann.is_pinned && (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#A16207]">
                          <Pin className="h-3 w-3" aria-hidden="true" />
                          Ghim
                        </span>
                      )}
                    </div>
                    <p className="mt-1.5 text-sm font-semibold text-[#0F172A]">
                      {ann.title}
                    </p>
                  </button>
                  {expanded && (
                    <p className="mt-2 border-t border-[#CBD5E1] pt-2 text-xs leading-relaxed text-[#475569]">
                      {ann.content}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Upcoming Schedule Preview */}
      <section className="rounded-xl border border-[#CBD5E1] bg-white p-5">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-[#0F172A]">
            Lịch học &amp; Lịch thi sắp tới
          </h2>
          <Link
            href="/academics?tab=schedules"
            className="text-xs font-semibold text-[#2563EB] hover:underline"
          >
            Xem đầy đủ &rarr;
          </Link>
        </div>

        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[600px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[#CBD5E1] text-xs font-semibold uppercase text-[#475569]">
                <th className="py-2 pr-4">Học phần</th>
                <th className="py-2 pr-4">Loại</th>
                <th className="py-2 pr-4">Thời gian</th>
                <th className="py-2 pr-4">Phòng</th>
                <th className="py-2">Giảng viên / Đơn vị</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.upcoming_schedules.map((item) => (
                <tr key={item.id}>
                  <td className="py-2.5 pr-4 font-medium text-[#0F172A]">
                    <span className="font-mono-code mr-1.5 text-xs text-[#1E3A5F]">
                      {item.course_code}
                    </span>
                    {item.course_name}
                  </td>
                  <td className="py-2.5 pr-4">
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                        item.schedule_type === "exam"
                          ? "bg-amber-50 text-[#A16207]"
                          : "bg-[#E9EEF5] text-[#1E3A5F]"
                      }`}
                    >
                      {item.schedule_type === "exam" ? "Lịch thi" : "Lịch học"}
                    </span>
                  </td>
                  <td className="py-2.5 pr-4 text-xs text-[#475569]">
                    {item.day_of_week} · {item.period_range}
                    {item.exam_date ? ` (${formatDisplayDate(item.exam_date)})` : ""}
                  </td>
                  <td className="py-2.5 pr-4 font-semibold text-[#0F172A]">
                    {item.room}
                  </td>
                  <td className="py-2.5 text-xs text-[#475569]">
                    {item.lecturer}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
