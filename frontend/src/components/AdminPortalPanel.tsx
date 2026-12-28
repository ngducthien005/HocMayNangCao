"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  BookOpen,
  CalendarDays,
  FileSpreadsheet,
  Users,
} from "lucide-react";
import {
  fetchCurriculum,
  fetchPrograms,
  type AdminStudentDTO,
  type CourseDTO,
  type ProgramSummaryDTO,
} from "@/lib/api";
import { DEMO_CURRICULUM } from "@/lib/demoData";
import StudentsAnnouncementsTab from "@/components/admin/StudentsAnnouncementsTab";
import CurriculumPrereqTab from "@/components/admin/CurriculumPrereqTab";
import GradesManagementTab from "@/components/admin/GradesManagementTab";
import SchedulesTuitionsTab from "@/components/admin/SchedulesTuitionsTab";

type AdminSubTab = "students" | "curriculum" | "grades" | "operations";

function buildDemoPrograms(): ProgramSummaryDTO[] {
  return [
    {
      id: DEMO_CURRICULUM.id,
      code: DEMO_CURRICULUM.code,
      name: DEMO_CURRICULUM.name,
      total_required_credits: DEMO_CURRICULUM.total_required_credits,
      max_credits_per_term: DEMO_CURRICULUM.max_credits_per_term,
      min_credits_per_term: DEMO_CURRICULUM.min_credits_per_term,
      course_count: DEMO_CURRICULUM.courses.length,
      student_count: 3,
    },
  ];
}

export default function AdminPortalPanel({
  students,
  setStudents,
  isDemo,
  onNotify,
}: {
  students: AdminStudentDTO[];
  setStudents: React.Dispatch<React.SetStateAction<AdminStudentDTO[]>>;
  isDemo: boolean;
  onNotify: (msg: string, isError?: boolean) => void;
}) {
  const [subTab, setSubTab] = useState<AdminSubTab>("students");
  const [programs, setPrograms] = useState<ProgramSummaryDTO[]>(() =>
    buildDemoPrograms()
  );
  const [selectedProgramCode, setSelectedProgramCode] = useState<string>(
    DEMO_CURRICULUM.code
  );
  const [courses, setCourses] = useState<CourseDTO[]>(DEMO_CURRICULUM.courses);

  const refreshPrograms = useCallback(async () => {
    try {
      const list = await fetchPrograms();
      if (list.length > 0) {
        setPrograms(list);
        setSelectedProgramCode((prev) =>
          list.some((p) => p.code === prev) ? prev : list[0].code
        );
      } else {
        setPrograms([]);
      }
    } catch {
      // Giá»¯ nguyÃªn danh sÃ¡ch demo hiá»‡n táº¡i khi chÆ°a káº¿t ná»‘i Ä‘Æ°á»£c Backend
    }
  }, []);

  useEffect(() => {
    void refreshPrograms();
  }, [refreshPrograms]);

  useEffect(() => {
    if (!selectedProgramCode) {
      setCourses([]);
      return;
    }
    let active = true;
    fetchCurriculum(selectedProgramCode)
      .then((res) => {
        if (active) setCourses(res.courses);
      })
      .catch(() => {
        if (!active) return;
        if (isDemo && selectedProgramCode === DEMO_CURRICULUM.code) {
          setCourses(DEMO_CURRICULUM.courses);
        } else {
          setCourses([]);
        }
      });
    return () => {
      active = false;
    };
  }, [selectedProgramCode, isDemo]);

  const handleProgramRenamed = useCallback(
    (oldCode: string, newCode: string) => {
      if (oldCode === newCode) return;
      setSelectedProgramCode((prev) => (prev === oldCode ? newCode : prev));
      setStudents((prev) =>
        prev.map((s) =>
          s.program_code === oldCode ? { ...s, program_code: newCode } : s
        )
      );
    },
    [setStudents]
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2">
        {[
          { id: "students", label: "Sinh viÃªn & ThÃ´ng bÃ¡o", icon: Users },
          { id: "curriculum", label: "CTÄT & TiÃªn quyáº¿t", icon: BookOpen },
          { id: "grades", label: "Nháº­p & Sá»­a Ä‘iá»ƒm", icon: FileSpreadsheet },
          { id: "operations", label: "TKB, Lá»‹ch thi & Há»c phÃ­", icon: CalendarDays },
        ].map((item) => {
          const Icon = item.icon;
          const active = subTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setSubTab(item.id as AdminSubTab)}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors duration-150 ${
                active
                  ? "bg-[#1E3A5F] text-white"
                  : "border border-[#CBD5E1] bg-white text-[#475569] hover:bg-[#E9EEF5]"
              }`}
            >
              <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {subTab === "students" && (
        <StudentsAnnouncementsTab
          students={students}
          setStudents={setStudents}
          programs={programs}
          isDemo={isDemo}
          onNotify={onNotify}
          onRefreshPrograms={refreshPrograms}
        />
      )}

      {subTab === "curriculum" && (
        <CurriculumPrereqTab
          programs={programs}
          setPrograms={setPrograms}
          selectedProgramCode={selectedProgramCode}
          setSelectedProgramCode={setSelectedProgramCode}
          courses={courses}
          setCourses={setCourses}
          isDemo={isDemo}
          onNotify={onNotify}
          onProgramRenamed={handleProgramRenamed}
          onRefreshPrograms={refreshPrograms}
        />
      )}

      {subTab === "grades" && (
        <GradesManagementTab
          students={students}
          courses={courses}
          isDemo={isDemo}
          onNotify={onNotify}
        />
      )}

      {subTab === "operations" && (
        <SchedulesTuitionsTab
          students={students}
          programs={programs}
          selectedProgramCode={selectedProgramCode}
          setSelectedProgramCode={setSelectedProgramCode}
          courses={courses}
          isDemo={isDemo}
          onNotify={onNotify}
        />
      )}
    </div>
  );
}
