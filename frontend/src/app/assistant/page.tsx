"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Award,
  BookOpen,
  Bot,
  Cpu,
  CreditCard,
  Database,
  GitBranch,
  History,
  MessageSquarePlus,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  Square,
  Trash2,
} from "lucide-react";
import { useAiChat } from "@/components/AiChatContext";
import ChatMessageView from "@/components/ChatMessageView";

const TOPIC_CARDS = [
  {
    category: "Bảng điểm & Học bổng cá nhân",
    icon: Award,
    title: "Kiểm tra CPA của em & đối chiếu điều kiện học bổng",
    prompt:
      "Kiểm tra CPA, số tín chỉ tích lũy và các môn điểm F hiện tại của em xem có đủ điều kiện xét học bổng hay có nguy cơ cảnh báo học tập không?",
  },
  {
    category: "Lộ trình kỳ tới (Rule Engine)",
    icon: GitBranch,
    title: "Gợi ý các học phần em nên đăng ký học kỳ tới",
    prompt:
      "Dựa trên bảng điểm hiện tại của em và khung chương trình đào tạo, học kỳ tới em nên ưu tiên đăng ký những môn nào và môn nào đang bị chặn tiên quyết?",
  },
  {
    category: "Lịch thi & Công nợ cá nhân",
    icon: CreditCard,
    title: "Xem lịch thi sắp tới & học phí còn nợ của em",
    prompt:
      "Kiểm tra giúp em lịch học, lịch thi sắp tới (ngày thi, phòng thi) và số tiền học phí em còn nợ kèm hạn nộp là bao nhiêu?",
  },
  {
    category: "Quy chế & Chuẩn đầu ra HUCE",
    icon: BookOpen,
    title: "Chuẩn TOEIC Đồ án TN, GDTC & Quy chế 1486/2023",
    prompt:
      "Cho em hỏi điều kiện TOEIC để nhận Thực tập/Đồ án tốt nghiệp, điều kiện cấp chứng chỉ Giáo dục thể chất và quy định trang phục Văn hóa học đường HUCE?",
  },
];

function formatSessionDate(iso: string): string {
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "";
    return d.toLocaleDateString("vi-VN", {
      day: "2-digit",
      month: "2-digit",
    });
  } catch {
    return "";
  }
}

