"use client";

import React, { useEffect, useState } from "react";
import { Pencil, Trash2 } from "lucide-react";
import {
  createAdminGrade,
  deleteAdminGrade,
  fetchAdminStudentTranscript,
  fetchCurriculum,
  updateAdminGrade,
  type AdminStudentDTO,
  type CourseDTO,
  type GradeItemDTO,
  type StudentTranscriptDTO,
} from "@/lib/api";
import { DEMO_TRANSCRIPT } from "@/lib/demoData";

export function computeDemoGradeMetrics(proc: number | null, fin: number | null) {
  const total =
    proc !== null && fin !== null
      ? Number((0.3 * proc + 0.7 * fin).toFixed(1))
      : fin;
  if (total === null) {
    return {
      total_score_10: null,
      gpa_4: null,
      letter_grade: null,
      status: "in_progress" as const,
    };
  }
  if (total >= 8.5)
    return { total_score_10: total, gpa_4: 4.0, letter_grade: "A", status: "passed" as const };
  if (total >= 8.0)
    return { total_score_10: total, gpa_4: 3.5, letter_grade: "B+", status: "passed" as const };
  if (total >= 7.0)
    return { total_score_10: total, gpa_4: 3.0, letter_grade: "B", status: "passed" as const };
  if (total >= 6.5)
    return { total_score_10: total, gpa_4: 2.5, letter_grade: "C+", status: "passed" as const };
  if (total >= 5.5)
    return { total_score_10: total, gpa_4: 2.0, letter_grade: "C", status: "passed" as const };
  if (total >= 5.0)
    return { total_score_10: total, gpa_4: 1.5, letter_grade: "D+", status: "passed" as const };
  if (total >= 4.0)
    return { total_score_10: total, gpa_4: 1.0, letter_grade: "D", status: "passed" as const };
  return { total_score_10: total, gpa_4: 0.0, letter_grade: "F", status: "failed" as const };
}

export function rebuildDemoTranscript(
  prev: StudentTranscriptDTO,
  grades: GradeItemDTO[]
): StudentTranscriptDTO {
  let earnedCredits = 0;
  const passed = new Set<string>();
  const failed = new Set<string>();
  const inProg = new Set<string>();
  const bestByCourse = new Map<string, { credits: number; gpa4: number }>();

  for (const g of grades) {
    if (
      g.gpa_4 !== null &&
      g.gpa_4 !== undefined &&
      g.credits > 0 &&
      (g.status === "passed" || g.status === "failed")
    ) {
      const cur = bestByCourse.get(g.course_code);
      if (!cur || g.gpa_4 > cur.gpa4) {
        bestByCourse.set(g.course_code, { credits: g.credits, gpa4: g.gpa_4 });
      }
    }
    if (g.status === "passed") {
      if (!passed.has(g.course_code)) {
        passed.add(g.course_code);
        earnedCredits += g.credits;
      }
    } else if (g.status === "in_progress") {
      inProg.add(g.course_code);
    } else if (g.status === "failed") {
      failed.add(g.course_code);
    }
  }
  for (const code of passed) failed.delete(code);

  let weightedSum = 0;
  let gradedCredits = 0;
  for (const item of bestByCourse.values()) {
    weightedSum += item.gpa4 * item.credits;
    gradedCredits += item.credits;
  }

  return {
    ...prev,
    grades,
    earned_credits: earnedCredits,
    cpa: gradedCredits > 0 ? Number((weightedSum / gradedCredits).toFixed(2)) : 0,
    passed_codes: Array.from(passed),
    failed_codes: Array.from(failed),
    in_progress_codes: Array.from(inProg),
  };
}

