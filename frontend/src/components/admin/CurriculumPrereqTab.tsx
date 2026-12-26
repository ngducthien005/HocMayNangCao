"use client";

import React, { useState } from "react";
import {
  BookPlus,
  GitBranch,
  Pencil,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import {
  addPrerequisite,
  createCourse,
  deleteCourse,
  removePrerequisite,
  updateCourse,
  type CourseDTO,
} from "@/lib/api";

export default function CurriculumPrereqTab({
  courses,
  setCourses,
  isDemo,
  onNotify,
}: {
  courses: CourseDTO[];
  setCourses: React.Dispatch<React.SetStateAction<CourseDTO[]>>;
  isDemo: boolean;
  onNotify: (msg: string, isError?: boolean) => void;
}) {
  const [courseCode, setCourseCode] = useState("");
  const [courseName, setCourseName] = useState("");
  const [courseCredits, setCourseCredits] = useState(3);
  const [courseSemester, setCourseSemester] = useState(5);
  const [courseCategory, setCourseCategory] = useState("Chuyên ngành");
  const [editingCourseId, setEditingCourseId] = useState<number | null>(null);
  const [editCourseName, setEditCourseName] = useState("");
  const [editCourseCredits, setEditCourseCredits] = useState(3);
  const [editCourseSem, setEditCourseSem] = useState(1);

  const [prereqTargetCode, setPrereqTargetCode] = useState("IT3010");
  const [prereqRequiredCode, setPrereqRequiredCode] = useState("IT1010");

  async function handleCreateCourse(e: React.FormEvent) {
    e.preventDefault();
    if (!courseCode.trim() || !courseName.trim()) return;
    try {
      const created = await createCourse({
        program_code: "CNTT-K66",
        code: courseCode.trim().toUpperCase(),
        name: courseName.trim(),
        credits: courseCredits,
        recommended_semester: courseSemester,
        is_required: true,
        category: courseCategory,
      });
      setCourses((prev) => [...prev, created]);
      onNotify(`Đã thêm học phần ${created.code} vào CTĐT CNTT-K66.`);
      setCourseCode("");
      setCourseName("");
    } catch (err) {
      if (isDemo) {
        const demoCourse: CourseDTO = {
          id: Date.now(),
          code: courseCode.trim().toUpperCase(),
          name: courseName.trim(),
          credits: courseCredits,
          recommended_semester: courseSemester,
          is_required: true,
          category: courseCategory,
          prerequisite_codes: [],
        };
        setCourses((prev) => [...prev, demoCourse]);
        onNotify(`Đã thêm học phần ${demoCourse.code} (Chế độ Demo).`);
        setCourseCode("");
        setCourseName("");
      } else {
        onNotify(err instanceof Error ? err.message : "Không thể thêm học phần.", true);
      }
    }
  }

  async function handleSaveCourseEdit(courseId: number) {
    try {
      const updated = await updateCourse(courseId, {
        name: editCourseName.trim(),
        credits: editCourseCredits,
        recommended_semester: editCourseSem,
      });
      setCourses((prev) => prev.map((c) => (c.id === courseId ? updated : c)));
      setEditingCourseId(null);
      onNotify(`Đã cập nhật học phần ${updated.code}.`);
    } catch (err) {
      if (isDemo) {
        setCourses((prev) =>
          prev.map((c) =>
            c.id === courseId
              ? {
                  ...c,
                  name: editCourseName.trim(),
                  credits: editCourseCredits,
                  recommended_semester: editCourseSem,
                }
              : c
          )
        );
        setEditingCourseId(null);
        onNotify("Đã cập nhật học phần (Chế độ Demo).");
      } else {
        onNotify(err instanceof Error ? err.message : "Lỗi cập nhật học phần.", true);
      }
    }
  }

  async function handleDeleteCourse(course: CourseDTO) {
    try {
      await deleteCourse(course.id);
      setCourses((prev) => prev.filter((c) => c.id !== course.id));
      onNotify(`Đã xóa học phần ${course.code}.`);
    } catch (err) {
      if (isDemo) {
        setCourses((prev) => prev.filter((c) => c.id !== course.id));
        onNotify(`Đã xóa học phần ${course.code} (Chế độ Demo).`);
      } else {
        onNotify(err instanceof Error ? err.message : "Không thể xóa học phần.", true);
      }
    }
  }

  async function handleAddPrerequisite(e: React.FormEvent) {
    e.preventDefault();
    try {
      const res = await addPrerequisite(prereqTargetCode, prereqRequiredCode);
      setCourses((prev) =>
        prev.map((c) =>
          c.code === res.course_code
            ? {
                ...c,
                prerequisite_codes: c.prerequisite_codes.includes(res.prerequisite_code)
                  ? c.prerequisite_codes
                  : [...c.prerequisite_codes, res.prerequisite_code],
              }
            : c
        )
      );
      onNotify(`Đã gắn môn tiên quyết ${res.prerequisite_code} cho ${res.course_code}.`);
    } catch (err) {
      if (isDemo) {
        if (prereqTargetCode === prereqRequiredCode) {
          onNotify("Học phần không thể tự làm môn tiên quyết của chính nó.", true);
          return;
        }
        setCourses((prev) =>
          prev.map((c) =>
            c.code === prereqTargetCode
              ? {
                  ...c,
                  prerequisite_codes: c.prerequisite_codes.includes(prereqRequiredCode)
                    ? c.prerequisite_codes
                    : [...c.prerequisite_codes, prereqRequiredCode],
                }
              : c
          )
        );
        onNotify(`Đã gắn tiên quyết ${prereqRequiredCode} cho ${prereqTargetCode} (Demo).`);
      } else {
        onNotify(err instanceof Error ? err.message : "Không thể gắn tiên quyết.", true);
      }
    }
  }

  async function handleRemovePrerequisite(courseCodeVal: string, prereqCodeVal: string) {
    try {
      await removePrerequisite(courseCodeVal, prereqCodeVal);
      setCourses((prev) =>
        prev.map((c) =>
          c.code === courseCodeVal
            ? {
                ...c,
                prerequisite_codes: c.prerequisite_codes.filter((p) => p !== prereqCodeVal),
              }
            : c
        )
      );
      onNotify(`Đã gỡ môn tiên quyết ${prereqCodeVal} khỏi ${courseCodeVal}.`);
    } catch (err) {
      if (isDemo) {
        setCourses((prev) =>
          prev.map((c) =>
            c.code === courseCodeVal
              ? {
                  ...c,
                  prerequisite_codes: c.prerequisite_codes.filter((p) => p !== prereqCodeVal),
                }
              : c
          )
        );
        onNotify(`Đã gỡ môn tiên quyết ${prereqCodeVal} (Demo).`);
      } else {
        onNotify(err instanceof Error ? err.message : "Không thể gỡ môn tiên quyết.", true);
      }
    }
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <form
          onSubmit={handleCreateCourse}
          className="space-y-3 rounded-xl border border-[#CBD5E1] bg-white p-5"
        >
          <div className="flex items-center gap-2">
            <BookPlus className="h-4 w-4 text-[#1E3A5F]" aria-hidden="true" />
            <h2 className="text-base font-bold text-[#0F172A]">
              Bổ sung học phần (CTĐT CNTT-K66)
            </h2>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <input
              type="text"
              required
              value={courseCode}
              onChange={(e) => setCourseCode(e.target.value)}
              placeholder="Mã HP (VD: IT4050)"
              className="rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-sm text-[#0F172A]"
            />
            <input
              type="text"
              required
              value={courseCategory}
              onChange={(e) => setCourseCategory(e.target.value)}
              placeholder="Khối kiến thức"
              className="rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-sm text-[#0F172A]"
            />
          </div>
          <input
            type="text"
            required
            value={courseName}
            onChange={(e) => setCourseName(e.target.value)}
            placeholder="Tên học phần tiếng Việt..."
            className="w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-sm text-[#0F172A]"
          />
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-[#475569]">Số tín chỉ</label>
              <input
                type="number"
                min={1}
                max={12}
                value={courseCredits}
                onChange={(e) => setCourseCredits(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-1.5 text-sm text-[#0F172A]"
              />
            </div>
            <div>
              <label className="text-xs text-[#475569]">Học kỳ gợi ý</label>
              <input
                type="number"
                min={1}
                max={12}
                value={courseSemester}
                onChange={(e) => setCourseSemester(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-1.5 text-sm text-[#0F172A]"
              />
            </div>
          </div>
          <button
            type="submit"
            className="rounded-lg bg-[#1E3A5F] px-4 py-2 text-sm font-semibold text-white hover:bg-[#162B47]"
          >
            Thêm học phần
          </button>
        </form>

        <form
          onSubmit={handleAddPrerequisite}
          className="space-y-3 rounded-xl border border-[#CBD5E1] bg-white p-5"
        >
          <div className="flex items-center gap-2">
            <GitBranch className="h-4 w-4 text-[#1E3A5F]" aria-hidden="true" />
            <h2 className="text-base font-bold text-[#0F172A]">
              Gắn quan hệ môn tiên quyết (Kiểm tra chống vòng lặp)
            </h2>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#475569]">
              Học phần đăng ký
            </label>
            <select
              value={prereqTargetCode}
              onChange={(e) => setPrereqTargetCode(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-sm text-[#0F172A]"
            >
              {courses.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.code} - {c.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#475569]">
              Bắt buộc phải qua môn tiên quyết
            </label>
            <select
              value={prereqRequiredCode}
              onChange={(e) => setPrereqRequiredCode(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-sm text-[#0F172A]"
            >
              {courses.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.code} - {c.name}
                </option>
              ))}
            </select>
          </div>
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#1E3A5F] px-4 py-2 text-sm font-semibold text-white hover:bg-[#162B47]"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Gắn môn tiên quyết
          </button>
        </form>
      </div>

      <section className="rounded-xl border border-[#CBD5E1] bg-white p-5">
        <h2 className="text-base font-bold text-[#0F172A]">
          Danh sách học phần &amp; Tiên quyết ({courses.length})
        </h2>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[700px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[#CBD5E1] text-xs font-semibold uppercase text-[#475569]">
                <th className="py-2 pr-3">Mã HP</th>
                <th className="py-2 pr-3">Tên học phần</th>
                <th className="py-2 pr-3 text-center">TC</th>
                <th className="py-2 pr-3 text-center">HK</th>
                <th className="py-2 pr-3">Tiên quyết</th>
                <th className="py-2 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {courses.map((c) => {
                const editing = editingCourseId === c.id;
                return (
                  <tr key={c.id}>
                    <td className="font-mono-code py-2.5 pr-3 text-xs font-semibold text-[#1E3A5F]">
                      {c.code}
                    </td>
                    <td className="py-2.5 pr-3">
                      {editing ? (
                        <input
                          type="text"
                          value={editCourseName}
                          onChange={(e) => setEditCourseName(e.target.value)}
                          className="w-full rounded border border-[#2563EB] px-2 py-1 text-xs"
                        />
                      ) : (
                        <span className="font-medium text-[#0F172A]">{c.name}</span>
                      )}
                    </td>
                    <td className="tabular-nums py-2.5 pr-3 text-center">
                      {editing ? (
                        <input
                          type="number"
                          min={1}
                          max={12}
                          value={editCourseCredits}
                          onChange={(e) => setEditCourseCredits(Number(e.target.value))}
                          className="w-14 rounded border border-[#2563EB] px-1.5 py-1 text-center text-xs"
                        />
                      ) : (
                        c.credits
                      )}
                    </td>
                    <td className="tabular-nums py-2.5 pr-3 text-center text-xs">
                      {editing ? (
                        <input
                          type="number"
                          min={1}
                          max={12}
                          value={editCourseSem}
                          onChange={(e) => setEditCourseSem(Number(e.target.value))}
                          className="w-14 rounded border border-[#2563EB] px-1.5 py-1 text-center text-xs"
                        />
                      ) : (
                        `HK${c.recommended_semester}`
                      )}
                    </td>
                    <td className="py-2.5 pr-3">
                      <div className="flex flex-wrap gap-1">
                        {c.prerequisite_codes.length === 0 ? (
                          <span className="text-xs text-[#475569]">Không</span>
                        ) : (
                          c.prerequisite_codes.map((p) => (
                            <span
                              key={p}
                              className="font-mono-code inline-flex items-center gap-1 rounded bg-[#E9EEF5] px-2 py-0.5 text-xs font-semibold text-[#1E3A5F]"
                            >
                              {p}
                              <button
                                type="button"
                                onClick={() => void handleRemovePrerequisite(c.code, p)}
                                aria-label={`Gỡ ${p} khỏi ${c.code}`}
                                className="text-[#475569] hover:text-[#DC2626]"
                              >
                                <X className="h-3 w-3" aria-hidden="true" />
                              </button>
                            </span>
                          ))
                        )}
                      </div>
                    </td>
                    <td className="py-2.5 text-right">
                      <div className="inline-flex items-center gap-1">
                        {editing ? (
                          <>
                            <button
                              type="button"
                              onClick={() => void handleSaveCourseEdit(c.id)}
                              className="rounded bg-[#1E3A5F] px-2 py-1 text-xs font-semibold text-white"
                            >
                              Lưu
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingCourseId(null)}
                              className="rounded border border-[#CBD5E1] px-2 py-1 text-xs"
                            >
                              Hủy
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingCourseId(c.id);
                                setEditCourseName(c.name);
                                setEditCourseCredits(c.credits);
                                setEditCourseSem(c.recommended_semester);
                              }}
                              aria-label={`Sửa học phần ${c.code}`}
                              className="rounded p-1.5 text-[#475569] hover:bg-[#E9EEF5] hover:text-[#1E3A5F]"
                            >
                              <Pencil className="h-4 w-4" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleDeleteCourse(c)}
                              aria-label={`Xóa học phần ${c.code}`}
                              className="rounded p-1.5 text-[#475569] hover:bg-red-50 hover:text-[#DC2626]"
                            >
                              <Trash2 className="h-4 w-4" aria-hidden="true" />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
