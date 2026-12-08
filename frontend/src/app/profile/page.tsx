"use client";

import React, { useEffect, useState } from "react";
import {
  Building2,
  CheckCircle2,
  CreditCard,
  GraduationCap,
  Mail,
  Phone,
  Save,
  UserCheck,
} from "lucide-react";
import {
  fetchProfile,
  updateProfile,
  type StudentProfileDTO,
} from "@/lib/api";
import { DEMO_PROFILE } from "@/lib/demoData";

export default function ProfilePage() {
  const [profile, setProfile] = useState<StudentProfileDTO>(DEMO_PROFILE);
  const [email, setEmail] = useState(DEMO_PROFILE.email || "");
  const [phone, setPhone] = useState(DEMO_PROFILE.phone || "");
  const [saving, setSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [isDemo, setIsDemo] = useState(true);

  useEffect(() => {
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
        email: email.trim() || null,
        phone: phone.trim() || null,
      });
      setProfile(updated);
      setIsDemo(false);
      setStatusMessage("Đã cập nhật thông tin liên hệ sinh viên lên hệ thống.");
    } catch {
      setProfile((prev) => ({
        ...prev,
        email: email.trim() || null,
        phone: phone.trim() || null,
      }));
      setStatusMessage(
        "Đã cập nhật thông tin liên hệ trên giao diện (chế độ Demo cục bộ)."
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#0F172A]">
            Hồ sơ sinh viên (FR7)
          </h1>
          <p className="text-sm text-[#475569]">
            Thông tin hành chính, chương trình đào tạo và liên hệ nhận thông báo học vụ
          </p>
        </div>
        {isDemo && (
          <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-medium text-[#A16207]">
            Chế độ Demo cục bộ
          </span>
        )}
      </div>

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
    </div>
  );
}