export default function AssistantPage() {
  const {
    sessionId,
    sessions,
    loadingSession,
    messages,
    sending,
    offlineMode,
    providerStatus,
    apiError,
    draftQuestion,
    setDraftQuestion,
    sendQuestion,
    stopStreaming,
    regenerateLastAnswer,
    startNewSession,
    selectSession,
    removeSession,
    refreshStatus,
    rateMessage,
  } = useAiChat();

  const [sessionFilter, setSessionFilter] = useState("");
  const bottomRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const filteredSessions = useMemo(() => {
    const q = sessionFilter.trim().toLowerCase();
    if (!q) return sessions;
    return sessions.filter((s) => s.title.toLowerCase().includes(q));
  }, [sessions, sessionFilter]);

  const hasUserTurn = messages.some((m) => m.role === "user");
  const lastAssistantId = [...messages]
    .reverse()
    .find((m) => m.role === "assistant")?.id;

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

  const engineLabel = offlineMode
    ? "Demo cục bộ"
    : providerStatus?.mode === "gemini"
      ? `${providerStatus.model} (Live SSE)`
      : providerStatus?.mode === "missing_key"
        ? "Chưa cấu hình GEMINI_API_KEY"
        : "Mock Deterministic";

  return (
    <div className="space-y-5">
      {/* Top Workspace Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#CBD5E1] bg-white px-5 py-4 shadow-xs">
        <div className="flex items-center gap-3.5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#1E3A5F] text-white">
            <Bot className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-[#0F172A] sm:text-2xl">
              Không gian Trợ lý AI Học vụ HUCE
            </h1>
            <p className="text-xs text-[#475569] sm:text-sm">
              Hỏi đáp quy chế đa lượt có trích dẫn điều khoản từ kho tri thức{" "}
              <span className="font-mono-code font-semibold text-[#1E3A5F]">
                pgvector
              </span>{" "}
              · Tự động ẩn danh PII
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-[#15803D]">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            Bảo vệ PII
          </span>
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${
              offlineMode
                ? "border-amber-200 bg-amber-50 text-[#A16207]"
                : providerStatus?.mode === "missing_key"
                  ? "border-red-200 bg-red-50 text-[#DC2626]"
                  : "border-[#CBD5E1] bg-[#F8FAFC] text-[#1E3A5F]"
            }`}
          >
            <Cpu className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{engineLabel}</span>
          </span>
        </div>
      </div>

      {/* API Error Alert Banner (hiển thị rõ khi cần cấp/đổi GEMINI_API_KEY) */}
      {apiError && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-xs text-[#DC2626]">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <div>
              <p className="font-bold">Cảnh báo kết nối Gemini API</p>
              <p className="mt-0.5 text-red-800">{apiError}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void refreshStatus()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-red-300 bg-white px-3 py-1.5 text-xs font-semibold text-[#DC2626] transition-colors duration-150 hover:bg-red-100"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Kiểm tra lại API</span>
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left Sidebar: Saved Sessions & Engine Telemetry */}
        <aside className="flex flex-col justify-between rounded-2xl border border-[#CBD5E1] bg-white p-4 shadow-xs lg:col-span-4 xl:col-span-3">
          <div>
            <button
              type="button"
              onClick={() => {
                startNewSession();
                textareaRef.current?.focus();
              }}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#1E3A5F] px-3.5 py-2.5 text-sm font-semibold text-white transition-colors duration-150 hover:bg-[#162B47]"
            >
              <MessageSquarePlus className="h-4 w-4" aria-hidden="true" />
              <span>Cuộc hội thoại mới</span>
            </button>

            <div className="mt-4 flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0F172A]">
                <History className="h-3.5 w-3.5 text-[#1E3A5F]" aria-hidden="true" />
                Lịch sử phiên ({sessions.length})
              </span>
              {sessionId && (
                <span className="font-mono-code rounded bg-[#E9EEF5] px-1.5 py-0.5 text-[11px] font-semibold text-[#1E3A5F]">
                  Đang mở #{sessionId}
                </span>
              )}
            </div>

            {sessions.length > 3 && (
              <div className="relative mt-2.5">
                <Search
                  className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#475569]"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  value={sessionFilter}
                  onChange={(e) => setSessionFilter(e.target.value)}
                  placeholder="Lọc phiên trò chuyện..."
                  className="w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] py-1.5 pl-8 pr-2.5 text-xs text-[#0F172A] focus:border-[#2563EB] focus:bg-white focus:outline-none"
                />
              </div>
            )}

            {filteredSessions.length === 0 ? (
              <div className="mt-3 rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] p-3.5 text-xs leading-relaxed text-[#475569]">
                {sessions.length === 0
                  ? "Chưa có phiên lưu trên máy chủ. Khi bạn đặt câu hỏi đầu tiên, phiên đa lượt sẽ tự động được lưu tại đây."
                  : "Không tìm thấy phiên khớp từ khóa."}
              </div>
            ) : (
              <ul className="mt-2.5 max-h-[340px] space-y-1.5 overflow-y-auto pr-0.5">
                {filteredSessions.map((s) => {
                  const active = sessionId === s.id;
                  return (
                    <li
                      key={s.id}
                      className={`group flex items-center justify-between gap-1.5 rounded-xl border px-3 py-2 text-xs transition-colors duration-150 ${
                        active
                          ? "border-[#1E3A5F] bg-[#E9EEF5] font-semibold text-[#1E3A5F]"
                          : "border-[#CBD5E1]/80 bg-[#F8FAFC] text-[#0F172A] hover:border-[#2563EB]/60 hover:bg-white"
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => void selectSession(s.id)}
                        className="min-w-0 flex-1 text-left"
                      >
                        <p className="truncate">{s.title}</p>
                        <p className="mt-0.5 text-[10px] font-normal text-[#475569]">
                          Phiên #{s.id} · {formatSessionDate(s.created_at)}
                        </p>
                      </button>
                      <button
                        type="button"
                        onClick={() => void removeSession(s.id)}
                        aria-label={`Xóa phiên ${s.title}`}
                        title="Xóa phiên này"
                        className="rounded-md p-1 text-[#475569] opacity-75 transition-colors duration-150 hover:bg-red-50 hover:text-[#DC2626] group-hover:opacity-100"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          {/* Vector & Model Telemetry Card */}
          <div className="mt-6 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] p-3 text-xs">
            <div className="flex items-center gap-1.5 font-semibold text-[#1E3A5F]">
              <Database className="h-3.5 w-3.5 text-[#2563EB]" aria-hidden="true" />
              <span>Cấu hình RAG hiện hành</span>
            </div>
            <dl className="mt-2 space-y-1 text-[11px] text-[#475569]">
              <div className="flex justify-between gap-2">
                <dt>Mô hình ngôn ngữ:</dt>
                <dd className="font-mono-code font-semibold text-[#0F172A]">
                  {providerStatus?.model || "gemini-3.5-flash-lite"}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt>Vector Embedding:</dt>
                <dd className="font-mono-code font-semibold text-[#0F172A]">
                  {providerStatus?.embed_model || "gemini-embedding-001"}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt>Truy xuất:</dt>
                <dd className="font-semibold text-[#15803D]">
                  Hybrid HNSW + SQL
                </dd>
              </div>
            </dl>
          </div>
        </aside>

        {/* Main Multi-turn Conversation Area */}
        <section className="flex min-h-[620px] flex-col overflow-hidden rounded-2xl border border-[#CBD5E1] bg-white shadow-xs lg:col-span-8 xl:col-span-9">
          {/* Conversation Status Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#CBD5E1] bg-[#F8FAFC] px-4 py-3">
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-[#15803D]" />
              <h2 className="text-sm font-bold text-[#0F172A]">
                {sessionId
                  ? `Hội thoại đa lượt · Phiên #${sessionId}`
                  : "Phiên tư vấn quy chế mới"}
              </h2>
            </div>
            <span className="text-xs text-[#475569]">
              {sessionId
                ? "Đang ghi nhớ mạch hội thoại để trả lời câu hỏi nối tiếp"
                : "Chọn chủ đề bên dưới hoặc nhập câu hỏi bất kỳ"}
            </span>
          </div>

          {/* Messages & Starter Topic Grid */}
          <div className="flex-1 space-y-4 overflow-y-auto bg-[#F8FAFC]/60 p-4 sm:p-5">
            {loadingSession ? (
              <div className="flex h-40 items-center justify-center text-sm text-[#475569]">
                Đang tải lịch sử phiên hội thoại...
              </div>
            ) : (
              <>
                {messages.map((m) => (
                  <ChatMessageView
                    key={m.id}
                    message={m}
                    isLatestAssistant={m.id === lastAssistantId}
                    onRate={(id, val, note) => void rateMessage(id, val, note)}
                    onRegenerate={() => void regenerateLastAnswer()}
                  />
                ))}

                {!hasUserTurn && (
                  <div className="pt-2">
                    <p className="mb-2.5 text-xs font-semibold text-[#475569]">
                      Chủ đề học vụ sinh viên tra cứu nhiều nhất:
                    </p>
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      {TOPIC_CARDS.map((card) => {
                        const Icon = card.icon;
                        return (
                          <button
                            key={card.title}
                            type="button"
                            disabled={sending}
                            onClick={() => void sendQuestion(card.prompt)}
                            className="group flex flex-col items-start rounded-xl border border-[#CBD5E1] bg-white p-3.5 text-left transition-all duration-150 hover:border-[#2563EB] hover:bg-[#F8FAFC] disabled:opacity-50"
                          >
                            <div className="flex items-center gap-2">
                              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#E9EEF5] text-[#1E3A5F] transition-colors duration-150 group-hover:bg-[#1E3A5F] group-hover:text-white">
                                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                              </span>
                              <span className="text-[11px] font-semibold text-[#2563EB]">
                                {card.category}
                              </span>
                            </div>
                            <p className="mt-2 text-xs font-bold text-[#0F172A]">
                              {card.title}
                            </p>
                            <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-[#475569]">
                              {card.prompt}
                            </p>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </>
            )}
            <div ref={bottomRef} />
          </div>

          {/* Composer */}
          <form
            onSubmit={handleSubmit}
            className="border-t border-[#CBD5E1] bg-white p-4"
          >
            <div className="flex items-end gap-2.5">
              <textarea
                id="assistant-chat-input"
                ref={textareaRef}
                rows={2}
                value={draftQuestion}
                onChange={(e) => setDraftQuestion(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={
                  sessionId
                    ? "Nhập câu hỏi nối tiếp trong phiên này (VD: Thế còn mức học bổng Xuất sắc?)..."
                    : "Đặt câu hỏi về quy chế đào tạo, học bổng, học phần tiên quyết, học phí..."
                }
                className="max-h-32 min-h-[46px] flex-1 resize-none rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-[#0F172A] placeholder:text-[#475569] focus:border-[#2563EB] focus:bg-white focus:outline-none"
              />
              {sending ? (
                <button
                  type="button"
                  onClick={stopStreaming}
                  className="inline-flex h-[46px] shrink-0 items-center gap-2 rounded-xl border border-red-300 bg-red-50 px-4 text-sm font-semibold text-[#DC2626] transition-colors duration-150 hover:bg-red-100"
                >
                  <Square className="h-4 w-4 fill-current" aria-hidden="true" />
                  <span>Dừng sinh</span>
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={!draftQuestion.trim()}
                  className="inline-flex h-[46px] shrink-0 items-center gap-2 rounded-xl bg-[#1E3A5F] px-5 text-sm font-semibold text-white transition-colors duration-150 hover:bg-[#162B47] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Send className="h-4 w-4" aria-hidden="true" />
                  <span>Gửi câu hỏi</span>
                </button>
              )}
            </div>
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-[#475569]">
              <span>
                Trợ lý AI chỉ mang tính tham khảo dựa trên tài liệu đã nạp; vui
                lòng đối chiếu Phòng Đào tạo với quyết định chính thức.
              </span>
              <span className="font-mono-code text-[11px]">
                Enter để gửi · Shift+Enter xuống dòng
              </span>
            </div>
          </form>
        </section>
      </div>
    </div>
  );
}
