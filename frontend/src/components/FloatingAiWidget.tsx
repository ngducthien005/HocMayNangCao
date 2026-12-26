"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  Bot,
  ExternalLink,
  Maximize2,
  MessageSquarePlus,
  Minimize2,
  Send,
  ShieldCheck,
  Sparkles,
  Square,
  Trash2,
  X,
} from "lucide-react";
import { getAuthUser } from "@/lib/api";
import { useAiChat } from "@/components/AiChatContext";
import ChatMessageView from "@/components/ChatMessageView";

function getContextualPrompts(pathname: string, tab: string | null): string[] {
  if (pathname === "/roadmap") {
    return [
      "Kỳ tới em nên đăng ký những môn nào?",
      "Môn điểm F của em đang chặn những môn nào?",
      "Giới hạn tín chỉ tối thiểu và tối đa mỗi kỳ?",
    ];
  }
  if (pathname === "/academics" && tab === "tuition") {
    return [
      "Kiểm tra công nợ học phí hiện tại của em?",
      "Đóng học phí muộn bị xử lý thế nào?",
      "Thủ tục miễn giảm học phí diện chính sách?",
    ];
  }
  if (pathname === "/academics" && tab === "schedules") {
    return [
      "Lịch thi sắp tới của em ngày nào, phòng nào?",
      "Thời khóa biểu lịch học của em kỳ này?",
      "Vắng thi kết thúc học phần xử lý thế nào?",
    ];
  }
  if (pathname === "/academics" && tab === "grades") {
    return [
      "CPA hiện tại của em đủ xét học bổng không?",
      "Bảng điểm và các môn nợ hiện tại của em?",
      "Điều kiện TOEIC nhận Đồ án tốt nghiệp?",
    ];
  }
  return [
    "CPA & môn nợ hiện tại của em?",
    "Lịch thi sắp tới của em?",
    "Em còn nợ bao nhiêu học phí?",
    "Kỳ tới em nên đăng ký môn gì?",
  ];
}

export default function FloatingAiWidget() {
  return (
    <React.Suspense fallback={null}>
      <FloatingAiWidgetInner />
    </React.Suspense>
  );
}

