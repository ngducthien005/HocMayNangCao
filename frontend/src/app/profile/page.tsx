"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  Building2,
  CheckCircle2,
  CreditCard,
  GraduationCap,
  KeyRound,
  Lock,
  Mail,
  Phone,
  Save,
  ShieldCheck,
  UserCheck,
} from "lucide-react";
import {
  ApiHttpError,
  changePassword,
  fetchAnnouncements,
  fetchProfile,
  getAuthUser,
  getToken,
  updateProfile,
  type StudentProfileDTO,
} from "@/lib/api";
import { DEMO_PROFILE } from "@/lib/demoData";

export default function ProfilePage() {
  const [authUser, setAuthUser] = useState<{
    username: string;
    role: string;
  } | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [profile, setProfile] = useState<StudentProfileDTO>(DEMO_PROFILE);
  const [email, setEmail] = useState(DEMO_PROFILE.email || "");
  const [phone, setPhone] = useState(DEMO_PROFILE.phone || "");
  const [saving, setSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [isDemo, setIsDemo] = useState(true);

  const [oldPassword, setOldPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [changingPw, setChangingPw] = useState(false);
  const [pwFeedback, setPwFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  useEffect(() => {
    const current = getAuthUser();
    setAuthUser(current);
    setAuthChecked(true);

    if (current?.role === "admin") {
      const token = getToken();
      if (!token || token === "demo-local-token") {
        setIsDemo(true);
        return;
      }
      let active = true;
      fetchAnnouncements()
        .then(() => {
          if (active) setIsDemo(false);
        })
        .catch(() => {
          if (active) setIsDemo(true);
        });
      return () => {
        active = false;
      };
    }

    let active = true;
    fetchProfile()
      .then((res) => {
        if (active) {
          setProfile(res);
          setEmail(res.email || "");
          setPhone(res.phone || "");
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

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setStatusMessage(null);
    try {
      const updated = await updateProfile({
        email: email.trim(),
        phone: phone.trim(),
      });
      setProfile(updated);
      setEmail(updated.email || "");
      setPhone(updated.phone || "");
      setIsDemo(false);
      setStatusMessage("Đã cập nhật thông tin liên hệ sinh viên lên hệ thống.");
    } catch (err) {
      if (!isDemo && err instanceof ApiHttpError) {
        setStatusMessage(`Lỗi cập nhật hồ sơ: ${err.message}`);
      } else {
        setProfile((prev) => ({
          ...prev,
          email: email.trim() || null,
          phone: phone.trim() || null,
        }));
        setStatusMessage(
          "Đã cập nhật thông tin liên hệ trên giao diện (chế độ Demo cục bộ)."
        );
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    setPwFeedback(null);

    if (newPassword.length < 6) {
      setPwFeedback({
        type: "error",
        text: "Mật khẩu mới phải có ít nhất 6 ký tự.",
      });
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwFeedback({
        type: "error",
        text: "Mật khẩu xác nhận không khớp với mật khẩu mới.",
      });
      return;
    }
    if (newPassword === oldPassword) {
      setPwFeedback({
        type: "error",
        text: "Mật khẩu mới phải khác mật khẩu hiện tại.",
      });
      return;
    }

    setChangingPw(true);
    const token = getToken();
    try {
      if (!token || token === "demo-local-token") {
        throw new Error("DEMO_MODE");
      }
      const res = await changePassword(oldPassword, newPassword);
      setPwFeedback({ type: "success", text: res.message });
      setOldPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "";
      if (msg === "DEMO_MODE" || isDemo) {
        setPwFeedback({
          type: "success",
          text: "Đã xác nhận đổi mật khẩu ở chế độ Demo cục bộ (đăng nhập Backend thật để lưu DB).",
        });
        setOldPassword("");
        setNewPassword("");
        setConfirmPassword("");
      } else {
        setPwFeedback({
          type: "error",
          text: msg || "Không thể đổi mật khẩu. Vui lòng kiểm tra lại.",
        });
      }
    } finally {
      setChangingPw(false);
    }
  }

  if (!authChecked) {
    return (
      <div className="rounded-xl border border-[#CBD5E1] bg-white p-6 text-sm text-[#475569]">
        Đang tải thông tin tài khoản...
      </div>
    );
  }

  const isAdmin = authUser?.role === "admin";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#0F172A]">
            {isAdmin ? "Tài khoản Quản trị viên" : "Hồ sơ sinh viên (FR7)"}
          </h1>
          <p className="text-sm text-[#475569]">
            {isAdmin
              ? "Thông tin phiên đăng nhập quản trị và thiết lập bảo mật tài khoản"
              : "Thông tin hành chính, chương trình đào tạo và liên hệ nhận thông báo học vụ"}
          </p>
        </div>
        {isDemo && (
          <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-medium text-[#A16207]">
            Chế độ Demo cục bộ
          </span>
        )}
      </div>

      {isAdmin ? (
        <section className="rounded-xl border border-[#CBD5E1] bg-white p-6">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#CBD5E1] pb-4">
            <div className="flex items-center gap-4">
              <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-[#1E3A5F] text-white">
                <ShieldCheck className="h-7 w-7" aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-[#0F172A]">
                  {authUser.username}
                </h2>
                <p className="text-sm text-[#475569]">
                  Vai trò: <span className="font-semibold text-[#1E3A5F]">Quản trị viên hệ thống (admin)</span>
                </p>
              </div>
            </div>

            <Link
              href="/admin"
              className="inline-flex items-center gap-2 rounded-lg bg-[#1E3A5F] px-4 py-2 text-xs font-semibold text-white transition-colors duration-150 hover:bg-[#162B47]"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Quay lại trang Quản trị</span>
            </Link>
          </div>

          <dl className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] p-3.5">
              <dt className="text-xs font-semibold text-[#475569]">
                Tên đăng nhập
              </dt>
              <dd className="mt-1 font-mono-code text-sm font-semibold text-[#0F172A]">
                {authUser.username}
              </dd>
            </div>

            <div className="rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] p-3.5">
              <dt className="text-xs font-semibold text-[#475569]">
                Trạng thái kết nối
              </dt>
              <dd className="mt-1 text-sm font-semibold text-[#0F172A]">
                {isDemo
                  ? "Chế độ Demo cục bộ (chưa kết nối Backend thật)"
                  : "Đã xác thực với Backend"}
              </dd>
            </div>
          </dl>
        </section>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Read-only Academic Identity */}
        <section className="rounded-xl border border-[#CBD5E1] bg-white p-6 lg:col-span-7">
          <div className="flex items-center gap-4 border-b border-[#CBD5E1] pb-4">
            <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-[#1E3A5F] text-white">
              <UserCheck className="h-7 w-7" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-[#0F172A]">
                {profile.full_name}
              </h2>
              <p className="text-sm text-[#475569]">
                MSSV: <span className="font-mono-code font-semibold text-[#1E3A5F]">{profile.student_code}</span> · Lớp {profile.class_name}
              </p>
            </div>
          </div>

          <dl className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] p-3.5">
              <dt className="flex items-center gap-1.5 text-xs font-semibold text-[#475569]">
                <GraduationCap className="h-4 w-4 text-[#1E3A5F]" aria-hidden="true" />
                Chương trình đào tạo
              </dt>
              <dd className="mt-1 text-sm font-semibold text-[#0F172A]">
                {profile.program_name}
              </dd>
              <dd className="text-xs text-[#475569]">
                Mã CTĐT: {profile.program_code} · Khóa {profile.cohort}
              </dd>
            </div>

            <div className="rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] p-3.5">
              <dt className="flex items-center gap-1.5 text-xs font-semibold text-[#475569]">
                <Building2 className="h-4 w-4 text-[#1E3A5F]" aria-hidden="true" />
                Cố vấn học tập
              </dt>
              <dd className="mt-1 text-sm font-semibold text-[#0F172A]">
                {profile.advisor_name || "Chưa phân công"}
              </dd>
              <dd className="text-xs text-[#475569]">Khoa Công nghệ Thông tin</dd>
            </div>

            <div className="rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] p-3.5 sm:col-span-2">
              <dt className="flex items-center gap-1.5 text-xs font-semibold text-[#475569]">
                <CreditCard className="h-4 w-4 text-[#1E3A5F]" aria-hidden="true" />
                Tài khoản ngân hàng liên kết (Nhận học bổng / Hoàn học phí)
              </dt>
              <dd className="mt-1 text-sm font-semibold text-[#0F172A]">
                {profile.bank_account_masked || "Chưa liên kết"}
              </dd>
            </div>
          </dl>
        </section>

        {/* Editable Contact Form */}
        <section className="rounded-xl border border-[#CBD5E1] bg-white p-6 lg:col-span-5">
          <h2 className="text-base font-semibold text-[#0F172A]">
            Cập nhật thông tin liên hệ
          </h2>
          <p className="mt-1 text-xs text-[#475569]">
            Lưu ý: Email và số điện thoại được dùng để gửi cảnh báo học vụ và xác thực tài khoản.
          </p>

          <form onSubmit={handleSave} className="mt-5 space-y-4">
            <div>
              <label
                htmlFor="email"
                className="block text-xs font-semibold text-[#0F172A]"
              >
                Email sinh viên
              </label>
              <div className="relative mt-1.5">
                <Mail
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#475569]"
                  aria-hidden="true"
                />
                <input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] py-2 pl-9 pr-3 text-sm text-[#0F172A] focus:border-[#2563EB] focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="phone"
                className="block text-xs font-semibold text-[#0F172A]"
              >
                Số điện thoại di động
              </label>
              <div className="relative mt-1.5">
                <Phone
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#475569]"
                  aria-hidden="true"
                />
                <input
                  id="phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] py-2 pl-9 pr-3 text-sm text-[#0F172A] focus:border-[#2563EB] focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            {statusMessage && (
              <div className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-[#15803D]">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{statusMessage}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={saving}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#1E3A5F] px-4 py-2.5 text-sm font-semibold text-white transition-colors duration-150 hover:bg-[#162B47] disabled:opacity-50"
            >
              <Save className="h-4 w-4" aria-hidden="true" />
              <span>{saving ? "Đang lưu..." : "Lưu thay đổi liên hệ"}</span>
            </button>
          </form>
        </section>
      </div>
      )}

      {/* Change Password Card */}
      <section className="rounded-xl border border-[#CBD5E1] bg-white p-6">
        <div className="flex items-center gap-2 border-b border-[#CBD5E1] pb-3">
          <KeyRound className="h-5 w-5 text-[#1E3A5F]" aria-hidden="true" />
          <div>
            <h2 className="text-base font-semibold text-[#0F172A]">
              Đổi mật khẩu tài khoản
            </h2>
            <p className="text-xs text-[#475569]">
              {isAdmin
                ? "Bảo vệ tài khoản Quản trị viên bằng mật khẩu mạnh (tối thiểu 6 ký tự)"
                : "Bảo vệ tài khoản Cổng Sinh viên bằng mật khẩu mạnh (tối thiểu 6 ký tự)"}
            </p>
          </div>
        </div>

        <form
          onSubmit={handleChangePassword}
          className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3"
        >
          <div>
            <label
              htmlFor="oldPassword"
              className="block text-xs font-semibold text-[#0F172A]"
            >
              Mật khẩu hiện tại
            </label>
            <div className="relative mt-1.5">
              <Lock
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#475569]"
                aria-hidden="true"
              />
              <input
                id="oldPassword"
                type="password"
                required
                value={oldPassword}
                onChange={(e) => setOldPassword(e.target.value)}
                className="w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] py-2 pl-9 pr-3 text-sm text-[#0F172A] focus:border-[#2563EB] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="newPassword"
              className="block text-xs font-semibold text-[#0F172A]"
            >
              Mật khẩu mới
            </label>
            <input
              id="newPassword"
              type="password"
              required
              minLength={6}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-sm text-[#0F172A] focus:border-[#2563EB] focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="confirmPassword"
              className="block text-xs font-semibold text-[#0F172A]"
            >
              Xác nhận mật khẩu mới
            </label>
            <input
              id="confirmPassword"
              type="password"
              required
              minLength={6}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-sm text-[#0F172A] focus:border-[#2563EB] focus:bg-white focus:outline-none"
            />
          </div>

          {pwFeedback && (
            <div
              className={`flex items-start gap-2 rounded-lg border p-3 text-xs md:col-span-3 ${
                pwFeedback.type === "success"
                  ? "border-emerald-200 bg-emerald-50 text-[#15803D]"
                  : "border-red-200 bg-red-50 text-[#DC2626]"
              }`}
            >
              {pwFeedback.type === "success" ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              ) : (
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              )}
              <span>{pwFeedback.text}</span>
            </div>
          )}

          <div className="md:col-span-3">
            <button
              type="submit"
              disabled={changingPw}
              className="inline-flex items-center gap-2 rounded-lg bg-[#1E3A5F] px-5 py-2.5 text-sm font-semibold text-white transition-colors duration-150 hover:bg-[#162B47] disabled:opacity-50"
            >
              <KeyRound className="h-4 w-4" aria-hidden="true" />
              <span>{changingPw ? "Đang cập nhật..." : "Đổi mật khẩu"}</span>
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
