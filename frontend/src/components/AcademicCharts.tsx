"use client";

import React, { useState } from "react";

export function CreditGaugeRing({
  earned,
  total,
}: {
  earned: number;
  total: number;
}) {
  const safeTotal = total > 0 ? total : 150;
  const pct = Math.min(100, Math.round((earned / safeTotal) * 100));
  const radius = 42;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (pct / 100) * circumference;

  return (
    <div
      className="flex items-center gap-4"
      role="img"
      aria-label={`Tiến độ tích lũy ${earned} trên ${safeTotal} tín chỉ (${pct}%)`}
    >
      <div className="relative h-28 w-28 shrink-0">
        <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90">
          <circle
            cx="50"
            cy="50"
            r={radius}
            fill="none"
            stroke="#E9EEF5"
            strokeWidth="10"
          />
          <circle
            cx="50"
            cy="50"
            r={radius}
            fill="none"
            stroke="#1E3A5F"
            strokeWidth="10"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={strokeDashoffset}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="tabular-nums text-lg font-bold text-[#0F172A]">
            {pct}%
          </span>
          <span className="text-xs text-[#475569]">CTĐT</span>
        </div>
      </div>
      <div>
        <p className="text-xs font-medium uppercase tracking-wide text-[#475569]">
          Tín chỉ tích lũy
        </p>
        <p className="tabular-nums mt-0.5 text-xl font-bold text-[#1E3A5F]">
          {earned} / {safeTotal} TC
        </p>
        <p className="mt-0.5 text-xs text-[#475569]">
          Còn {Math.max(0, safeTotal - earned)} tín chỉ để tốt nghiệp
        </p>
      </div>
    </div>
  );
}

export interface GpaPoint {
  semester: string;
  gpa: number;
  credits: number;
}

export function GpaTrendChart({ data }: { data: GpaPoint[] }) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const width = 560;
  const height = 220;
  const padLeft = 42;
  const padRight = 24;
  const padTop = 24;
  const padBottom = 40;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const yForGpa = (val: number) =>
    padTop + plotH - (Math.min(4.0, Math.max(0, val)) / 4.0) * plotH;

  const xForIdx = (idx: number) =>
    data.length <= 1
      ? padLeft + plotW / 2
      : padLeft + (idx / (data.length - 1)) * plotW;

  const points = data.map((d, i) => ({
    ...d,
    x: xForIdx(i),
    y: yForGpa(d.gpa),
  }));

  const polyline = points.map((p) => `${p.x},${p.y}`).join(" ");
  const areaPath =
    points.length > 0
      ? `M ${points[0].x} ${padTop + plotH} ` +
        points.map((p) => `L ${p.x} ${p.y}`).join(" ") +
        ` L ${points[points.length - 1].x} ${padTop + plotH} Z`
      : "";

  const scholarshipY = yForGpa(3.2);

  return (
    <div className="w-full">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-base font-semibold text-[#0F172A]">
            Xu hướng GPA theo học kỳ
          </h3>
          <p className="text-xs text-[#475569]">
            Đối chiếu ngưỡng xét học bổng khuyến khích (GPA &ge; 3.20)
          </p>
        </div>
        <div className="flex items-center gap-4 text-xs text-[#475569]">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#2563EB]" />
            GPA học kỳ
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0.5 w-4 border-t-2 border-dashed border-[#A16207]" />
            Ngưỡng 3.20
          </span>
        </div>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-56 w-full select-none overflow-visible"
        role="img"
        aria-label="Biểu đồ xu hướng GPA theo học kỳ so với ngưỡng 3.20"
      >
        {[0, 1, 2, 3, 4].map((tick) => {
          const y = yForGpa(tick);
          return (
            <g key={tick}>
              <line
                x1={padLeft}
                x2={width - padRight}
                y1={y}
                y2={y}
                stroke="#E9EEF5"
                strokeWidth="1"
              />
              <text
                x={padLeft - 8}
                y={y + 4}
                textAnchor="end"
                fontSize="12"
                fill="#475569"
              >
                {tick.toFixed(1)}
              </text>
            </g>
          );
        })}

        {/* Scholarship threshold 3.20 */}
        <line
          x1={padLeft}
          x2={width - padRight}
          y1={scholarshipY}
          y2={scholarshipY}
          stroke="#A16207"
          strokeWidth="1.5"
          strokeDasharray="6 4"
        />
        <text
          x={width - padRight}
          y={scholarshipY - 6}
          textAnchor="end"
          fontSize="12"
          fontWeight="600"
          fill="#A16207"
        >
          Học bổng 3.20
        </text>

        {areaPath && <path d={areaPath} fill="#2563EB" fillOpacity="0.08" />}

        {polyline && (
          <polyline
            fill="none"
            stroke="#1E3A5F"
            strokeWidth="2.5"
            points={polyline}
          />
        )}

        {points.map((p, idx) => {
          const active = hoveredIdx === idx;
          return (
            <g
              key={p.semester}
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
              className="cursor-pointer"
            >
              <circle
                cx={p.x}
                cy={p.y}
                r={active ? 7 : 5}
                fill={p.gpa >= 3.2 ? "#15803D" : p.gpa < 2.0 ? "#DC2626" : "#2563EB"}
                stroke="#FFFFFF"
                strokeWidth="2"
              />
              <text
                x={p.x}
                y={p.y - 12}
                textAnchor="middle"
                fontSize="12"
                fontWeight="700"
                fill="#0F172A"
              >
                {p.gpa.toFixed(2)}
              </text>
              <text
                x={p.x}
                y={height - 12}
                textAnchor="middle"
                fontSize="12"
                fill="#475569"
              >
                {p.semester}
              </text>
            </g>
          );
        })}
      </svg>

      {hoveredIdx !== null && data[hoveredIdx] && (
        <div className="mt-1 rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-1.5 text-xs text-[#0F172A]">
          <strong>{data[hoveredIdx].semester}:</strong> GPA{" "}
          <span className="tabular-nums font-semibold">
            {data[hoveredIdx].gpa.toFixed(2)}
          </span>{" "}
          ({data[hoveredIdx].credits} tín chỉ)
        </div>
      )}
    </div>
  );
}
