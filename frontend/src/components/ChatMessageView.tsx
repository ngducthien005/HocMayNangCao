"use client";

import React, { useState } from "react";
import {
  AlertTriangle,
  BookOpen,
  Bot,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Database,
  FileText,
  RotateCcw,
  ThumbsDown,
  ThumbsUp,
  User,
} from "lucide-react";
import type { Citation } from "@/lib/api";
import type { UiChatMessage } from "@/components/AiChatContext";

function normalizeMathSymbols(raw: string): string {
  return raw
    .replace(/\$\\ge\s*([^$]+)\$/g, "≥ $1")
    .replace(/\$\\le\s*([^$]+)\$/g, "≤ $1")
    .replace(/\\ge\b/g, "≥")
    .replace(/\\le\b/g, "≤")
    .replace(/\$([^$\n]{1,32})\$/g, "$1");
}

function renderInlineSegments(rawText: string): React.ReactNode[] {
  const text = normalizeMathSymbols(rawText);
  const pattern = /(\*\*[^*]+\*\*|\*[^*\n]+\*|`[^`]+`|\[Nguồn[^\]]+\]|\b[A-Z]{2}\d{4}\b)/g;
  const parts = text.split(pattern);
  return parts.map((part, idx) => {
    if (!part) return null;
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-[#0F172A]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (
      part.startsWith("*") &&
      part.endsWith("*") &&
      !part.startsWith("**") &&
      part.length > 2
    ) {
      return (
        <em key={idx} className="italic text-[#475569]">
          {part.slice(1, -1)}
        </em>
      );
    }
    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
      return (
        <code
          key={idx}
          className="font-mono-code rounded border border-[#CBD5E1] bg-[#E9EEF5]/70 px-1.5 py-0.5 text-[12px] font-semibold text-[#1E3A5F]"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    if (part.startsWith("[Nguồn") && part.endsWith("]")) {
      return (
        <span
          key={idx}
          className="inline-flex items-center rounded bg-[#1E3A5F]/10 px-1.5 py-0.5 text-[11px] font-semibold text-[#1E3A5F]"
        >
          {part}
        </span>
      );
    }
    if (/^[A-Z]{2}\d{4}$/.test(part)) {
      return (
        <span
          key={idx}
          className="font-mono-code rounded bg-slate-100 px-1 py-0.5 text-[12px] font-semibold text-[#1E3A5F]"
        >
          {part}
        </span>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function FormattedAnswer({
  content,
  isStreaming,
}: {
  content: string;
  isStreaming?: boolean;
}) {
  const lines = content.split(/\r?\n/);
  const blocks: React.ReactNode[] = [];
  let listItems: { ordered: boolean; items: string[] } | null = null;

  const flushList = (keyPrefix: string) => {
    if (!listItems) return;
    if (listItems.ordered) {
      blocks.push(
        <ol
          key={`${keyPrefix}-ol`}
          className="my-1.5 ml-4 list-decimal space-y-1 text-[#0F172A] marker:font-semibold marker:text-[#1E3A5F]"
        >
          {listItems.items.map((item, i) => (
            <li key={i} className="pl-1">
              {renderInlineSegments(item)}
            </li>
          ))}
        </ol>
      );
    } else {
      blocks.push(
        <ul key={`${keyPrefix}-ul`} className="my-1.5 space-y-1.5">
          {listItems.items.map((item, i) => (
            <li key={i} className="flex items-start gap-2">
              <span
                className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#2563EB]"
                aria-hidden="true"
              />
              <span className="min-w-0 flex-1">{renderInlineSegments(item)}</span>
            </li>
          ))}
        </ul>
      );
    }
    listItems = null;
  };

  lines.forEach((rawLine, idx) => {
    const trimmed = rawLine.trim();
    if (!trimmed) {
      flushList(`gap-${idx}`);
      return;
    }

    const bulletMatch = trimmed.match(/^(?:[-*•])\s+(.+)$/);
    if (bulletMatch) {
      if (!listItems || listItems.ordered) {
        flushList(`switch-${idx}`);
        listItems = { ordered: false, items: [] };
      }
      listItems.items.push(bulletMatch[1]);
      return;
    }

    const orderedMatch = trimmed.match(/^\d+[.)]\s+(.+)$/);
    if (orderedMatch) {
      if (!listItems || !listItems.ordered) {
        flushList(`switch-${idx}`);
        listItems = { ordered: true, items: [] };
      }
      listItems.items.push(orderedMatch[1]);
      return;
    }

    flushList(`line-${idx}`);
    if (trimmed.startsWith("### ") || trimmed.startsWith("## ")) {
      const headingText = trimmed.replace(/^#{2,3}\s+/, "");
      blocks.push(
        <h4
          key={`h-${idx}`}
          className="mt-2 text-sm font-bold tracking-tight text-[#1E3A5F]"
        >
          {renderInlineSegments(headingText)}
        </h4>
      );
      return;
    }

    blocks.push(
      <p key={`p-${idx}`} className="leading-relaxed">
        {renderInlineSegments(trimmed)}
      </p>
    );
  });

  flushList("end");

  return (
    <div className="space-y-1.5 text-sm leading-relaxed">
      {blocks}
      {isStreaming && (
        <span
          className="ml-0.5 inline-block h-4 w-1.5 animate-pulse rounded-sm bg-[#2563EB] align-middle"
          aria-label="Đang sinh câu trả lời"
        />
      )}
    </div>
  );
}

function CitationPanel({
  citations,
  compact,
}: {
  citations: Citation[];
  compact?: boolean;
}) {
  const [open, setOpen] = useState(!compact && citations.length <= 2);
  if (!citations || citations.length === 0) return null;

  const topScore = Math.round(
    Math.max(...citations.map((c) => c.score || 0)) * 100
  );

  return (
    <div className="mt-3 overflow-hidden rounded-lg border border-[#CBD5E1] bg-[#F8FAFC]">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-xs font-semibold text-[#1E3A5F] transition-colors duration-150 hover:bg-[#E9EEF5]/70"
      >
        <span className="inline-flex items-center gap-1.5">
          <BookOpen className="h-3.5 w-3.5 text-[#2563EB]" aria-hidden="true" />
          <span>Căn cứ quy chế ({citations.length} nguồn)</span>
          {topScore > 0 && (
            <span className="tabular-nums rounded bg-emerald-50 px-1.5 py-0.5 text-[11px] font-semibold text-[#15803D]">
              Khớp {topScore}%
            </span>
          )}
        </span>
        {open ? (
          <ChevronUp className="h-3.5 w-3.5 shrink-0 text-[#475569]" aria-hidden="true" />
        ) : (
          <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[#475569]" aria-hidden="true" />
        )}
      </button>

      {open && (
        <div className="divide-y divide-[#CBD5E1]/70 border-t border-[#CBD5E1] bg-white">
          {citations.map((c, idx) => {
            const pct = Math.min(100, Math.max(10, Math.round((c.score || 0) * 100)));
            return (
              <div
                key={`${c.source_filename}-${idx}`}
                className="p-2.5 text-xs transition-colors duration-150 hover:bg-[#F8FAFC]"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex min-w-0 items-start gap-1.5">
                    <FileText
                      className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#1E3A5F]"
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <p className="font-semibold text-[#0F172A]">
                        [Nguồn {idx + 1}] {c.document_title}
                      </p>
                      <p className="mt-0.5 font-medium text-[#2563EB]">
                        {c.section_ref || c.source_filename}
                        {c.page_number ? ` · Trang ${c.page_number}` : ""}
                      </p>
                    </div>
                  </div>
                  <span className="tabular-nums shrink-0 rounded border border-[#CBD5E1] bg-[#F8FAFC] px-1.5 py-0.5 text-[11px] font-semibold text-[#475569]">
                    {pct}%
                  </span>
                </div>
                <p className="mt-1.5 border-l-2 border-[#CBD5E1] pl-2 text-xs leading-relaxed text-[#475569]">
                  “{c.excerpt}”
                </p>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

const FEEDBACK_REASONS = [
  "Thiếu số liệu / mức phí cụ thể",
  "Trích dẫn chưa đúng điều khoản",
  "Câu trả lời chưa đi vào trọng tâm",
];

function formatShortTime(iso: string): string {
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "";
    return d.toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" });
  } catch {
    return "";
  }
}

export default function ChatMessageView({
  message,
  compact = false,
  isLatestAssistant = false,
  onRate,
  onRegenerate,
}: {
  message: UiChatMessage;
  compact?: boolean;
  isLatestAssistant?: boolean;
  onRate: (messageId: number, value: 1 | -1, note?: string) => void;
  onRegenerate?: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const [showNoteBox, setShowNoteBox] = useState(false);
  const [noteInput, setNoteInput] = useState("");

  const isUser = message.role === "user";
  const timeLabel = formatShortTime(message.createdAt);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(message.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // clipboard unavailable
    }
  }

  function handleThumbsDownClick() {
    if (message.feedback === -1) {
      setShowNoteBox((prev) => !prev);
      return;
    }
    setShowNoteBox(true);
    onRate(message.id, -1, "Sinh viên đánh dấu câu trả lời cần rà soát");
  }

  function submitCustomNote(reason: string) {
    const clean = reason.trim();
    if (!clean) return;
    onRate(message.id, -1, clean);
    setNoteInput("");
    setShowNoteBox(false);
  }

  if (isUser) {
    return (
      <div className="flex items-start justify-end gap-2.5">
        <div
          className={`${
            compact ? "max-w-[88%]" : "max-w-[80%]"
          } rounded-2xl rounded-tr-sm bg-[#1E3A5F] px-3.5 py-2.5 text-sm leading-relaxed text-white shadow-sm`}
        >
          <p className="whitespace-pre-line">{message.content}</p>
          {timeLabel && (
            <p className="mt-1 text-right text-[10px] text-slate-300">
              {timeLabel}
            </p>
          )}
        </div>
        {!compact && (
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[#CBD5E1] bg-[#E9EEF5] text-[#1E3A5F]">
            <User className="h-3.5 w-3.5" aria-hidden="true" />
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="flex items-start gap-2.5">
      {!compact && (
        <div
          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
            message.isError
              ? "border border-red-200 bg-red-50 text-[#DC2626]"
              : "bg-[#1E3A5F] text-white"
          }`}
        >
          {message.isError ? (
            <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <Bot className="h-3.5 w-3.5" aria-hidden="true" />
          )}
        </div>
      )}

      <div
        className={`min-w-0 flex-1 ${
          compact ? "max-w-[94%]" : "max-w-[88%]"
        } rounded-2xl rounded-tl-sm border px-4 py-3 shadow-xs ${
          message.isError
            ? "border-red-200 bg-red-50/70 text-[#0F172A]"
            : "border-[#CBD5E1] bg-white text-[#0F172A]"
        }`}
      >
        {message.usedTools && message.usedTools.length > 0 && (
          <div className="mb-2 flex flex-wrap items-center gap-1.5">
            {message.usedTools.map((label) => (
              <span
                key={label}
                className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-semibold ${
                  message.isStreaming && !message.content
                    ? "border-blue-200 bg-blue-50 text-[#2563EB]"
                    : "border-emerald-200 bg-emerald-50/80 text-[#15803D]"
                }`}
              >
                {message.isStreaming && !message.content ? (
                  <Database className="h-3 w-3 animate-pulse" aria-hidden="true" />
                ) : (
                  <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                )}
                <span>
                  {message.isStreaming && !message.content
                    ? `Đang đọc: ${label}`
                    : `Dữ liệu: ${label}`}
                </span>
              </span>
            ))}
          </div>
        )}

        {message.content ? (
          <FormattedAnswer
            content={message.content}
            isStreaming={message.isStreaming}
          />
        ) : (
          <div className="flex items-center gap-2 py-1 text-xs font-medium text-[#475569]">
            <span className="h-2 w-2 animate-ping rounded-full bg-[#2563EB]" />
            <span>
              {message.usedTools && message.usedTools.length > 0
                ? "Đang đối chiếu hồ sơ học tập cá nhân với quy chế HUCE..."
                : "Đang đối chiếu tài liệu quy chế và tổng hợp phản hồi..."}
            </span>
          </div>
        )}

        {message.citations && message.citations.length > 0 && (
          <CitationPanel citations={message.citations} compact={compact} />
        )}

        {!message.isStreaming && message.content && (
          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => void handleCopy()}
                title="Sao chép câu trả lời"
                className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-[#475569] transition-colors duration-150 hover:bg-[#E9EEF5] hover:text-[#0F172A]"
              >
                {copied ? (
                  <>
                    <Check className="h-3 w-3 text-[#15803D]" aria-hidden="true" />
                    <span className="text-[#15803D]">Đã chép</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3 w-3" aria-hidden="true" />
                    <span>Sao chép</span>
                  </>
                )}
              </button>

              {isLatestAssistant && onRegenerate && (
                <button
                  type="button"
                  onClick={onRegenerate}
                  title="Tạo lại câu trả lời"
                  className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-[#475569] transition-colors duration-150 hover:bg-[#E9EEF5] hover:text-[#1E3A5F]"
                >
                  <RotateCcw className="h-3 w-3" aria-hidden="true" />
                  <span>Thử lại</span>
                </button>
              )}

              {timeLabel && (
                <span className="pl-1 text-[10px] text-slate-400">
                  {timeLabel}
                </span>
              )}
            </div>

            {!message.isWelcome && !message.isError && (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => {
                    setShowNoteBox(false);
                    onRate(message.id, 1);
                  }}
                  aria-label="Câu trả lời hữu ích"
                  className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium transition-colors duration-150 ${
                    message.feedback === 1
                      ? "border-emerald-300 bg-emerald-50 text-[#15803D]"
                      : "border-[#CBD5E1] bg-white text-[#475569] hover:bg-[#E9EEF5]"
                  }`}
                >
                  <ThumbsUp className="h-3 w-3" aria-hidden="true" />
                  <span>Đúng</span>
                </button>
                <button
                  type="button"
                  onClick={handleThumbsDownClick}
                  aria-label="Báo câu trả lời chưa chính xác"
                  className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium transition-colors duration-150 ${
                    message.feedback === -1
                      ? "border-red-300 bg-red-50 text-[#DC2626]"
                      : "border-[#CBD5E1] bg-white text-[#475569] hover:bg-[#E9EEF5]"
                  }`}
                >
                  <ThumbsDown className="h-3 w-3" aria-hidden="true" />
                  <span>Chưa rõ</span>
                </button>
              </div>
            )}
          </div>
        )}

        {showNoteBox && (
          <div className="mt-2.5 rounded-lg border border-amber-200 bg-amber-50/60 p-2.5 text-xs">
            <p className="font-semibold text-[#0F172A]">
              Gửi góp ý nhanh để Phòng Đào tạo bổ sung tài liệu (FR6):
            </p>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {FEEDBACK_REASONS.map((reason) => (
                <button
                  key={reason}
                  type="button"
                  onClick={() => submitCustomNote(reason)}
                  className="rounded-full border border-[#CBD5E1] bg-white px-2.5 py-0.5 text-[11px] font-medium text-[#1E3A5F] transition-colors duration-150 hover:border-[#2563EB] hover:bg-[#E9EEF5]"
                >
                  {reason}
                </button>
              ))}
            </div>
            <div className="mt-2 flex gap-1.5">
              <input
                type="text"
                value={noteInput}
                onChange={(e) => setNoteInput(e.target.value)}
                placeholder="Hoặc nhập chi tiết điểm chưa chính xác..."
                className="flex-1 rounded-md border border-[#CBD5E1] bg-white px-2.5 py-1 text-xs text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => submitCustomNote(noteInput)}
                disabled={!noteInput.trim()}
                className="rounded-md bg-[#1E3A5F] px-2.5 py-1 text-xs font-semibold text-white hover:bg-[#162B47] disabled:opacity-50"
              >
                Gửi
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
