"use client";

import React, { useEffect, useState } from "react";
import {
  BookOpen,
  CalendarDays,
  FileSpreadsheet,
  Users,
} from "lucide-react";
import {
  fetchCurriculum,
  type AdminStudentDTO,
  type CourseDTO,
} from "@/lib/api";
import { DEMO_CURRICULUM } from "@/lib/demoData";
import StudentsAnnouncementsTab from "@/components/admin/StudentsAnnouncementsTab";
import CurriculumPrereqTab from "@/components/admin/CurriculumPrereqTab";
import GradesManagementTab from "@/components/admin/GradesManagementTab";
import SchedulesTuitionsTab from "@/components/admin/SchedulesTuitionsTab";

type Fr9SubTab = "students" | "curriculum" | "grades" | "operations";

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
  const [subTab, setSubTab] = useState<Fr9SubTab>("students");
  const [courses, setCourses] = useState<CourseDTO[]>(DEMO_CURRICULUM.courses);

  useEffect(() => {
    fetchCurriculum("CNTT-K66")
      .then((res) => setCourses(res.courses))
      .catch(() => setCourses(DEMO_CURRICULUM.courses));
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2">
        {[
          { id: "students", label: "Sinh viên & Thông báo", icon: Users },
          { id: "curriculum", label: "CTĐT & Tiên quyết", icon: BookOpen },
          { id: "grades", label: "Nhập & Sửa điểm", icon: FileSpreadsheet },
          { id: "operations", label: "TKB, Lịch thi & Học phí", icon: CalendarDays },
        ].map((item) => {
          const Icon = item.icon;
          const active = subTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setSubTab(item.id as Fr9SubTab)}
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
          isDemo={isDemo}
          onNotify={onNotify}
        />
      )}

      {subTab === "curriculum" && (
        <CurriculumPrereqTab
          courses={courses}
          setCourses={setCourses}
          isDemo={isDemo}
          onNotify={onNotify}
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
          courses={courses}
          isDemo={isDemo}
          onNotify={onNotify}
        />
      )}
    </div>
  );
}
