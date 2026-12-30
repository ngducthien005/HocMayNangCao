"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  BookOpen,
  Bot,
  CalendarDays,
  Compass,
  CreditCard,
  Database,
  FileSpreadsheet,
  GraduationCap,
  KeyRound,
  LayoutDashboard,
  LogIn,
  LogOut,
  Menu,
  MessageSquareText,
  Search,
  Settings2,
  ShieldCheck,
  ThumbsDown,
  UserCheck,
  Users,
  X,
} from "lucide-react";
import {
  AUTH_CHANGED_EVENT,
  clearAuthSession,
  fetchMe,
  getAuthUser,
  getToken,
  setAuthSession,
} from "@/lib/api";
import { useAiChat } from "@/components/AiChatContext";
import FloatingAiWidget from "@/components/FloatingAiWidget";

interface NavItem {
  label: string;
  href: string;
  matchPath: string;
  matchTab?: string;
  icon: React.ComponentType<{ className?: string }>;
}

const PORTAL_NAV: NavItem[] = [
  {
    label: "Tổng quan",
    href: "/",
    matchPath: "/",
    icon: LayoutDashboard,
  },
  {
    label: "Bảng điểm",
    href: "/academics?tab=grades",
    matchPath: "/academics",
    matchTab: "grades",
    icon: FileSpreadsheet,
  },
  {
    label: "Chương trình khung",
    href: "/academics?tab=curriculum",
    matchPath: "/academics",
    matchTab: "curriculum",
    icon: BookOpen,
  },
  {
    label: "TKB & Lịch thi",
    href: "/academics?tab=schedules",
    matchPath: "/academics",
    matchTab: "schedules",
    icon: CalendarDays,
  },
  {
    label: "Công nợ học phí",
    href: "/academics?tab=tuition",
    matchPath: "/academics",
    matchTab: "tuition",
    icon: CreditCard,
  },
  {
    label: "Hồ sơ sinh viên",
    href: "/profile",
    matchPath: "/profile",
    icon: UserCheck,
  },
];

