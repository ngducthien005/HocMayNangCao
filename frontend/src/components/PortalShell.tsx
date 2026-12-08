"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BookOpen,
  Bot,
  Compass,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  ShieldCheck,
} from "lucide-react";
import { useEffect, useState } from "react";
import FloatingAiWidget from "./FloatingAiWidget";

const NAV_ITEMS = [
  { href: "/", label: "Trang chủ", icon: LayoutDashboard },
  { href: "/academics", label: "Học tập & Điểm", icon: BookOpen },
  { href: "/roadmap", label: "Lộ trình AI", icon: Compass },
  { href: "/assistant", label: "Trợ lý AI (RAG)", icon: Bot },
  { href: "/admin", label: "Quản trị (Admin)", icon: ShieldCheck },
];

export default function PortalShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [username, setUsername] = useState("21010001");

  useEffect(() => {
    const saved = localStorage.getItem("portal_username");
    if (saved) setUsername(saved);
  }, []);

  if (pathname === "/login") {
    return <>{children}</>;
  }

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-slate-100">
      {/* Sidebar kiểu cổng sinh viên */}
      <aside className="w-full md:w-64 bg-[#0f3d7a] text-white flex flex-col shrink-0">
        <div className="p-4 border-b border-blue-800/70 flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-white/15 flex items-center justify-center">
            <GraduationCap className="w-6 h-6 text-amber-300" />
          </div>
          <div>
            <div className="font-bold text-sm leading-tight">CỔNG SINH VIÊN</div>
            <div className="text-[11px] text-blue-200">Modular Monolith · AI</div>
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-x-auto flex md:block gap-2">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition whitespace-nowrap ${
                  active
                    ? "bg-white text-[#0f3d7a] shadow-sm"
                    : "text-blue-100 hover:bg-white/10"
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="hidden md:block p-3 border-t border-blue-800/70 text-xs text-blue-200">
          <div className="font-semibold text-white">Tài khoản: {username}</div>
          <Link
            href="/login"
            onClick={() => {
              localStorage.removeItem("portal_token");
            }}
            className="mt-2 inline-flex items-center gap-1.5 text-amber-200 hover:text-white"
          >
            <LogOut className="w-3.5 h-3.5" /> Đăng xuất / Đổi tài khoản
          </Link>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-14 bg-white border-b border-slate-200 px-6 flex items-center justify-between">
          <div className="text-sm font-semibold text-slate-700">
            Hệ thống Quản lý Sinh viên &amp; Trợ lý Học vụ AI
          </div>
          <div className="flex items-center gap-3 text-xs text-slate-500">
            <span className="px-2.5 py-1 rounded-full bg-blue-50 text-blue-700 font-medium">
              MSSV: {username}
            </span>
          </div>
        </header>

        <main className="flex-1 p-4 md:p-6 max-w-6xl w-full mx-auto">{children}</main>
      </div>

      {pathname !== "/assistant" && <FloatingAiWidget />}
    </div>
  );
}
