"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Megaphone,
  Pencil,
  Pin,
  Search,
  Trash2,
  UserPlus,
} from "lucide-react";
import {
  createAdminStudent,
  createAnnouncement,
  deleteAdminStudent,
  deleteAnnouncement,
  fetchAnnouncements,
  updateAdminStudent,
  updateAnnouncement,
  type AdminStudentDTO,
  type AnnouncementDTO,
  type ProgramSummaryDTO,
} from "@/lib/api";
import { DEMO_ANNOUNCEMENTS } from "@/lib/demoData";

export default function StudentsAnnouncementsTab({
  students,
  setStudents,
  programs,
  isDemo,
  onNotify,
  onRefreshPrograms,
}: {
  students: AdminStudentDTO[];
  setStudents: React.Dispatch<React.SetStateAction<AdminStudentDTO[]>>;
  programs: ProgramSummaryDTO[];
  isDemo: boolean;
  onNotify: (msg: string, isError?: boolean) => void;
  onRefreshPrograms?: () => void;
}) {
  const [studentQuery, setStudentQuery] = useState("");
  const [newStCode, setNewStCode] = useState("");
  const [newStName, setNewStName] = useState("");
  const [newStClass, setNewStClass] = useState("67IT1");
  const [newStCohort, setNewStCohort] = useState("K67");
  const [newStProgramCode, setNewStProgramCode] = useState(
    programs[0]?.code || "CNTT-K66"
  );
  const [newStEmail, setNewStEmail] = useState("");
  const [newStPassword, setNewStPassword] = useState("password123");
  const [editingStudentId, setEditingStudentId] = useState<number | null>(null);
  const [editStName, setEditStName] = useState("");
  const [editStClass, setEditStClass] = useState("");
  const [editStCohort, setEditStCohort] = useState("");
  const [editStProgramCode, setEditStProgramCode] = useState("");
  const [editStEmail, setEditStEmail] = useState("");

  useEffect(() => {
    if (programs.length === 0) return;
    setNewStProgramCode((prev) =>
      programs.some((p) => p.code === prev) ? prev : programs[0].code
    );
  }, [programs]);

  const [announcements, setAnnouncements] =
    useState<AnnouncementDTO[]>(DEMO_ANNOUNCEMENTS);
  const [annTitle, setAnnTitle] = useState("");
  const [annCategory, setAnnCategory] = useState("Đào tạo");
  const [annContent, setAnnContent] = useState("");
  const [annPinned, setAnnPinned] = useState(true);

  useEffect(() => {
    fetchAnnouncements()
      .then((res) => setAnnouncements(res))
      .catch(() => setAnnouncements(DEMO_ANNOUNCEMENTS));
  }, []);

  const filteredStudents = useMemo(() => {
    const q = studentQuery.trim().toLowerCase();
    if (!q) return students;
    return students.filter(
      (s) =>
        s.student_code.toLowerCase().includes(q) ||
        s.full_name.toLowerCase().includes(q) ||
        s.class_name.toLowerCase().includes(q)
    );
  }, [students, studentQuery]);

  async function handleCreateStudent(e: React.FormEvent) {
    e.preventDefault();
    if (!newStCode.trim() || !newStName.trim()) return;
    const chosenProgramCode = newStProgramCode || programs[0]?.code || "CNTT-K66";
    try {
      const created = await createAdminStudent({
        student_code: newStCode.trim(),
        full_name: newStName.trim(),
        class_name: newStClass.trim(),
        cohort: newStCohort.trim(),
        program_code: chosenProgramCode,
        password: newStPassword,
        email: newStEmail.trim() || null,
      });
      setStudents((prev) => [...prev, created]);
      onRefreshPrograms?.();
      onNotify(`Đã tạo sinh viên ${created.student_code} - ${created.full_name} (${chosenProgramCode}).`);
      setNewStCode("");
      setNewStName("");
      setNewStEmail("");
    } catch (err) {
      if (isDemo) {
        const demoItem: AdminStudentDTO = {
          id: Date.now(),
          student_code: newStCode.trim(),
          full_name: newStName.trim(),
          class_name: newStClass.trim(),
          cohort: newStCohort.trim(),
          program_code: chosenProgramCode,
          email: newStEmail.trim() || `${newStCode.trim()}@st.huce.edu.vn`,
        };
        setStudents((prev) => [...prev, demoItem]);
        onNotify(`Đã thêm sinh viên ${demoItem.student_code} (Chế độ Demo).`);
        setNewStCode("");
        setNewStName("");
        setNewStEmail("");
      } else {
        onNotify(err instanceof Error ? err.message : "Không thể tạo sinh viên.", true);
      }
    }
  }

  async function handleSaveStudentEdit(studentId: number) {
    try {
      const updated = await updateAdminStudent(studentId, {
        full_name: editStName.trim(),
        class_name: editStClass.trim(),
        cohort: editStCohort.trim(),
        program_code: editStProgramCode || undefined,
        email: editStEmail.trim() || null,
      });
      setStudents((prev) => prev.map((s) => (s.id === studentId ? updated : s)));
      onRefreshPrograms?.();
      setEditingStudentId(null);
      onNotify(`Đã cập nhật hồ sơ sinh viên ${updated.student_code}.`);
    } catch (err) {
      if (isDemo) {
        setStudents((prev) =>
          prev.map((s) =>
            s.id === studentId
              ? {
                  ...s,
                  full_name: editStName.trim(),
                  class_name: editStClass.trim(),
                  cohort: editStCohort.trim(),
                  program_code: editStProgramCode || s.program_code,
                  email: editStEmail.trim() || null,
                }
              : s
          )
        );
        setEditingStudentId(null);
        onNotify("Đã cập nhật hồ sơ sinh viên (Chế độ Demo).");
      } else {
        onNotify(err instanceof Error ? err.message : "Không thể sửa sinh viên.", true);
      }
    }
  }

  async function handleDeleteStudent(student: AdminStudentDTO) {
    try {
      await deleteAdminStudent(student.id);
      setStudents((prev) => prev.filter((s) => s.id !== student.id));
      onRefreshPrograms?.();
      onNotify(`Đã xóa sinh viên ${student.student_code}.`);
    } catch (err) {
      if (isDemo) {
        setStudents((prev) => prev.filter((s) => s.id !== student.id));
        onNotify(`Đã xóa sinh viên ${student.student_code} (Chế độ Demo).`);
      } else {
        onNotify(err instanceof Error ? err.message : "Không thể xóa sinh viên.", true);
      }
    }
  }

  async function handlePublishAnnouncement(e: React.FormEvent) {
    e.preventDefault();
    if (!annTitle.trim() || !annContent.trim()) return;
    try {
      const created = await createAnnouncement({
        title: annTitle.trim(),
        category: annCategory,
        content: annContent.trim(),
        is_pinned: annPinned,
      });
      setAnnouncements((prev) => [created, ...prev]);
      onNotify("Đã đăng thông báo mới lên Cổng Sinh viên.");
      setAnnTitle("");
      setAnnContent("");
    } catch (err) {
      if (isDemo) {
        const demoAnn: AnnouncementDTO = {
          id: Date.now(),
          title: annTitle.trim(),
          category: annCategory,
          content: annContent.trim(),
          is_pinned: annPinned,
          published_at: new Date().toISOString(),
        };
        setAnnouncements((prev) => [demoAnn, ...prev]);
        onNotify("Đã mô phỏng đăng thông báo thành công (Chế độ Demo).");
        setAnnTitle("");
        setAnnContent("");
      } else {
        onNotify(err instanceof Error ? err.message : "Không thể đăng thông báo.", true);
      }
    }
  }

  async function handleTogglePinAnnouncement(item: AnnouncementDTO) {
    try {
      const updated = await updateAnnouncement(item.id, {
        is_pinned: !item.is_pinned,
      });
      setAnnouncements((prev) =>
        prev.map((a) => (a.id === item.id ? updated : a))
      );
      onNotify(updated.is_pinned ? "Đã ghim thông báo." : "Đã bỏ ghim thông báo.");
    } catch (err) {
      if (isDemo) {
        setAnnouncements((prev) =>
          prev.map((a) =>
            a.id === item.id ? { ...a, is_pinned: !a.is_pinned } : a
          )
        );
        onNotify("Đã thay đổi trạng thái ghim (Chế độ Demo).");
      } else {
        onNotify(err instanceof Error ? err.message : "Không thể cập nhật thông báo.", true);
      }
    }
  }

  async function handleDeleteAnnouncement(id: number) {
    try {
      await deleteAnnouncement(id);
      setAnnouncements((prev) => prev.filter((a) => a.id !== id));
      onNotify("Đã xóa thông báo.");
    } catch (err) {
      if (isDemo) {
        setAnnouncements((prev) => prev.filter((a) => a.id !== id));
        onNotify("Đã xóa thông báo (Chế độ Demo).");
      } else {
        onNotify(err instanceof Error ? err.message : "Không thể xóa thông báo.", true);
      }
    }
  }

  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-[#CBD5E1] bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-bold text-[#0F172A]">
            Danh sách sinh viên ({filteredStudents.length})
          </h2>
          <div className="relative w-full sm:w-64">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#475569]"
              aria-hidden="true"
            />
            <input
              type="text"
              value={studentQuery}
              onChange={(e) => setStudentQuery(e.target.value)}
              placeholder="Tìm MSSV, họ tên, lớp..."
              className="w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] py-1.5 pl-9 pr-3 text-xs text-[#0F172A]"
            />
          </div>
        </div>

        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[640px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[#CBD5E1] text-xs font-semibold uppercase text-[#475569]">
                <th className="py-2 pr-4">MSSV</th>
                <th className="py-2 pr-4">Họ và tên</th>
                <th className="py-2 pr-4">Lớp</th>
                <th className="py-2 pr-4">Khóa</th>
                <th className="py-2 pr-4">CTĐT</th>
                <th className="py-2 pr-4">Email</th>
                <th className="py-2 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredStudents.map((s) => {
                const editing = editingStudentId === s.id;
                return (
                  <tr key={s.id}>
                    <td className="font-mono-code py-2.5 pr-4 text-xs font-semibold text-[#1E3A5F]">
                      {s.student_code}
                    </td>
                    <td className="py-2.5 pr-4 font-medium text-[#0F172A]">
                      {editing ? (
                        <input
                          type="text"
                          value={editStName}
                          onChange={(e) => setEditStName(e.target.value)}
                          className="w-full rounded border border-[#2563EB] px-2 py-1 text-xs"
                        />
                      ) : (
                        s.full_name
                      )}
                    </td>
                    <td className="py-2.5 pr-4 text-xs">
                      {editing ? (
                        <input
                          type="text"
                          value={editStClass}
                          onChange={(e) => setEditStClass(e.target.value)}
                          className="w-20 rounded border border-[#2563EB] px-2 py-1 text-xs"
                        />
                      ) : (
                        s.class_name
                      )}
                    </td>
                    <td className="py-2.5 pr-4 text-xs">
                      {editing ? (
                        <input
                          type="text"
                          value={editStCohort}
                          onChange={(e) => setEditStCohort(e.target.value)}
                          className="w-16 rounded border border-[#2563EB] px-2 py-1 text-xs"
                        />
                      ) : (
                        s.cohort
                      )}
                    </td>
                    <td className="py-2.5 pr-4 text-xs">
                      {editing ? (
                        <select
                          value={editStProgramCode}
                          onChange={(e) => setEditStProgramCode(e.target.value)}
                          className="rounded border border-[#2563EB] bg-white px-2 py-1 text-xs text-[#0F172A]"
                        >
                          {programs.map((p) => (
                            <option key={p.id} value={p.code}>
                              {p.code}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <span className="font-mono-code rounded bg-[#E9EEF5] px-2 py-0.5 text-xs font-semibold text-[#1E3A5F]">
                          {s.program_code || "-"}
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 pr-4 text-xs text-[#475569]">
                      {editing ? (
                        <input
                          type="email"
                          value={editStEmail}
                          onChange={(e) => setEditStEmail(e.target.value)}
                          className="w-full rounded border border-[#2563EB] px-2 py-1 text-xs"
                        />
                      ) : (
                        s.email || "-"
                      )}
                    </td>
                    <td className="py-2.5 text-right">
                      {editing ? (
                        <div className="inline-flex gap-1">
                          <button
                            type="button"
                            onClick={() => void handleSaveStudentEdit(s.id)}
                            className="rounded bg-[#1E3A5F] px-2 py-1 text-xs font-semibold text-white"
                          >
                            Lưu
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingStudentId(null)}
                            className="rounded border border-[#CBD5E1] px-2 py-1 text-xs"
                          >
                            Hủy
                          </button>
                        </div>
                      ) : (
                        <div className="inline-flex gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingStudentId(s.id);
                              setEditStName(s.full_name);
                              setEditStClass(s.class_name);
                              setEditStCohort(s.cohort);
                              setEditStProgramCode(
                                s.program_code || programs[0]?.code || ""
                              );
                              setEditStEmail(s.email || "");
                            }}
                            aria-label={`Sửa sinh viên ${s.student_code}`}
                            className="rounded p-1.5 text-[#475569] hover:bg-[#E9EEF5] hover:text-[#1E3A5F]"
                          >
                            <Pencil className="h-4 w-4" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDeleteStudent(s)}
                            aria-label={`Xóa sinh viên ${s.student_code}`}
                            className="rounded p-1.5 text-[#475569] hover:bg-red-50 hover:text-[#DC2626]"
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <form
          onSubmit={handleCreateStudent}
          className="space-y-3 rounded-xl border border-[#CBD5E1] bg-white p-5"
        >
          <div className="flex items-center gap-2">
            <UserPlus className="h-4 w-4 text-[#1E3A5F]" aria-hidden="true" />
            <h2 className="text-base font-bold text-[#0F172A]">
              Tạo hồ sơ &amp; tài khoản sinh viên mới
            </h2>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <input
              type="text"
              required
              value={newStCode}
              onChange={(e) => setNewStCode(e.target.value)}
              placeholder="MSSV (VD: 22010205)"
              className="rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-sm text-[#0F172A]"
            />
            <input
              type="text"
              required
              value={newStName}
              onChange={(e) => setNewStName(e.target.value)}
              placeholder="Họ và tên..."
              className="rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-sm text-[#0F172A]"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <input
              type="text"
              required
              value={newStClass}
              onChange={(e) => setNewStClass(e.target.value)}
              placeholder="Lớp (VD: 67IT1)"
              className="rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-sm text-[#0F172A]"
            />
            <input
              type="text"
              required
              value={newStCohort}
              onChange={(e) => setNewStCohort(e.target.value)}
              placeholder="Khóa (VD: K67)"
              className="rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-sm text-[#0F172A]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#475569]">
              Chương trình đào tạo (Ngành / Khóa)
            </label>
            <select
              required
              value={newStProgramCode}
              onChange={(e) => setNewStProgramCode(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-sm text-[#0F172A]"
            >
              {programs.map((p) => (
                <option key={p.id} value={p.code}>
                  {p.code} - {p.name}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <input
              type="email"
              value={newStEmail}
              onChange={(e) => setNewStEmail(e.target.value)}
              placeholder="Email sinh viên (tùy chọn)"
              className="rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-sm text-[#0F172A]"
            />
            <input
              type="password"
              required
              minLength={6}
              value={newStPassword}
              onChange={(e) => setNewStPassword(e.target.value)}
              placeholder="Mật khẩu khởi tạo"
              className="rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-sm text-[#0F172A]"
            />
          </div>
          <button
            type="submit"
            className="rounded-lg bg-[#1E3A5F] px-4 py-2 text-sm font-semibold text-white hover:bg-[#162B47]"
          >
            Tạo sinh viên đồng bộ
          </button>
        </form>

        <form
          onSubmit={handlePublishAnnouncement}
          className="space-y-3 rounded-xl border border-[#CBD5E1] bg-white p-5"
        >
          <div className="flex items-center gap-2">
            <Megaphone className="h-4 w-4 text-[#1E3A5F]" aria-hidden="true" />
            <h2 className="text-base font-bold text-[#0F172A]">
              Đăng thông báo Cổng Sinh viên
            </h2>
          </div>
          <input
            type="text"
            required
            value={annTitle}
            onChange={(e) => setAnnTitle(e.target.value)}
            placeholder="Tiêu đề thông báo..."
            className="w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-sm text-[#0F172A]"
          />
          <div className="flex items-center gap-3">
            <select
              value={annCategory}
              onChange={(e) => setAnnCategory(e.target.value)}
              aria-label="Danh mục thông báo"
              className="rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-xs text-[#0F172A]"
            >
              <option value="Đào tạo">Đào tạo</option>
              <option value="Công tác sinh viên">Công tác sinh viên</option>
              <option value="Khảo thí">Khảo thí</option>
              <option value="Tài chính">Tài chính</option>
            </select>
            <label className="flex items-center gap-2 text-xs font-medium text-[#0F172A]">
              <input
                type="checkbox"
                checked={annPinned}
                onChange={(e) => setAnnPinned(e.target.checked)}
                className="h-4 w-4 accent-[#1E3A5F]"
              />
              Ghim lên đầu trang chủ
            </label>
          </div>
          <textarea
            required
            rows={3}
            value={annContent}
            onChange={(e) => setAnnContent(e.target.value)}
            placeholder="Nội dung chi tiết thông báo..."
            className="w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-sm text-[#0F172A]"
          />
          <button
            type="submit"
            className="rounded-lg bg-[#1E3A5F] px-4 py-2 text-sm font-semibold text-white hover:bg-[#162B47]"
          >
            Phát hành thông báo
          </button>
        </form>
      </div>

      <section className="rounded-xl border border-[#CBD5E1] bg-white p-5">
        <h2 className="text-base font-bold text-[#0F172A]">
          Quản lý Thông báo đã phát hành ({announcements.length})
        </h2>
        <div className="mt-3 space-y-2.5">
          {announcements.map((ann) => (
            <div
              key={ann.id}
              className="flex flex-col justify-between gap-3 rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] p-3 sm:flex-row sm:items-center"
            >
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded bg-[#E9EEF5] px-2 py-0.5 text-xs font-semibold text-[#1E3A5F]">
                    {ann.category}
                  </span>
                  {ann.is_pinned && (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#A16207]">
                      <Pin className="h-3 w-3" aria-hidden="true" />
                      Đang ghim
                    </span>
                  )}
                </div>
                <p className="mt-1 text-sm font-semibold text-[#0F172A]">
                  {ann.title}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => void handleTogglePinAnnouncement(ann)}
                  className="rounded border border-[#CBD5E1] bg-white px-2.5 py-1 text-xs font-semibold text-[#1E3A5F] hover:bg-[#E9EEF5]"
                >
                  {ann.is_pinned ? "Bỏ ghim" : "Ghim"}
                </button>
                <button
                  type="button"
                  onClick={() => void handleDeleteAnnouncement(ann.id)}
                  aria-label={`Xóa thông báo ${ann.title}`}
                  className="rounded p-1.5 text-[#475569] hover:bg-red-50 hover:text-[#DC2626]"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