export default function PortalShell({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const normalizedPath =
    pathname && pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname || "/";
  const isLoginPage = normalizedPath === "/login";
  const router = useRouter();
  const { openChat, isOpen } = useAiChat();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [authUser, setAuthUser] = useState<{
    username: string;
    role: string;
  } | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const isAdmin = authUser?.role === "admin";
  const isAdminRedirecting =
    isAdmin && ["/", "/academics", "/roadmap"].includes(normalizedPath);
  const isStudentRedirecting =
    Boolean(authUser) && !isAdmin && normalizedPath === "/admin";

  useEffect(() => {
    const syncAuth = () => {
      if (getToken() === "demo-local-token") {
        clearAuthSession();
      }
      const current = getAuthUser();
      setAuthUser(current);
      setAuthChecked(true);
      if (!current) {
        if (!isLoginPage) {
          router.replace("/login");
        }
        return;
      }
      if (isLoginPage) {
        router.replace(current.role === "admin" ? "/admin" : "/");
        return;
      }
      if (
        current.role === "admin" &&
        ["/", "/academics", "/roadmap"].includes(normalizedPath)
      ) {
        router.replace("/admin");
        return;
      }
      if (current.role !== "admin" && normalizedPath === "/admin") {
        router.replace("/");
      }
    };
    syncAuth();
    window.addEventListener(AUTH_CHANGED_EVENT, syncAuth);
    window.addEventListener("storage", syncAuth);
    return () => {
      window.removeEventListener(AUTH_CHANGED_EVENT, syncAuth);
      window.removeEventListener("storage", syncAuth);
    };
  }, [isLoginPage, normalizedPath, router]);

  // Xác thực phiên với Backend (GET /auth/me) khi có token.
  // 401 -> apiFetch tự clearAuthSession (redirect về /login qua syncAuth).
  // Lỗi mạng tạm thời -> bỏ qua, không đăng xuất.
  const sessionUsername = authUser?.username ?? null;
  useEffect(() => {
    if (isLoginPage || !sessionUsername) return;
    let cancelled = false;
    fetchMe()
      .then((me) => {
        if (cancelled) return;
        const token = getToken();
        const current = getAuthUser();
        if (token && current && me.role && me.role !== current.role) {
          setAuthSession(token, me.username || current.username, me.role);
        }
      })
      .catch(() => {
        // Bỏ qua lỗi tạm thời; 401 đã được apiFetch xử lý.
      });
    return () => {
      cancelled = true;
    };
  }, [isLoginPage, sessionUsername]);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [normalizedPath]);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileMenuOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileMenuOpen]);

  if (isLoginPage) {
    return <>{children}</>;
  }

  if (!authChecked || !authUser) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC] p-6 text-sm text-[#475569]">
        <div className="rounded-xl border border-[#CBD5E1] bg-white px-6 py-4 shadow-sm">
          Đang chuyển hướng đến trang đăng nhập...
        </div>
      </div>
    );
  }

  function handleLogout() {
    clearAuthSession();
    setAuthUser(null);
    router.push("/login");
  }

  function handleOpenChatAssistant() {
    if (normalizedPath === "/assistant") {
      document.getElementById("assistant-chat-input")?.focus();
      return;
    }
    openChat();
  }

  function handleGlobalSearch(e: React.FormEvent) {
    e.preventDefault();
    const q = searchQuery.trim();
    if (!q) return;
    if (normalizedPath === "/assistant") {
      openChat(q, true);
      document.getElementById("assistant-chat-input")?.focus();
    } else {
      openChat(q, true);
    }
    setSearchQuery("");
  }

  return (
    <div className="flex min-h-screen bg-[#F8FAFC] text-[#0F172A]">
      {/* Desktop Sticky Sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col bg-[#1E3A5F] text-slate-100 lg:sticky lg:top-0 lg:flex lg:h-screen">
        <SidebarContent
          pathname={normalizedPath}
          authUser={authUser}
          onOpenCornerChat={handleOpenChatAssistant}
          onLogout={handleLogout}
        />
      </aside>

      {/* Mobile Slide-Over Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/50"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 flex w-72 max-w-[85vw] flex-col bg-[#1E3A5F] text-slate-100 shadow-2xl">
            <div className="flex items-center justify-end border-b border-white/10 px-4 py-2">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Đóng thanh điều hướng"
                className="rounded-md p-1.5 text-slate-200 hover:bg-white/15 hover:text-white"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
            <SidebarContent
              pathname={normalizedPath}
              authUser={authUser}
              onOpenCornerChat={() => {
                setMobileMenuOpen(false);
                handleOpenChatAssistant();
              }}
              onNavigate={() => setMobileMenuOpen(false)}
              onLogout={handleLogout}
            />
          </aside>
        </div>
      )}

      {/* Main Content Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Sticky Top Utility Toolbar */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-[#CBD5E1] bg-white px-4 lg:px-6">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Mở menu điều hướng"
              className="inline-flex rounded-lg border border-[#CBD5E1] p-2 text-[#1E3A5F] transition-colors duration-150 hover:bg-[#E9EEF5] lg:hidden"
            >
              <Menu className="h-4 w-4" aria-hidden="true" />
            </button>

            {!isAdmin && (
              <form
                onSubmit={handleGlobalSearch}
                className="relative hidden max-w-md flex-1 sm:block"
              >
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#475569]"
                  aria-hidden="true"
                />
                <input
                  id="global-ai-search"
                  name="q"
                  type="text"
                  aria-label="Hỏi nhanh Trợ lý AI"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Hỏi nhanh quy chế, học bổng, IT1020 (Enter)..."
                  className="w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] py-1.5 pl-9 pr-3 text-sm text-[#0F172A] placeholder:text-[#475569] focus:border-[#2563EB] focus:bg-white focus:outline-none"
                />
              </form>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            <span className="hidden rounded-full border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-1 text-xs font-medium text-[#1E3A5F] md:inline-flex">
              HK2 2026-2027
            </span>

            {!isAdmin && normalizedPath !== "/admin" && (
              <button
                type="button"
                onClick={handleOpenChatAssistant}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors duration-150 ${
                  normalizedPath === "/assistant" || isOpen
                    ? "border-[#1E3A5F] bg-[#1E3A5F] text-white"
                    : "border-[#CBD5E1] bg-white text-[#1E3A5F] hover:bg-[#E9EEF5]"
                }`}
              >
                <Bot className="h-4 w-4" aria-hidden="true" />
                <span>Trợ lý AI</span>
              </button>
            )}

            <Link
              href={isAdmin ? "/admin" : "/profile"}
              className="inline-flex items-center gap-2 rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-1.5 text-xs font-semibold text-[#0F172A] transition-colors duration-150 hover:bg-[#E9EEF5]"
            >
              <span className="h-2 w-2 rounded-full bg-[#15803D]" />
              <span>{authUser.username}</span>
              {isAdmin && (
                <span className="rounded bg-[#1E3A5F]/10 px-1.5 py-0.5 text-[10px] font-semibold text-[#1E3A5F]">
                  Quản trị
                </span>
              )}
            </Link>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 lg:px-6">
          {isAdminRedirecting ? (
            <div className="rounded-xl border border-[#CBD5E1] bg-white p-6 text-sm text-[#475569]">
              Đang chuyển hướng sang Cổng Quản trị...
            </div>
          ) : isStudentRedirecting ? (
            <div className="rounded-xl border border-[#CBD5E1] bg-white p-6 text-sm text-[#475569]">
              Đang chuyển hướng sang Cổng Sinh viên...
            </div>
          ) : (
            children
          )}
        </main>
      </div>

      {/* Collapsible Bottom-Right Corner AI Chatbot */}
      <FloatingAiWidget />
    </div>
  );
}

function SidebarContent({
  pathname,
  authUser,
  onOpenCornerChat,
  onNavigate,
  onLogout,
}: {
  pathname: string;
  authUser: { username: string; role: string } | null;
  onOpenCornerChat: () => void;
  onNavigate?: () => void;
  onLogout: () => void;
}) {
  const isAdmin = authUser?.role === "admin";
  const isStudent = authUser?.role === "student";

  return (
    <div className="flex h-full flex-col justify-between overflow-y-auto px-3 py-4">
      <div className="space-y-6">
        {/* Brand */}
        <Link
          href={isAdmin ? "/admin" : "/"}
          onClick={onNavigate}
          className="flex items-center gap-3 px-2"
        >
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-white/15">
            {isAdmin ? (
              <ShieldCheck className="h-5 w-5 text-white" aria-hidden="true" />
            ) : (
              <GraduationCap className="h-5 w-5 text-white" aria-hidden="true" />
            )}
          </div>
          <div>
            <p className="text-sm font-bold leading-tight text-white">
              {isAdmin ? "Cổng Quản trị" : "Cổng Sinh viên"}
            </p>
            {isAdmin && (
              <p className="text-xs text-slate-300">
                Quản trị Đào tạo &amp; AI
              </p>
            )}
          </div>
        </Link>

        {isAdmin ? (
          <>
            {/* Admin Group 1: Quản trị Đào tạo */}
            <nav aria-label="Quản trị Đào tạo" className="space-y-1">
              <p className="px-2 pb-1 text-xs font-semibold uppercase tracking-wider text-slate-300">
                Quản trị Đào tạo
              </p>
              <React.Suspense fallback={null}>
                <AdminNavLinks pathname={pathname} onNavigate={onNavigate} />
              </React.Suspense>
            </nav>

            {/* Admin Group 2: Tài khoản & Kiểm thử */}
            <nav aria-label="Tài khoản và Kiểm thử" className="space-y-1">
              <p className="px-2 pb-1 text-xs font-semibold uppercase tracking-wider text-slate-300">
                Tài khoản &amp; Kiểm thử
              </p>
              <Link
                href="/profile"
                onClick={onNavigate}
                className={`flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium transition-colors duration-150 ${
                  pathname === "/profile"
                    ? "bg-white text-[#1E3A5F]"
                    : "text-slate-100 hover:bg-white/10"
                }`}
              >
                <KeyRound className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Tài khoản &amp; Đổi mật khẩu</span>
              </Link>
              <Link
                href="/assistant"
                onClick={onNavigate}
                className={`flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium transition-colors duration-150 ${
                  pathname === "/assistant"
                    ? "bg-white text-[#1E3A5F]"
                    : "text-slate-100 hover:bg-white/10"
                }`}
              >
                <Bot className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Kiểm thử Trợ lý AI</span>
              </Link>
            </nav>
          </>
        ) : (
          <>
            {/* Group 1: Student Portal */}
            <nav aria-label="Cổng Sinh viên" className="space-y-1">
              <p className="px-2 pb-1 text-xs font-semibold uppercase tracking-wider text-slate-300">
                Cổng Sinh viên
              </p>
              <React.Suspense fallback={null}>
                <PortalNavLinks pathname={pathname} onNavigate={onNavigate} />
              </React.Suspense>
            </nav>

            {/* Group 2: AI Assistant */}
            <nav aria-label="Trợ lý AI Học vụ" className="space-y-1">
              <p className="px-2 pb-1 text-xs font-semibold uppercase tracking-wider text-slate-300">
                Trợ lý AI Học vụ
              </p>
              <Link
                href="/roadmap"
                onClick={onNavigate}
                className={`flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium transition-colors duration-150 ${
                  pathname === "/roadmap"
                    ? "bg-white text-[#1E3A5F]"
                    : "text-slate-100 hover:bg-white/10"
                }`}
              >
                <Compass className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Lộ trình học tập</span>
              </Link>
              <button
                type="button"
                onClick={onOpenCornerChat}
                className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm font-medium text-slate-100 transition-colors duration-150 hover:bg-white/10"
              >
                <MessageSquareText className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Hỏi đáp Quy chế (AI)</span>
              </button>
              <Link
                href="/assistant"
                onClick={onNavigate}
                className={`flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium transition-colors duration-150 ${
                  pathname === "/assistant"
                    ? "bg-white text-[#1E3A5F]"
                    : "text-slate-100 hover:bg-white/10"
                }`}
              >
                <Bot className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Trợ lý AI toàn màn hình</span>
              </Link>
            </nav>

            {/* Group 3: Admin (hidden for logged-in students) */}
            {!isStudent && (
              <nav aria-label="Quản trị hệ thống" className="space-y-1">
                <p className="px-2 pb-1 text-xs font-semibold uppercase tracking-wider text-slate-300">
                  Quản trị Đào tạo
                </p>
                <Link
                  href="/admin"
                  onClick={onNavigate}
                  className={`flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium transition-colors duration-150 ${
                    pathname === "/admin"
                      ? "bg-white text-[#1E3A5F]"
                      : "text-slate-100 hover:bg-white/10"
                  }`}
                >
                  <Settings2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Quản trị</span>
                </Link>
              </nav>
            )}
          </>
        )}
      </div>

      {/* Footer Session Card */}
      <div className="mt-6 rounded-xl border border-white/15 bg-white/10 p-3">
        {authUser ? (
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold text-white">
                  {authUser.username}
                </p>
                <p className="text-xs text-slate-300">
                  Vai trò: {authUser.role === "admin" ? "Quản trị" : "Sinh viên"}
                </p>
              </div>
              <button
                type="button"
                onClick={onLogout}
                title="Đăng xuất"
                aria-label="Đăng xuất"
                className="rounded-md bg-white/10 p-1.5 text-slate-100 hover:bg-white/20"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        ) : (
          <Link
            href="/login"
            onClick={onNavigate}
            className="flex items-center justify-center gap-2 rounded-lg bg-white px-3 py-2 text-xs font-semibold text-[#1E3A5F] transition-colors duration-150 hover:bg-slate-100"
          >
            <LogIn className="h-4 w-4" aria-hidden="true" />
            <span>Đăng nhập tài khoản</span>
          </Link>
        )}
      </div>
    </div>
  );
}

const ADMIN_NAV = [
  {
    label: "Kho tài liệu RAG",
    href: "/admin?tab=knowledge",
    tab: "knowledge",
    icon: Database,
  },
  {
    label: "Phản hồi AI kém",
    href: "/admin?tab=feedback",
    tab: "feedback",
    icon: ThumbsDown,
  },
  {
    label: "Sinh viên & Đào tạo",
    href: "/admin?tab=portal",
    tab: "portal",
    icon: Users,
  },
];

function AdminNavLinks({
  pathname,
  onNavigate,
}: {
  pathname: string;
  onNavigate?: () => void;
}) {
  const searchParams = useSearchParams();
  const rawTab = searchParams.get("tab");
  const activeTab =
    rawTab === "feedback" || rawTab === "portal" ? rawTab : "knowledge";

  return (
    <>
      {ADMIN_NAV.map((item) => {
        const Icon = item.icon;
        const isActive = pathname === "/admin" && activeTab === item.tab;

        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            className={`flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium transition-colors duration-150 ${
              isActive
                ? "bg-white text-[#1E3A5F]"
                : "text-slate-100 hover:bg-white/10"
            }`}
          >
            <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{item.label}</span>
          </Link>
        );
      })}
    </>
  );
}

function PortalNavLinks({
  pathname,
  onNavigate,
}: {
  pathname: string;
  onNavigate?: () => void;
}) {
  const searchParams = useSearchParams();
  const activeTab = searchParams.get("tab") || "grades";

  return (
    <>
      {PORTAL_NAV.map((item) => {
        const Icon = item.icon;
        const isActive =
          item.matchPath === "/academics"
            ? pathname === "/academics" && activeTab === item.matchTab
            : pathname === item.matchPath;

        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            className={`flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium transition-colors duration-150 ${
              isActive
                ? "bg-white text-[#1E3A5F]"
                : "text-slate-100 hover:bg-white/10"
            }`}
          >
            <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{item.label}</span>
          </Link>
        );
      })}
    </>
  );
}