function FloatingAiWidgetInner() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const activeTab = searchParams.get("tab");

  const {
    isOpen,
    isExpanded,
    sessionId,
    messages,
    sending,
    offlineMode,
    providerStatus,
    apiError,
    draftQuestion,
    setDraftQuestion,
    closeChat,
    toggleChat,
    toggleExpand,
    sendQuestion,
    stopStreaming,
    regenerateLastAnswer,
    startNewSession,
    rateMessage,
    clearConversation,
  } = useAiChat();

  const [isAdmin, setIsAdmin] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  const quickPrompts = useMemo(
    () => getContextualPrompts(pathname, activeTab),
    [pathname, activeTab]
  );

  useEffect(() => {
    setIsAdmin(getAuthUser()?.role === "admin");
  }, [pathname]);

  useEffect(() => {
    if (isOpen) {
      const timer = setTimeout(() => textareaRef.current?.focus(), 50);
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

  //Ẩn ở trang đăng nhập, trang admin hoặc khi đang ở sẵn trang /assistant toàn màn hình
  if (
    pathname === "/login" ||
    pathname === "/admin" ||
    pathname === "/assistant" ||
    isAdmin
  ) {
    return null;
  }

  const lastAssistantId = [...messages]
    .reverse()
    .find((m) => m.role === "assistant")?.id;
  const userTurnCount = messages.filter((m) => m.role === "user").length;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!draftQuestion.trim() || sending) return;
    await sendQuestion(draftQuestion);
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      if (draftQuestion.trim() && !sending) {
        void sendQuestion(draftQuestion);
      }
    }
  }

  const modeBadge = offlineMode
    ? { label: "Demo cục bộ", cls: "bg-amber-400/20 text-amber-100" }
    : providerStatus?.mode === "gemini"
      ? {
          label: `${providerStatus.model} · SSE`,
          cls: "bg-emerald-400/20 text-emerald-100",
        }
      : providerStatus?.mode === "missing_key"
        ? { label: "Thiếu API Key", cls: "bg-red-400/25 text-red-100" }
        : { label: "Mock RAG", cls: "bg-white/15 text-slate-200" };

  return (
    <div className="fixed bottom-5 right-5 z-50 flex flex-col items-end">
      {isOpen && (
        <section
          aria-label="Cửa sổ Trợ lý AI Học vụ HUCE"
          className={`mb-3 flex max-h-[84vh] flex-col overflow-hidden rounded-2xl border border-[#CBD5E1] bg-white shadow-2xl transition-all duration-200 ${
            isExpanded
              ? "h-[78vh] w-[calc(100vw-2rem)] sm:w-[660px]"
              : "h-[68vh] w-[calc(100vw-2rem)] sm:w-[450px]"
          }`}
        >
          {/* Header */}
          <header className="flex items-center justify-between border-b border-[#162B47] bg-[#1E3A5F] px-4 py-3 text-white">
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/15 ring-1 ring-white/20">
                <Bot className="h-4 w-4 text-white" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h2 className="truncate text-sm font-bold leading-tight">
                    Trợ lý AI Học vụ HUCE
                  </h2>
                  {sessionId && (
                    <span className="font-mono-code rounded bg-white/10 px-1.5 py-0.5 text-[10px] text-slate-200">
                      #{sessionId}
                    </span>
                  )}
                </div>
                <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-200">
                  <span className="inline-flex items-center gap-1">
                    <ShieldCheck
                      className="h-3.5 w-3.5 text-emerald-300"
                      aria-hidden="true"
                    />
                    Ẩn danh PII
                  </span>
                  <span className={`rounded px-1.5 py-0.5 font-medium ${modeBadge.cls}`}>
                    {modeBadge.label}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-0.5">
              <button
                type="button"
                onClick={startNewSession}
                title="Phiên hội thoại mới"
                aria-label="Tạo phiên hội thoại mới"
                className="rounded-lg p-1.5 text-slate-200 transition-colors duration-150 hover:bg-white/15 hover:text-white"
              >
                <MessageSquarePlus className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => void clearConversation()}
                title="Xóa phiên hội thoại hiện tại (FR4)"
                aria-label="Xóa phiên hội thoại hiện tại"
                className="rounded-lg p-1.5 text-slate-200 transition-colors duration-150 hover:bg-white/15 hover:text-white"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={toggleExpand}
                title={isExpanded ? "Thu nhỏ cửa sổ" : "Mở rộng cửa sổ"}
                aria-label={isExpanded ? "Thu nhỏ cửa sổ" : "Mở rộng cửa sổ"}
                className="hidden rounded-lg p-1.5 text-slate-200 transition-colors duration-150 hover:bg-white/15 hover:text-white sm:inline-flex"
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
                title="Mở không gian Trợ lý AI toàn màn hình"
                aria-label="Mở không gian Trợ lý AI toàn màn hình"
                className="rounded-lg p-1.5 text-slate-200 transition-colors duration-150 hover:bg-white/15 hover:text-white"
              >
                <ExternalLink className="h-4 w-4" aria-hidden="true" />
              </Link>
              <button
                type="button"
                onClick={closeChat}
                title="Đóng (Esc)"
                aria-label="Đóng Trợ lý AI"
                className="rounded-lg p-1.5 text-slate-200 transition-colors duration-150 hover:bg-white/15 hover:text-white"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </header>

          {/* API Key / Server Warning Banner */}
          {apiError && (
            <div className="flex items-start gap-2 border-b border-red-200 bg-red-50 px-3.5 py-2 text-xs text-[#DC2626]">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <p className="min-w-0 flex-1 leading-snug">{apiError}</p>
            </div>
          )}

          {/* Contextual Quick Prompts */}
          <div className="flex gap-1.5 overflow-x-auto border-b border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2">
            {quickPrompts.map((prompt) => (
              <button
                key={prompt}
                type="button"
                disabled={sending}
                onClick={() => void sendQuestion(prompt)}
                className="shrink-0 rounded-full border border-[#CBD5E1] bg-white px-2.5 py-1 text-xs font-medium text-[#1E3A5F] transition-colors duration-150 hover:border-[#2563EB] hover:bg-[#E9EEF5] disabled:opacity-50"
              >
                {prompt}
              </button>
            ))}
          </div>

          {/* Messages Stream */}
          <div className="flex-1 space-y-3.5 overflow-y-auto bg-[#F8FAFC] p-3.5">
            {messages.map((msg) => (
              <ChatMessageView
                key={msg.id}
                message={msg}
                compact
                isLatestAssistant={msg.id === lastAssistantId}
                onRate={(id, val, note) => void rateMessage(id, val, note)}
                onRegenerate={() => void regenerateLastAnswer()}
              />
            ))}
            <div ref={bottomRef} />
          </div>

          {/* Multi-line Composer */}
          <form
            onSubmit={handleSubmit}
            className="border-t border-[#CBD5E1] bg-white p-3"
          >
            <div className="flex items-end gap-2">
              <textarea
                ref={textareaRef}
                rows={1}
                value={draftQuestion}
                onChange={(e) => setDraftQuestion(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Đặt câu hỏi quy chế, hoặc hỏi nối tiếp câu trước..."
                className="max-h-24 min-h-[38px] flex-1 resize-none rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-sm text-[#0F172A] placeholder:text-[#475569] focus:border-[#2563EB] focus:bg-white focus:outline-none"
              />
              {sending ? (
                <button
                  type="button"
                  onClick={stopStreaming}
                  aria-label="Dừng sinh câu trả lời"
                  className="inline-flex h-[38px] shrink-0 items-center gap-1.5 rounded-xl border border-red-300 bg-red-50 px-3 text-xs font-semibold text-[#DC2626] transition-colors duration-150 hover:bg-red-100"
                >
                  <Square className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                  <span>Dừng</span>
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={!draftQuestion.trim()}
                  aria-label="Gửi câu hỏi"
                  className="inline-flex h-[38px] shrink-0 items-center gap-1.5 rounded-xl bg-[#1E3A5F] px-3.5 text-sm font-semibold text-white transition-colors duration-150 hover:bg-[#162B47] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Send className="h-4 w-4" aria-hidden="true" />
                  <span>Gửi</span>
                </button>
              )}
            </div>
            <div className="mt-1.5 flex items-center justify-between text-[11px] text-[#475569]">
              <span>Enter gửi · Shift+Enter xuống dòng</span>
              <Link
                href="/assistant"
                onClick={closeChat}
                className="font-semibold text-[#2563EB] hover:underline"
              >
                Mở toàn màn hình
              </Link>
            </div>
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
        {userTurnCount > 0 && (
          <span className="tabular-nums rounded-full bg-[#2563EB] px-2 py-0.5 text-xs font-semibold text-white">
            {userTurnCount}
          </span>
        )}
      </button>
    </div>
  );
}
