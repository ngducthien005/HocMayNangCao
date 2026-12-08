"use client";

import React, { useEffect, useState } from "react";
import {
  BookOpen,
  Bot,
  MessageSquarePlus,
  Send,
  ShieldCheck,
  ThumbsDown,
  ThumbsUp,
  Trash2,
} from "lucide-react";
import {
  deleteRagSession,
  listRagMessages,
  listRagSessions,
  type ChatMessageDTO,
  type ChatSessionDTO,
} from "@/lib/api";
import { useAiChat } from "@/components/AiChatContext";

const SAMPLE_PROMPTS = [
  "Điều kiện xét học bổng khuyến khích học tập HUCE là gì?",
  "Sinh viên bị điểm F môn IT1020 thì học lại và đăng ký môn sau thế nào?",
  "Mỗi học kỳ chính được đăng ký tối thiểu và tối đa bao nhiêu tín chỉ?",
];

export default function AssistantPage() {
  const {
    messages,
    sending,
    offlineMode,
    sendQuestion,
    rateMessage,
    clearConversation,
  } = useAiChat();

  const [sessions, setSessions] = useState<ChatSessionDTO[]>([]);
  const [selectedSessionId, setSelectedSessionId] = useState<number | null>(
    null
  );
  const [serverMessages, setServerMessages] = useState<ChatMessageDTO[] | null>(
    null
  );
  const [input, setInput] = useState("");

  useEffect(() => {
    listRagSessions()
      .then((res) => setSessions(res))
      .catch(() => setSessions([]));
  }, [messages.length]);

  async function handleSelectSession(id: number) {
    setSelectedSessionId(id);
    try {
      const msgs = await listRagMessages(id);
      setServerMessages(msgs);
    } catch {
      setServerMessages(null);
    }
  }

  async function handleDeleteSession(id: number) {
    try {
      await deleteRagSession(id);
      setSessions((prev) => prev.filter((s) => s.id !== id));
      if (selectedSessionId === id) {
        setSelectedSessionId(null);
        setServerMessages(null);
      }
    } catch {
      setSessions((prev) => prev.filter((s) => s.id !== id));
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!input.trim()) return;
    setSelectedSessionId(null);
    setServerMessages(null);
    const q = input;
    setInput("");
    await sendQuestion(q);
  }

  const displayedMessages = serverMessages
    ? serverMessages.map((m) => ({
        id: m.id,
        role: m.role as "user" | "assistant",
        content: m.content,
        citations: m.citations,
        feedback: m.feedback as 1 | -1 | null | undefined,
      }))
    : messages;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#0F172A]">
            Trợ lý AI Hỏi đáp Quy chế (FR1, FR4)
          </h1>
          <p className="text-sm text-[#475569]">
            Không gian tra cứu RAG toàn màn hình kèm lịch sử phiên hội thoại và
            trích dẫn quy chế
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-[#15803D]">
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            Ẩn danh PII
          </span>
          {offlineMode && (
            <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-medium text-[#A16207]">
              Chế độ Demo cục bộ
            </span>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Session Sidebar */}
        <aside className="rounded-xl border border-[#CBD5E1] bg-white p-4 lg:col-span-4">
          <button
            type="button"
            onClick={() => {
              setSelectedSessionId(null);
              setServerMessages(null);
              void clearConversation();
            }}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#1E3A5F] px-3 py-2 text-sm font-semibold text-white transition-colors duration-150 hover:bg-[#162B47]"
          >
            <MessageSquarePlus className="h-4 w-4" aria-hidden="true" />
            <span>Cuộc hội thoại mới</span>
          </button>

          <p className="mt-5 text-xs font-semibold uppercase tracking-wide text-[#475569]">
            Phiên đã lưu (FR4)
          </p>

          {sessions.length === 0 ? (
            <p className="mt-2 rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] p-3 text-xs text-[#475569]">
              Chưa có phiên lưu trên máy chủ. Các câu hỏi hiện tại đang đồng bộ
              với cửa sổ Trợ lý AI ở góc phải.
            </p>
          ) : (
            <ul className="mt-2 space-y-2">
              {sessions.map((s) => (
                <li
                  key={s.id}
                  className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs ${
                    selectedSessionId === s.id
                      ? "border-[#1E3A5F] bg-[#E9EEF5] font-semibold text-[#1E3A5F]"
                      : "border-[#CBD5E1] bg-[#F8FAFC] text-[#0F172A]"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => void handleSelectSession(s.id)}
                    className="min-w-0 flex-1 truncate text-left"
                  >
                    {s.title}
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDeleteSession(s.id)}
                    aria-label="Xóa phiên trò chuyện"
                    className="rounded p-1 text-[#475569] hover:bg-red-50 hover:text-[#DC2626]"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          )}

          <div className="mt-6 space-y-2 border-t border-[#CBD5E1] pt-4">
            <p className="text-xs font-semibold text-[#475569]">
              Gợi ý câu hỏi nhanh:
            </p>
            {SAMPLE_PROMPTS.map((p) => (
              <button
                key={p}
                type="button"
                disabled={sending}
                onClick={() => {
                  setSelectedSessionId(null);
                  setServerMessages(null);
                  void sendQuestion(p);
                }}
                className="block w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-left text-xs text-[#1E3A5F] transition-colors duration-150 hover:border-[#2563EB] hover:bg-[#E9EEF5]"
              >
                {p}
              </button>
            ))}
          </div>
        </aside>

        {/* Main Chat Area */}
        <section className="flex min-h-[560px] flex-col overflow-hidden rounded-xl border border-[#CBD5E1] bg-white lg:col-span-8">
          <div className="flex items-center gap-2 border-b border-[#CBD5E1] bg-[#F8FAFC] px-4 py-3">
            <Bot className="h-5 w-5 text-[#1E3A5F]" aria-hidden="true" />
            <h2 className="text-sm font-bold text-[#0F172A]">
              Hội thoại Quy chế &amp; Học vụ
            </h2>
          </div>

          <div className="flex-1 space-y-4 overflow-y-auto p-4">
            {displayedMessages.map((m) => (
              <div
                key={m.id}
                className={`flex flex-col ${
                  m.role === "user" ? "items-end" : "items-start"
                }`}
              >
                <div
                  className={`max-w-[85%] rounded-xl px-4 py-3 text-sm leading-relaxed ${
                    m.role === "user"
                      ? "bg-[#1E3A5F] text-white"
                      : "border border-[#CBD5E1] bg-[#F8FAFC] text-[#0F172A]"
                  }`}
                >
                  <p className="whitespace-pre-line">{m.content}</p>

                  {m.role === "assistant" &&
                    m.citations &&
                    m.citations.length > 0 && (
                      <details className="mt-3 rounded-lg border border-[#CBD5E1] bg-white p-2.5 text-xs">
                        <summary className="flex cursor-pointer items-center gap-1.5 font-semibold text-[#1E3A5F]">
                          <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                          Xem nguồn trích dẫn ({m.citations.length})
                        </summary>
                        <div className="mt-2 space-y-2">
                          {m.citations.map((c, idx) => (
                            <div
                              key={`${c.source_filename}-${idx}`}
                              className="rounded border border-[#CBD5E1] bg-[#F8FAFC] p-2"
                            >
                              <p className="font-semibold text-[#0F172A]">
                                {c.document_title}
                              </p>
                              <p className="text-xs text-[#2563EB]">
                                {c.section_ref || c.source_filename}
                                {c.page_number ? ` · Trang ${c.page_number}` : ""}
                              </p>
                              <p className="mt-1 text-xs text-[#475569]">
                                “{c.excerpt}”
                              </p>
                            </div>
                          ))}
                        </div>
                      </details>
                    )}

                  {m.role === "assistant" && (
                    <div className="mt-2.5 flex items-center gap-2 border-t border-[#CBD5E1] pt-2">
                      <button
                        type="button"
                        onClick={() => void rateMessage(m.id, 1)}
                        className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-xs ${
                          m.feedback === 1
                            ? "border-emerald-300 bg-emerald-50 text-[#15803D]"
                            : "border-[#CBD5E1] bg-white text-[#475569] hover:bg-[#E9EEF5]"
                        }`}
                      >
                        <ThumbsUp className="h-3.5 w-3.5" aria-hidden="true" />
                        Hữu ích
                      </button>
                      <button
                        type="button"
                        onClick={() => void rateMessage(m.id, -1)}
                        className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-xs ${
                          m.feedback === -1
                            ? "border-red-300 bg-red-50 text-[#DC2626]"
                            : "border-[#CBD5E1] bg-white text-[#475569] hover:bg-[#E9EEF5]"
                        }`}
                      >
                        <ThumbsDown className="h-3.5 w-3.5" aria-hidden="true" />
                        Chưa chính xác
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>

          <form
            onSubmit={handleSubmit}
            className="border-t border-[#CBD5E1] bg-white p-4"
          >
            <div className="flex gap-2">
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Đặt câu hỏi về quy chế đào tạo, học bổng, học phí..."
                className="flex-1 rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3.5 py-2 text-sm text-[#0F172A] focus:border-[#2563EB] focus:bg-white focus:outline-none"
              />
              <button
                type="submit"
                disabled={sending || !input.trim()}
                className="inline-flex items-center gap-2 rounded-lg bg-[#1E3A5F] px-4 py-2 text-sm font-semibold text-white transition-colors duration-150 hover:bg-[#162B47] disabled:opacity-50"
              >
                <Send className="h-4 w-4" aria-hidden="true" />
                <span>{sending ? "Đang gửi..." : "Gửi"}</span>
              </button>
            </div>
            <p className="mt-2 text-xs text-[#475569]">
              Trợ lý AI chỉ mang tính tham khảo dựa trên tài liệu đã nạp; với
              vấn đề học vụ quan trọng, vui lòng đối chiếu Phòng Đào tạo.
            </p>
          </form>
        </section>
      </div>
    </div>
  );
}
