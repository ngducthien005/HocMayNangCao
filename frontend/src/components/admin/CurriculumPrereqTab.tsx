"use client";

import React, { useEffect, useState } from "react";
import {
  BookPlus,
  GitBranch,
  GraduationCap,
  Pencil,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import {
  addPrerequisite,
  createCourse,
  createProgram,
  deleteCourse,
  deleteProgram,
  removePrerequisite,
  updateCourse,
  updateProgram,
  type CourseDTO,
  type ProgramSummaryDTO,
} from "@/lib/api";

export default function CurriculumPrereqTab({
  programs,
  setPrograms,
  selectedProgramCode,
  setSelectedProgramCode,
  courses,
  setCourses,
  isDemo,
  onNotify,
  onProgramRenamed,
  onRefreshPrograms,
}: {
  programs: ProgramSummaryDTO[];
  setPrograms: React.Dispatch<React.SetStateAction<ProgramSummaryDTO[]>>;
  selectedProgramCode: string;
  setSelectedProgramCode: React.Dispatch<React.SetStateAction<string>>;
  courses: CourseDTO[];
  setCourses: React.Dispatch<React.SetStateAction<CourseDTO[]>>;
  isDemo: boolean;
  onNotify: (msg: string, isError?: boolean) => void;
  onProgramRenamed: (oldCode: string, newCode: string) => void;
  onRefreshPrograms: () => void;
}) {
  // Program management state
  const [newProgCode, setNewProgCode] = useState("");
  const [newProgName, setNewProgName] = useState("");
  const [newProgTotalCredits, setNewProgTotalCredits] = useState(150);
  const [newProgMinCredits, setNewProgMinCredits] = useState(14);
  const [newProgMaxCredits, setNewProgMaxCredits] = useState(22);

  const [editingProgId, setEditingProgId] = useState<number | null>(null);
  const [editProgCode, setEditProgCode] = useState("");
  const [editProgName, setEditProgName] = useState("");
  const [editProgTotalCredits, setEditProgTotalCredits] = useState(150);
  const [editProgMinCredits, setEditProgMinCredits] = useState(14);
  const [editProgMaxCredits, setEditProgMaxCredits] = useState(22);

  // Course management state
  const [courseCode, setCourseCode] = useState("");
  const [courseName, setCourseName] = useState("");
  const [courseCredits, setCourseCredits] = useState(3);
  const [courseSemester, setCourseSemester] = useState(5);
  const [courseCategory, setCourseCategory] = useState("Chuyên ngành");
  const [editingCourseId, setEditingCourseId] = useState<number | null>(null);
  const [editCourseName, setEditCourseName] = useState("");
  const [editCourseCredits, setEditCourseCredits] = useState(3);
  const [editCourseSem, setEditCourseSem] = useState(1);

  const [prereqTargetCode, setPrereqTargetCode] = useState(courses[0]?.code || "");
  const [prereqRequiredCode, setPrereqRequiredCode] = useState(
    courses[1]?.code || courses[0]?.code || ""
  );

  const selectedProgram = programs.find((p) => p.code === selectedProgramCode);

  useEffect(() => {
    if (courses.length === 0) {
      setPrereqTargetCode("");
      setPrereqRequiredCode("");
      return;
    }
    setPrereqTargetCode((prev) =>
      courses.some((c) => c.code === prev) ? prev : courses[0].code
    );
    setPrereqRequiredCode((prev) =>
      courses.some((c) => c.code === prev)
        ? prev
        : (courses[1]?.code || courses[0].code)
    );
  }, [courses]);

  async function handleCreateProgram(e: React.FormEvent) {
    e.preventDefault();
    const code = newProgCode.trim().toUpperCase();
    const name = newProgName.trim();
    if (!code || !name) return;
    if (newProgMinCredits > newProgMaxCredits) {
      onNotify("Số tín chỉ tối thiểu mỗi kỳ không được lớn hơn tối đa.", true);
      return;
    }
    try {
      const created = await createProgram({
        code,
        name,
        total_required_credits: newProgTotalCredits,
        min_credits_per_term: newProgMinCredits,
        max_credits_per_term: newProgMaxCredits,
      });
      setPrograms((prev) => [...prev, created]);
      setSelectedProgramCode(created.code);
      setNewProgCode("");
      setNewProgName("");
      onNotify(`Đã tạo CTĐT mới: ${created.code} - ${created.name}.`);
    } catch (err) {
      if (isDemo) {
        const demoProg: ProgramSummaryDTO = {
          id: Date.now(),
          code,
          name,
          total_required_credits: newProgTotalCredits,
          min_credits_per_term: newProgMinCredits,
          max_credits_per_term: newProgMaxCredits,
          course_count: 0,
          student_count: 0,
        };
        setPrograms((prev) => [...prev, demoProg]);
        setSelectedProgramCode(demoProg.code);
        setNewProgCode("");
        setNewProgName("");
        onNotify(`Đã thêm CTĐT ${demoProg.code} (Chế độ Demo).`);
      } else {
        onNotify(
          err instanceof Error ? err.message : "Không thể tạo chương trình đào tạo.",
          true
        );
      }
    }
  }

  async function handleSaveProgramEdit(prog: ProgramSummaryDTO) {
    const code = editProgCode.trim().toUpperCase();
    const name = editProgName.trim();
    if (!code || !name) {
      onNotify("Mã và tên CTĐT không được để trống.", true);
      return;
    }
    if (editProgMinCredits > editProgMaxCredits) {
      onNotify("Số tín chỉ tối thiểu mỗi kỳ không được lớn hơn tối đa.", true);
      return;
    }
    try {
      const updated = await updateProgram(prog.id, {
        code,
        name,
        total_required_credits: editProgTotalCredits,
        min_credits_per_term: editProgMinCredits,
        max_credits_per_term: editProgMaxCredits,
      });
      setPrograms((prev) => prev.map((p) => (p.id === prog.id ? updated : p)));
      onProgramRenamed(prog.code, updated.code);
      setEditingProgId(null);
      onNotify(`Đã cập nhật CTĐT ${updated.code} - ${updated.name}.`);
    } catch (err) {
      if (isDemo) {
        const updatedDemo: ProgramSummaryDTO = {
          ...prog,
          code,
          name,
          total_required_credits: editProgTotalCredits,
          min_credits_per_term: editProgMinCredits,
          max_credits_per_term: editProgMaxCredits,
        };
        setPrograms((prev) =>
          prev.map((p) => (p.id === prog.id ? updatedDemo : p))
        );
        onProgramRenamed(prog.code, updatedDemo.code);
        setEditingProgId(null);
        onNotify(`Đã cập nhật CTĐT ${updatedDemo.code} (Chế độ Demo).`);
      } else {
        onNotify(
          err instanceof Error ? err.message : "Không thể cập nhật CTĐT.",
          true
        );
      }
    }
  }

  async function handleDeleteProgram(prog: ProgramSummaryDTO) {
    try {
      await deleteProgram(prog.id);
      const remaining = programs.filter((p) => p.id !== prog.id);
      setPrograms(remaining);
      if (selectedProgramCode === prog.code) {
        setSelectedProgramCode(remaining[0]?.code || "");
      }
      onNotify(`Đã xóa CTĐT ${prog.code}.`);
    } catch (err) {
      if (isDemo) {
        if (prog.student_count > 0) {
          onNotify(
            "Không thể xóa CTĐT đang có sinh viên theo học. Vui lòng chuyển sinh viên sang CTĐT khác trước.",
            true
          );
          return;
        }
        const remaining = programs.filter((p) => p.id !== prog.id);
        setPrograms(remaining);
        if (selectedProgramCode === prog.code) {
          setSelectedProgramCode(remaining[0]?.code || "");
        }
        onNotify(`Đã xóa CTĐT ${prog.code} (Chế độ Demo).`);
      } else {
        onNotify(err instanceof Error ? err.message : "Không thể xóa CTĐT.", true);
      }
    }
  }

  async function handleCreateCourse(e: React.FormEvent) {
    e.preventDefault();
    if (!courseCode.trim() || !courseName.trim() || !selectedProgramCode) return;
    try {
      const created = await createCourse({
        program_code: selectedProgramCode,
        code: courseCode.trim().toUpperCase(),
        name: courseName.trim(),
        credits: courseCredits,
        recommended_semester: courseSemester,
        is_required: true,
        category: courseCategory,
      });
      setCourses((prev) => [...prev, created]);
      onRefreshPrograms();
      onNotify(`Đã thêm học phần ${created.code} vào CTĐT ${selectedProgramCode}.`);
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
      onRefreshPrograms();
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
    if (!prereqTargetCode || !prereqRequiredCode) return;
    try {
      const res = await addPrerequisite(prereqTargetCode, prereqRequiredCode, selectedProgramCode);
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
      await removePrerequisite(courseCodeVal, prereqCodeVal, selectedProgramCode);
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
      {/* Program Management Section */}
      <section className="rounded-xl border border-[#CBD5E1] bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <GraduationCap className="h-4 w-4 text-[#1E3A5F]" aria-hidden="true" />
            <h2 className="text-base font-bold text-[#0F172A]">
              Quản lý Chương trình đào tạo (Ngành / Khóa) ({programs.length})
            </h2>
          </div>
          {selectedProgram && (
            <span className="rounded-full bg-[#E9EEF5] px-3 py-1 text-xs font-semibold text-[#1E3A5F]">
              Đang quản lý: {selectedProgram.code} — {selectedProgram.name}
            </span>
          )}
        </div>

        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[760px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[#CBD5E1] text-xs font-semibold uppercase text-[#475569]">
                <th className="py-2 pr-3">Mã CTĐT</th>
                <th className="py-2 pr-3">Tên ngành / CTĐT</th>
                <th className="py-2 pr-3 text-center">Tổng TC</th>
                <th className="py-2 pr-3 text-center">TC/kỳ</th>
                <th className="py-2 pr-3 text-center">HP / SV</th>
                <th className="py-2 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {programs.map((p) => {
                const editing = editingProgId === p.id;
                const isSelected = p.code === selectedProgramCode;
                return (
                  <tr
                    key={p.id}
                    className={isSelected ? "bg-[#F8FAFC]" : undefined}
                  >
                    <td className="py-2.5 pr-3">
                      {editing ? (
                        <input
                          type="text"
                          value={editProgCode}
                          onChange={(e) => setEditProgCode(e.target.value)}
                          className="w-28 rounded border border-[#2563EB] px-2 py-1 text-xs font-semibold uppercase"
                        />
                      ) : (
                        <button
                          type="button"
                          onClick={() => setSelectedProgramCode(p.code)}
                          className="inline-flex items-center gap-1.5 text-left"
                        >
                          <span className="font-mono-code text-xs font-semibold text-[#1E3A5F]">
                            {p.code}
                          </span>
                          {isSelected && (
                            <span className="rounded bg-[#1E3A5F] px-1.5 py-0.5 text-[10px] font-semibold text-white">
                              Đang chọn
                            </span>
                          )}
                        </button>
                      )}
                    </td>
                    <td className="py-2.5 pr-3">
                      {editing ? (
                        <input
                          type="text"
                          value={editProgName}
                          onChange={(e) => setEditProgName(e.target.value)}
                          className="w-full rounded border border-[#2563EB] px-2 py-1 text-xs"
                        />
                      ) : (
                        <button
                          type="button"
                          onClick={() => setSelectedProgramCode(p.code)}
                          className="text-left font-medium text-[#0F172A] hover:text-[#2563EB]"
                        >
                          {p.name}
                        </button>
                      )}
                    </td>
                    <td className="tabular-nums py-2.5 pr-3 text-center text-xs">
                      {editing ? (
                        <input
                          type="number"
                          min={30}
                          max={300}
                          value={editProgTotalCredits}
                          onChange={(e) =>
                            setEditProgTotalCredits(Number(e.target.value))
                          }
                          className="w-16 rounded border border-[#2563EB] px-1.5 py-1 text-center text-xs"
                        />
                      ) : (
                        p.total_required_credits
                      )}
                    </td>
                    <td className="tabular-nums py-2.5 pr-3 text-center text-xs text-[#475569]">
                      {editing ? (
                        <div className="inline-flex items-center gap-1">
                          <input
                            type="number"
                            min={1}
                            max={30}
                            value={editProgMinCredits}
                            onChange={(e) =>
                              setEditProgMinCredits(Number(e.target.value))
                            }
                            className="w-12 rounded border border-[#2563EB] px-1 py-1 text-center text-xs"
                          />
                          <span>–</span>
                          <input
                            type="number"
                            min={6}
                            max={40}
                            value={editProgMaxCredits}
                            onChange={(e) =>
                              setEditProgMaxCredits(Number(e.target.value))
                            }
                            className="w-12 rounded border border-[#2563EB] px-1 py-1 text-center text-xs"
                          />
                        </div>
                      ) : (
                        `${p.min_credits_per_term}–${p.max_credits_per_term}`
                      )}
                    </td>
                    <td className="tabular-nums py-2.5 pr-3 text-center text-xs text-[#475569]">
                      {p.course_count} HP / {p.student_count} SV
                    </td>
                    <td className="py-2.5 text-right">
                      <div className="inline-flex items-center gap-1">
                        {editing ? (
                          <>
                            <button
                              type="button"
                              onClick={() => void handleSaveProgramEdit(p)}
                              className="rounded bg-[#1E3A5F] px-2 py-1 text-xs font-semibold text-white"
                            >
                              Lưu
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingProgId(null)}
                              className="rounded border border-[#CBD5E1] px-2 py-1 text-xs"
                            >
                              Hủy
                            </button>
                          </>
                        ) : (
                          <>
                            {!isSelected && (
                              <button
                                type="button"
                                onClick={() => setSelectedProgramCode(p.code)}
                                className="rounded border border-[#CBD5E1] px-2 py-1 text-xs font-medium text-[#1E3A5F] hover:bg-[#E9EEF5]"
                              >
                                Chọn
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                setEditingProgId(p.id);
                                setEditProgCode(p.code);
                                setEditProgName(p.name);
                                setEditProgTotalCredits(p.total_required_credits);
                                setEditProgMinCredits(p.min_credits_per_term);
                                setEditProgMaxCredits(p.max_credits_per_term);
                              }}
                              aria-label={`Sửa CTĐT ${p.code}`}
                              className="rounded p-1.5 text-[#475569] hover:bg-[#E9EEF5] hover:text-[#1E3A5F]"
                            >
                              <Pencil className="h-4 w-4" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleDeleteProgram(p)}
                              aria-label={`Xóa CTĐT ${p.code}`}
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

        <form
          onSubmit={handleCreateProgram}
          className="mt-4 grid grid-cols-1 gap-3 border-t border-[#CBD5E1] pt-4 md:grid-cols-12 md:items-end"
        >
          <div className="md:col-span-2">
            <label className="block text-xs font-semibold text-[#475569]">
              Mã CTĐT mới
            </label>
            <input
              type="text"
              required
              value={newProgCode}
              onChange={(e) => setNewProgCode(e.target.value)}
              placeholder="VD: CNTT"
              className="mt-1 w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-1.5 text-sm uppercase text-[#0F172A]"
            />
          </div>
          <div className="md:col-span-4">
            <label className="block text-xs font-semibold text-[#475569]">
              Tên ngành / Chương trình đào tạo
            </label>
            <input
              type="text"
              required
              value={newProgName}
              onChange={(e) => setNewProgName(e.target.value)}
              placeholder="VD: Công nghệ thông tin"
              className="mt-1 w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-1.5 text-sm text-[#0F172A]"
            />
          </div>
          <div className="md:col-span-2">
            <label className="block text-xs font-semibold text-[#475569]">
              Tổng TC
            </label>
            <input
              type="number"
              min={30}
              max={300}
              value={newProgTotalCredits}
              onChange={(e) => setNewProgTotalCredits(Number(e.target.value))}
              className="mt-1 w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-1.5 text-sm text-[#0F172A]"
            />
          </div>
          <div className="md:col-span-1">
            <label className="block text-xs font-semibold text-[#475569]">
              Min
            </label>
            <input
              type="number"
              min={1}
              max={30}
              value={newProgMinCredits}
              onChange={(e) => setNewProgMinCredits(Number(e.target.value))}
              className="mt-1 w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-2 py-1.5 text-sm text-[#0F172A]"
            />
          </div>
          <div className="md:col-span-1">
            <label className="block text-xs font-semibold text-[#475569]">
              Max
            </label>
            <input
              type="number"
              min={6}
              max={40}
              value={newProgMaxCredits}
              onChange={(e) => setNewProgMaxCredits(Number(e.target.value))}
              className="mt-1 w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-2 py-1.5 text-sm text-[#0F172A]"
            />
          </div>
          <div className="md:col-span-2">
            <button
              type="submit"
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#1E3A5F] px-3 py-2 text-xs font-semibold text-white hover:bg-[#162B47]"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Thêm CTĐT
            </button>
          </div>
        </form>
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <form
          onSubmit={handleCreateCourse}
          className="space-y-3 rounded-xl border border-[#CBD5E1] bg-white p-5"
        >
          <div className="flex items-center gap-2">
            <BookPlus className="h-4 w-4 text-[#1E3A5F]" aria-hidden="true" />
            <h2 className="text-base font-bold text-[#0F172A]">
              Bổ sung học phần (CTĐT {selectedProgramCode || "—"})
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
                max={20}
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
            disabled={!selectedProgramCode}
            className="rounded-lg bg-[#1E3A5F] px-4 py-2 text-sm font-semibold text-white hover:bg-[#162B47] disabled:opacity-50"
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
              disabled={courses.length < 2}
              className="mt-1 w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-sm text-[#0F172A] disabled:opacity-60"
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
              disabled={courses.length < 2}
              className="mt-1 w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-sm text-[#0F172A] disabled:opacity-60"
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
            disabled={courses.length < 2}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#1E3A5F] px-4 py-2 text-sm font-semibold text-white hover:bg-[#162B47] disabled:opacity-50"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Gắn môn tiên quyết
          </button>
          {courses.length < 2 && (
            <p className="text-xs text-[#475569]">
              Cần ít nhất 2 học phần trong CTĐT {selectedProgramCode || "đang chọn"} để gắn quan hệ tiên quyết.
            </p>
          )}
        </form>
      </div>

      <section className="rounded-xl border border-[#CBD5E1] bg-white p-5">
        <h2 className="text-base font-bold text-[#0F172A]">
          Danh sách học phần &amp; Tiên quyết — {selectedProgramCode || "—"} ({courses.length})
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
                          max={20}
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
