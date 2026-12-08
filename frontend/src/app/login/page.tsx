"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { GraduationCap, Lock, User } from "lucide-react";
import { apiFetch } from "@/lib/api";

export default function LoginPage() {
  const router = useRouter();
  const [username, setUsername] = useState("21010001");
  const [password, setPassword] = useState("password123");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await apiFetch<{ access_token: string; username: string; role: string }>(
        "/auth/login",
        {
          method: "POST",
          body: JSON.stringify({ username, password }),
        }
      );
      localStorage.setItem("portal_token", res.access_token);
      localStorage.setItem("portal_username", res.username);
      localStorage.setItem("portal_role", res.role);
      router.push(res.role === "admin" ? "/admin" : "/");
    } catch {
      setError("Đăng nhập thất bại. Kiểm tra MSSV/mật khẩu hoặc kết nối Backend.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#0f3d7a] via-[#164e96] to-slate-900 flex items-center justify-center p-4">
      <div className="max-w-4xl w-full bg-white rounded-2xl shadow-2xl overflow-hidden grid grid-cols-1 md:grid-cols-2">
        <div className="p-8 bg-slate-50 border-r border-slate-200 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-3 text-[#0f3d7a] font-bold text-lg">
              <GraduationCap className="w-8 h-8" />
              CỔNG THÔNG TIN SINH VIÊN
            </div>
            <p className="mt-3 text-sm text-slate-600 leading-relaxed">
              Hệ thống quản lý học tập tập trung (hồ sơ, bảng điểm, khung CTĐT, thời khóa biểu,
              lịch thi) tích hợp Trợ lý AI hỏi đáp quy chế và gợi ý lộ trình học cá nhân hóa.
            </p>
          </div>
          <div className="mt-6 p-4 rounded-xl bg-blue-50 border border-blue-100 text-xs text-blue-900 space-y-1">
            <div className="font-bold">Tài khoản thử nghiệm (Seed Data):</div>
            <div>• Sinh viên: MSSV <code>21010001</code> / <code>password123</code></div>
            <div>• Quản trị viên: <code>admin</code> / <code>password123</code></div>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="p-8 space-y-5">
          <h1 className="text-xl font-bold text-slate-900">Đăng nhập hệ thống</h1>
          {error && (
            <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Mã sinh viên / Tài khoản
            </label>
            <div className="relative">
              <User className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
              <input
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full pl-9 pr-3 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
                required
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Mật khẩu</label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full pl-9 pr-3 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
                required
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 rounded-lg bg-[#0f3d7a] text-white font-semibold text-sm hover:bg-blue-800 disabled:opacity-50"
          >
            {loading ? "Đang xác thực..." : "ĐĂNG NHẬP"}
          </button>
        </form>
      </div>
    </div>
  );
}
