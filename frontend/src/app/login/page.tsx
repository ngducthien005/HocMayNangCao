"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  GraduationCap,
  Lock,
  ShieldCheck,
  User,
} from "lucide-react";
import {
  ApiHttpError,
  fetchAnnouncements,
  login,
  setAuthSession,
  type AnnouncementDTO,
} from "@/lib/api";
import { DEMO_ANNOUNCEMENTS } from "@/lib/demoData";

export default function LoginPage() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [announcements, setAnnouncements] = useState<AnnouncementDTO[]>(
    DEMO_ANNOUNCEMENTS.slice(0, 2)
  );

  useEffect(() => {
    let active = true;
    fetchAnnouncements()
      .then((items) => {
        if (active && items.length > 0) {
          setAnnouncements(items.slice(0, 2));
        }
      })
      .catch(() => {
        // Fallback sang DEMO_ANNOUNCEMENTS khi chưa kết nối được Backend
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await login(username.trim(), password);
      setAuthSession(res.access_token, res.username, res.role);
      router.push(res.role === "admin" ? "/admin" : "/");
    } catch (err) {
      setError(
        err instanceof ApiHttpError
          ? err.message
          : "Không thể kết nối máy chủ Backend hoặc sai thông tin đăng nhập."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="grid min-h-screen grid-cols-1 bg-[#F8FAFC] lg:grid-cols-12">
      {/* Left Institutional Brand Panel */}
      <div className="flex flex-col justify-between bg-[#1E3A5F] p-8 text-white lg:col-span-7 lg:p-12">
        <div>
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-white/15">
              <GraduationCap className="h-6 w-6 text-white" aria-hidden="true" />
            </div>
            <div>
              <p className="text-lg font-bold leading-tight">
                Trường Đại học Xây dựng
              </p>
              <p className="text-xs text-slate-300">
                Cổng Thông tin Sinh viên &amp; Trợ lý AI Học vụ
              </p>
            </div>
          </div>

          <h1 className="mt-10 max-w-xl text-3xl font-bold leading-snug tracking-tight">
            Tra cứu học tập tập trung &amp; Tư vấn lộ trình tín chỉ thông minh
          </h1>
          <p className="mt-3 max-w-xl text-sm leading-relaxed text-slate-200">
            Hệ thống kết hợp Cổng Sinh viên (Bảng điểm, Khung CTĐT, TKB, Học
            phí) và Trợ lý AI RAG trích dẫn quy chế chính thức.
          </p>

          <div className="mt-8 space-y-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-300">
              Thông báo nổi bật
            </p>
            {announcements.map((ann) => (
              <div
                key={ann.id}
                className="rounded-xl border border-white/15 bg-white/10 p-4"
              >
                <span className="rounded bg-white/15 px-2 py-0.5 text-xs font-semibold text-white">
                  {ann.category}
                </span>
                <p className="mt-2 text-sm font-semibold">{ann.title}</p>
                <p className="mt-1 text-xs text-slate-200">{ann.content}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-8 flex items-center gap-2 text-xs text-slate-300">
          <ShieldCheck className="h-4 w-4 text-emerald-300" aria-hidden="true" />
          <span>
            Dữ liệu cá nhân được bảo vệ và ẩn danh PII trước khi xử lý AI.
          </span>
        </div>
      </div>

      {/* Right Login Card */}
      <div className="flex items-center justify-center p-6 lg:col-span-5 lg:p-12">
        <div className="w-full max-w-md rounded-2xl border border-[#CBD5E1] bg-white p-7 shadow-sm">
          <h2 className="text-xl font-bold text-[#0F172A]">
            Đăng nhập Cổng Sinh viên
          </h2>
          <p className="mt-1 text-xs text-[#475569]">
            Sử dụng mã sinh viên (MSSV) hoặc tài khoản quản trị đào tạo.
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label
                htmlFor="username"
                className="block text-xs font-semibold text-[#0F172A]"
              >
                Mã sinh viên / Tên đăng nhập
              </label>
              <div className="relative mt-1.5">
                <User
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#475569]"
                  aria-hidden="true"
                />
                <input
                  id="username"
                  name="username"
                  type="text"
                  autoComplete="username"
                  required
                  placeholder="Nhập mã sinh viên hoặc tên đăng nhập"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] py-2.5 pl-9 pr-3 text-sm text-[#0F172A] focus:border-[#2563EB] focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="password"
                className="block text-xs font-semibold text-[#0F172A]"
              >
                Mật khẩu
              </label>
              <div className="relative mt-1.5">
                <Lock
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#475569]"
                  aria-hidden="true"
                />
                <input
                  id="password"
                  name="password"
                  type="password"
                  autoComplete="current-password"
                  required
                  placeholder="Nhập mật khẩu"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] py-2.5 pl-9 pr-3 text-sm text-[#0F172A] focus:border-[#2563EB] focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            {error && (
              <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-[#DC2626]">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#1E3A5F] px-4 py-2.5 text-sm font-semibold text-white transition-colors duration-150 hover:bg-[#162B47] disabled:opacity-60"
            >
              <span>{loading ? "Đang xác thực..." : "Đăng nhập hệ thống"}</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