export default function GradesManagementTab({
  students,
  courses,
  isDemo,
  onNotify,
}: {
  students: AdminStudentDTO[];
  courses: CourseDTO[];
  isDemo: boolean;
  onNotify: (msg: string, isError?: boolean) => void;
}) {
  const [selectedStudentCode, setSelectedStudentCode] = useState(
    students[0]?.student_code || "21010001"
  );
  const [transcript, setTranscript] =
    useState<StudentTranscriptDTO>(DEMO_TRANSCRIPT);
  const [studentCourses, setStudentCourses] = useState<CourseDTO[]>(courses);
  const [gradeCourseCode, setGradeCourseCode] = useState(
    courses[0]?.code || ""
  );
  const [gradeSemester, setGradeSemester] = useState("2025-1");
  const [gradeProcess, setGradeProcess] = useState("8.0");
  const [gradeFinal, setGradeFinal] = useState("7.5");
  const [editingGradeId, setEditingGradeId] = useState<number | null>(null);
  const [editProc, setEditProc] = useState("");
  const [editFin, setEditFin] = useState("");

  useEffect(() => {
    if (students.length === 0) return;
    if (!students.some((s) => s.student_code === selectedStudentCode)) {
      setSelectedStudentCode(students[0].student_code);
    }
  }, [students, selectedStudentCode]);

  useEffect(() => {
    if (!selectedStudentCode) return;
    let active = true;
    fetchAdminStudentTranscript(selectedStudentCode)
      .then((res) => {
        if (!active) return;
        setTranscript(res);
        if (res.program_code) {
          fetchCurriculum(res.program_code)
            .then((curr) => {
              if (active) setStudentCourses(curr.courses);
            })
            .catch(() => {
              if (active) setStudentCourses(courses);
            });
        } else {
          setStudentCourses(courses);
        }
      })
      .catch(() => {
        if (!active) return;
        setTranscript(DEMO_TRANSCRIPT);
        setStudentCourses(courses);
      });
    return () => {
      active = false;
    };
  }, [selectedStudentCode, courses]);

  useEffect(() => {
    if (studentCourses.length === 0) {
      setGradeCourseCode("");
      return;
    }
    setGradeCourseCode((prev) =>
      studentCourses.some((c) => c.code === prev) ? prev : studentCourses[0].code
    );
  }, [studentCourses]);

  async function handleCreateGrade(e: React.FormEvent) {
    e.preventDefault();
    const proc = gradeProcess.trim() ? Number(gradeProcess) : null;
    const fin = gradeFinal.trim() ? Number(gradeFinal) : null;
    try {
      await createAdminGrade({
        student_code: selectedStudentCode,
        course_code: gradeCourseCode,
        semester: gradeSemester.trim(),
        process_score: proc,
        final_score: fin,
      });
      const refreshed = await fetchAdminStudentTranscript(selectedStudentCode);
      setTranscript(refreshed);
      onNotify(`Đã nhập điểm môn ${gradeCourseCode} cho SV ${selectedStudentCode}.`);
    } catch (err) {
      if (isDemo) {
        const courseObj = studentCourses.find((c) => c.code === gradeCourseCode);
        const metrics = computeDemoGradeMetrics(proc, fin);
        const fakeItem: GradeItemDTO = {
          id: Date.now(),
          course_id: courseObj?.id || 99,
          course_code: gradeCourseCode,
          course_name: courseObj?.name || gradeCourseCode,
          credits: courseObj?.credits || 3,
          semester: gradeSemester.trim(),
          process_score: proc,
          final_score: fin,
          ...metrics,
        };
        setTranscript((prev) =>
          rebuildDemoTranscript(prev, [...prev.grades, fakeItem])
        );
        onNotify(`Đã nhập điểm ${gradeCourseCode} (Chế độ Demo).`);
      } else {
        onNotify(err instanceof Error ? err.message : "Không thể nhập điểm.", true);
      }
    }
  }

  async function handleSaveGradeEdit(gradeId: number) {
    const proc = editProc.trim() ? Number(editProc) : null;
    const fin = editFin.trim() ? Number(editFin) : null;
    try {
      await updateAdminGrade(gradeId, {
        process_score: proc,
        final_score: fin,
      });
      const refreshed = await fetchAdminStudentTranscript(selectedStudentCode);
      setTranscript(refreshed);
      setEditingGradeId(null);
      onNotify("Đã cập nhật điểm và tính lại CPA thành công.");
    } catch (err) {
      if (isDemo) {
        const metrics = computeDemoGradeMetrics(proc, fin);
        setTranscript((prev) => {
          const nextGrades = prev.grades.map((g, idx) =>
            (g.id ?? idx) === gradeId
              ? { ...g, process_score: proc, final_score: fin, ...metrics }
              : g
          );
          return rebuildDemoTranscript(prev, nextGrades);
        });
        setEditingGradeId(null);
        onNotify("Đã cập nhật điểm và tính lại CPA (Chế độ Demo).");
      } else {
        onNotify(err instanceof Error ? err.message : "Không thể sửa điểm.", true);
      }
    }
  }

  async function handleDeleteGrade(gradeId: number, courseCodeVal: string) {
    try {
      await deleteAdminGrade(gradeId);
      const refreshed = await fetchAdminStudentTranscript(selectedStudentCode);
      setTranscript(refreshed);
      if (editingGradeId === gradeId) setEditingGradeId(null);
      onNotify(`Đã xóa bản ghi điểm môn ${courseCodeVal} và tính lại CPA.`);
    } catch (err) {
      if (isDemo) {
        setTranscript((prev) => {
          const nextGrades = prev.grades.filter(
            (g, idx) => (g.id ?? idx) !== gradeId
          );
          return rebuildDemoTranscript(prev, nextGrades);
        });
        if (editingGradeId === gradeId) setEditingGradeId(null);
        onNotify(`Đã xóa bản ghi điểm môn ${courseCodeVal} (Chế độ Demo).`);
      } else {
        onNotify(err instanceof Error ? err.message : "Không thể xóa điểm.", true);
      }
    }
  }

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      <form
        onSubmit={handleCreateGrade}
        className="space-y-3 rounded-xl border border-[#CBD5E1] bg-white p-5 lg:col-span-4"
      >
        <h2 className="text-base font-bold text-[#0F172A]">
          Nhập điểm học phần (30% QT + 70% CK)
        </h2>
        <div>
          <label className="block text-xs font-semibold text-[#475569]">
            Chọn sinh viên
          </label>
          <select
            value={selectedStudentCode}
            onChange={(e) => setSelectedStudentCode(e.target.value)}
            className="mt-1 w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-sm text-[#0F172A]"
          >
            {students.map((s) => (
              <option key={s.student_code} value={s.student_code}>
                {s.student_code} - {s.full_name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-semibold text-[#475569]">
            Học phần (CTĐT {transcript.program_code || "—"})
          </label>
          <select
            value={gradeCourseCode}
            onChange={(e) => setGradeCourseCode(e.target.value)}
            disabled={studentCourses.length === 0}
            className="mt-1 w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-sm text-[#0F172A] disabled:opacity-60"
          >
            {studentCourses.map((c) => (
              <option key={c.code} value={c.code}>
                {c.code} - {c.name}
              </option>
            ))}
          </select>
        </div>
        <input
          type="text"
          required
          value={gradeSemester}
          onChange={(e) => setGradeSemester(e.target.value)}
          placeholder="Học kỳ (VD: 2025-1)"
          className="w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-sm text-[#0F172A]"
        />
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-xs text-[#475569]">Điểm quá trình</label>
            <input
              type="number"
              step="0.1"
              min={0}
              max={10}
              value={gradeProcess}
              onChange={(e) => setGradeProcess(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-1.5 text-sm"
            />
          </div>
          <div>
            <label className="text-xs text-[#475569]">Điểm cuối kỳ</label>
            <input
              type="number"
              step="0.1"
              min={0}
              max={10}
              value={gradeFinal}
              onChange={(e) => setGradeFinal(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-1.5 text-sm"
            />
          </div>
        </div>
        <button
          type="submit"
          className="w-full rounded-lg bg-[#1E3A5F] px-4 py-2 text-sm font-semibold text-white hover:bg-[#162B47]"
        >
          Lưu điểm học phần
        </button>
      </form>

      <section className="rounded-xl border border-[#CBD5E1] bg-white p-5 lg:col-span-8">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold text-[#0F172A]">
            Bảng điểm SV {transcript.student_code} — {transcript.full_name}
          </h2>
          <span className="tabular-nums rounded-full bg-[#E9EEF5] px-3 py-1 text-xs font-bold text-[#1E3A5F]">
            CPA: {transcript.cpa.toFixed(2)} · Đạt {transcript.earned_credits} TC
          </span>
        </div>

        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[620px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[#CBD5E1] text-xs font-semibold uppercase text-[#475569]">
                <th className="py-2 pr-3">Mã HP</th>
                <th className="py-2 pr-3">Học kỳ</th>
                <th className="py-2 pr-3 text-right">QT</th>
                <th className="py-2 pr-3 text-right">CK</th>
                <th className="py-2 pr-3 text-right">Hệ 10</th>
                <th className="py-2 pr-3 text-center">Chữ</th>
                <th className="py-2 pr-3">Trạng thái</th>
                <th className="py-2 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {transcript.grades.map((g, idx) => {
                const rowId = g.id ?? idx;
                const editing = editingGradeId === rowId;
                return (
                  <tr key={`${g.course_code}-${g.semester}-${rowId}`}>
                    <td className="font-mono-code py-2.5 pr-3 text-xs font-semibold text-[#1E3A5F]">
                      {g.course_code}
                    </td>
                    <td className="tabular-nums py-2.5 pr-3 text-xs">{g.semester}</td>
                    <td className="tabular-nums py-2.5 pr-3 text-right">
                      {editing ? (
                        <input
                          type="number"
                          step="0.1"
                          min={0}
                          max={10}
                          value={editProc}
                          onChange={(e) => setEditProc(e.target.value)}
                          className="w-16 rounded border border-[#2563EB] px-1.5 py-0.5 text-right text-xs"
                        />
                      ) : (
                        g.process_score ?? "-"
                      )}
                    </td>
                    <td className="tabular-nums py-2.5 pr-3 text-right">
                      {editing ? (
                        <input
                          type="number"
                          step="0.1"
                          min={0}
                          max={10}
                          value={editFin}
                          onChange={(e) => setEditFin(e.target.value)}
                          className="w-16 rounded border border-[#2563EB] px-1.5 py-0.5 text-right text-xs"
                        />
                      ) : (
                        g.final_score ?? "-"
                      )}
                    </td>
                    <td className="tabular-nums py-2.5 pr-3 text-right font-semibold">
                      {g.total_score_10 ?? "-"}
                    </td>
                    <td className="py-2.5 pr-3 text-center font-bold">
                      {g.letter_grade ?? "-"}
                    </td>
                    <td className="py-2.5 pr-3 text-xs">{g.status}</td>
                    <td className="py-2.5 text-right">
                      {editing ? (
                        <div className="inline-flex gap-1">
                          <button
                            type="button"
                            onClick={() => void handleSaveGradeEdit(rowId)}
                            className="rounded bg-[#1E3A5F] px-2 py-0.5 text-xs font-semibold text-white"
                          >
                            Lưu
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingGradeId(null)}
                            className="rounded border border-[#CBD5E1] px-2 py-0.5 text-xs"
                          >
                            Hủy
                          </button>
                        </div>
                      ) : (
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingGradeId(rowId);
                              setEditProc(g.process_score?.toString() || "");
                              setEditFin(g.final_score?.toString() || "");
                            }}
                            aria-label={`Sửa điểm ${g.course_code}`}
                            className="rounded p-1 text-[#475569] hover:bg-[#E9EEF5] hover:text-[#1E3A5F]"
                          >
                            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              void handleDeleteGrade(rowId, g.course_code)
                            }
                            aria-label={`Xóa điểm ${g.course_code}`}
                            className="rounded p-1 text-[#475569] hover:bg-red-50 hover:text-[#DC2626]"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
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
    </div>
  );
}
