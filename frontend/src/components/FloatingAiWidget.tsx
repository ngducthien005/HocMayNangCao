"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BookOpen,
  Bot,
  ExternalLink,
  Maximize2,
  Minimize2,
  Send,
  ShieldCheck,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  X,
} from "lucide-react";
import { getAuthUser } from "@/lib/api";
import { useAiChat } from "@/components/AiChatContext";

const QUICK_PROMPTS = [
  "Điều kiện học bổng?",
  "Rớt IT1020 học lại thế nào?",
  "Giới hạn tín chỉ/kỳ?",
  "Hạn nộp học phí?",
];

export default function FloatingAiWidget() {
  const pathname = usePathname();
  const {
    isOpen,
    isExpanded,
    messages,
    sending,
    offlineMode,
    draftQuestion,
    setDraftQuestion,
    closeChat,
    toggleChat,
    toggleExpand,
    sendQuestion,
    rateMessage,
    clearConversation,
  } = useAiChat();

  const [isAdmin, setIsAdmin] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setIsAdmin(getAuthUser()?.role === "admin");
  }, [pathname]);

  useEffect(() => {
    if (isOpen) {
      const timer = setTimeout(() => inputRef.current?.focus(), 50);
      return () => clearTimeout(timer);
    }
  }, [isOpen]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeChat();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, closeChat]);

  if (pathname === "/login" || pathname === "/admin" || isAdmin) {
    return null;
  }

  const assistantCount = messages.filter((m) => m.role === "assistant").length;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!draftQuestion.trim()) return;
    await sendQuestion(draftQuestion);
  }

  return (
    <div className="fixed bottom-5 right-5 z-50 flex flex-col items-end">
      {isOpen && (
        <section
          aria-label="Cửa sổ Trợ lý AI Học vụ HUCE"
          className={`mb-3 flex max-h-[82vh] flex-col overflow-hidden rounded-xl border border-[#CBD5E1] bg-white shadow-2xl transition-all duration-200 ${
            isExpanded
              ? "w-[calc(100vw-2rem)] sm:w-[640px]"
              : "w-[calc(100vw-2rem)] sm:w-[440px]"
          }`}
        >
          {/* Header */}
          <header className="flex items-center justify-between bg-[#1E3A5F] px-4 py-3 text-white">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/15">
                <Bot className="h-4 w-4 text-white" aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-sm font-semibold leading-tight">
                  Trợ lý AI Học vụ HUCE
                </h2>
                <div className="mt-0.5 flex items-center gap-2 text-xs text-slate-200">
                  <span className="inline-flex items-center gap-1">
                    <ShieldCheck className="h-3.5 w-3.5 text-emerald-300" aria-hidden="true" />
                    Ẩn danh PII
                  </span>
                  {offlineMode && (
                    <span className="rounded bg-amber-400/20 px-1.5 py-0.5 text-xs text-amber-100">
                      Demo cục bộ
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => void clearConversation()}
                title="Xóa lịch sử hội thoại (FR4)"
                aria-label="Xóa lịch sử hội thoại"
                className="rounded-md p-1.5 text-slate-200 transition-colors duration-150 hover:bg-white/15 hover:text-white"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={toggleExpand}
                title={isExpanded ? "Thu nhỏ cửa sổ" : "Mở rộng cửa sổ"}
                aria-label={isExpanded ? "Thu nhỏ cửa sổ" : "Mở rộng cửa sổ"}
                className="hidden rounded-md p-1.5 text-slate-200 transition-colors duration-150 hover:bg-white/15 hover:text-white sm:inline-flex"
              >
                {isExpanded ? (
                  <Minimize2 className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Maximize2 className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
              <Link
                href="/assistant"
                onClick={closeChat}
                title="Mở trang Trợ lý AI toàn màn hình"
                aria-label="Mở trang Trợ lý AI toàn màn hình"
                className="rounded-md p-1.5 text-slate-200 transition-colors duration-150 hover:bg-white/15 hover:text-white"
              >
                <ExternalLink className="h-4 w-4" aria-hidden="true" />
              </Link>
              <button
                type="button"
                onClick={closeChat}
                title="Đóng (Esc)"
                aria-label="Đóng Trợ lý AI"
                className="rounded-md p-1.5 text-slate-200 transition-colors duration-150 hover:bg-white/15 hover:text-white"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </header>

          {/* Quick Prompts */}
          <div className="flex flex-wrap gap-1.5 border-b border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2">
            {QUICK_PROMPTS.map((prompt) => (
              <button
                key={prompt}
                type="button"
                disabled={sending}
                onClick={() => void sendQuestion(prompt)}
                className="rounded-full border border-[#CBD5E1] bg-white px-2.5 py-1 text-xs font-medium text-[#1E3A5F] transition-colors duration-150 hover:border-[#2563EB] hover:bg-[#E9EEF5] disabled:opacity-50"
              >
                {prompt}
              </button>
            ))}
          </div>

          {/* Messages */}
          <div className="flex-1 space-y-3 overflow-y-auto bg-[#F8FAFC] p-3.5">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${
                  msg.role === "user" ? "items-end" : "items-start"
                }`}
              >
                <div
                  className={`max-w-[90%] rounded-xl px-3.5 py-2.5 text-sm leading-relaxed ${
                    msg.role === "user"
                      ? "bg-[#1E3A5F] text-white"
                      : "border border-[#CBD5E1] bg-white text-[#0F172A]"
                  }`}
                >
                  <p className="whitespace-pre-line">{msg.content}</p>

                  {msg.role === "assistant" &&
                    msg.citations &&
                    msg.citations.length > 0 && (
                      <details className="mt-2.5 rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] p-2 text-xs text-[#475569]">
                        <summary className="flex cursor-pointer items-center gap-1.5 font-semibold text-[#1E3A5F]">
                          <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                          Nguồn trích dẫn ({msg.citations.length})
                        </summary>
                        <div className="mt-2 space-y-2">
                          {msg.citations.map((c, idx) => (
                            <div
                              key={`${c.source_filename}-${idx}`}
                              className="rounded border border-[#CBD5E1] bg-white p-2"
                            >
                              <p className="font-semibold text-[#0F172A]">
                                {c.document_title}
                              </p>
                              <p className="mt-0.5 text-xs text-[#2563EB]">
                                {c.section_ref || c.source_filename}
                                {c.page_number ? ` · Trang ${c.page_number}` : ""}
                                {` · Độ khớp ${Math.round(c.score * 100)}%`}
                              </p>
                              <p className="mt-1 text-xs text-[#475569]">
                                “{c.excerpt}”
                              </p>
                            </div>
                          ))}
                        </div>
                      </details>
                    )}

                  {msg.role === "assistant" && (
                    <div className="mt-2 flex items-center justify-between gap-2 border-t border-slate-100 pt-2">
                      <span className="text-xs text-[#475569]">
                        Hữu ích không?
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => void rateMessage(msg.id, 1)}
                          aria-label="Hữu ích"
                          className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-xs transition-colors duration-150 ${
                            msg.feedback === 1
                              ? "border-emerald-300 bg-emerald-50 text-emerald-700"
                              : "border-[#CBD5E1] bg-white text-[#475569] hover:bg-[#E9EEF5]"
                          }`}
                        >
                          <ThumbsUp className="h-3.5 w-3.5" aria-hidden="true" />
                          Đúng
                        </button>
                        <button
                          type="button"
                          onClick={() => void rateMessage(msg.id, -1)}
                          aria-label="Cần cải thiện"
                          className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-xs transition-colors duration-150 ${
                            msg.feedback === -1
                              ? "border-red-300 bg-red-50 text-[#DC2626]"
                              : "border-[#CBD5E1] bg-white text-[#475569] hover:bg-[#E9EEF5]"
                          }`}
                        >
                          <ThumbsDown className="h-3.5 w-3.5" aria-hidden="true" />
                          Chưa rõ
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ))}
            {sending && (
              <div className="flex items-center gap-2 text-xs text-[#475569]">
                <Sparkles className="h-3.5 w-3.5 animate-pulse text-[#2563EB]" aria-hidden="true" />
                Trợ lý AI đang truy xuất quy chế &amp; tổng hợp câu trả lời...
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          {/* Input & Disclaimer */}
          <form
            onSubmit={handleSubmit}
            className="border-t border-[#CBD5E1] bg-white p-3"
          >
            <div className="flex items-center gap-2">
              <input
                ref={inputRef}
                type="text"
                value={draftQuestion}
                onChange={(e) => setDraftQuestion(e.target.value)}
                placeholder="Nhập câu hỏi quy chế, học bổng, môn tiên quyết..."
                className="flex-1 rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-sm text-[#0F172A] placeholder:text-[#475569] focus:border-[#2563EB] focus:bg-white focus:outline-none"
              />
              <button
                type="submit"
                disabled={sending || !draftQuestion.trim()}
                aria-label="Gửi câu hỏi"
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#1E3A5F] px-3.5 py-2 text-sm font-medium text-white transition-colors duration-150 hover:bg-[#162B47] disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Send className="h-4 w-4" aria-hidden="true" />
                Gửi
              </button>
            </div>
            <p className="mt-1.5 text-xs text-[#475569]">
              Lưu ý: AI chỉ mang tính tham khảo học vụ; vui lòng đối chiếu Phòng Đào tạo khi có thay đổi chính thức.
            </p>
          </form>
        </section>
      )}

      {/* Corner Pill Launcher */}
      <button
        type="button"
        onClick={toggleChat}
        aria-expanded={isOpen}
        aria-label={isOpen ? "Thu gọn Trợ lý AI" : "Mở Trợ lý AI"}
        className="inline-flex items-center gap-2.5 rounded-full border border-[#162B47] bg-[#1E3A5F] px-4 py-3 text-sm font-semibold text-white shadow-lg transition-colors duration-150 hover:bg-[#162B47]"
      >
        <Sparkles className="h-4 w-4 text-amber-300" aria-hidden="true" />
        <span>Trợ lý AI</span>
        <span className="tabular-nums rounded-full bg-[#2563EB] px-2 py-0.5 text-xs font-medium text-white">
          {assistantCount}
        </span>
      </button>
    </div>
  );
}
