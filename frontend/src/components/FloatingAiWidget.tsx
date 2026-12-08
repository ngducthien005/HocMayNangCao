"use client";

import { useState } from "react";
import { Bot, Send, ThumbsDown, ThumbsUp, X } from "lucide-react";
import { apiFetch, Citation } from "@/lib/api";

interface Msg {
  id?: number;
  role: "user" | "assistant";
  content: string;
  citations?: Citation[];
}

export default function FloatingAiWidget() {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<Msg[]>([
    {
      role: "assistant",
      content:
        "Xin chào! Mình là Trợ lý AI học vụ. Bạn có thể hỏi về quy chế đào tạo, điều kiện xét học bổng hoặc lịch đăng ký học phần.",
    },
  ]);

  async function sendQuestion() {
    const q = input.trim();
    if (!q || loading) return;
    setInput("");
    setMessages((prev) => [...prev, { role: "user", content: q }]);
    setLoading(true);
    try {
      const res = await apiFetch<{
        message_id: number;
        answer: string;
        citations: Citation[];
      }>("/rag/ask", {
        method: "POST",
        body: JSON.stringify({ question: q }),
      });
      setMessages((prev) => [
        ...prev,
        {
          id: res.message_id,
          role: "assistant",
          content: res.answer,
          citations: res.citations,
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content:
            "Chưa kết nối được máy chủ Backend (hoặc bạn chưa đăng nhập). Hãy khởi động FastAPI + PostgreSQL và đăng nhập để hỏi đáp trực tiếp.",
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed bottom-5 right-5 z-50">
      {open ? (
        <div className="w-80 sm:w-96 h-[470px] bg-white rounded-2xl shadow-2xl border border-slate-200 flex flex-col overflow-hidden">
          <div className="bg-[#0f3d7a] text-white px-4 py-3 flex items-center justify-between">
            <div className="flex items-center gap-2 font-semibold text-sm">
              <Bot className="w-4 h-4 text-amber-300" />
              Trợ lý AI Quy chế (RAG)
            </div>
            <button onClick={() => setOpen(false)} aria-label="Đóng chat">
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex-1 p-3 overflow-y-auto space-y-3 bg-slate-50 text-xs">
            {messages.map((m, idx) => (
              <div
                key={idx}
                className={`p-2.5 rounded-xl max-w-[90%] ${
                  m.role === "user"
                    ? "ml-auto bg-blue-600 text-white"
                    : "bg-white border border-slate-200 text-slate-800"
                }`}
              >
                <p className="whitespace-pre-wrap leading-relaxed">{m.content}</p>
                {m.citations && m.citations.length > 0 && (
                  <div className="mt-2 pt-1.5 border-t border-slate-100 space-y-1">
                    {m.citations.map((c, ci) => (
                      <div key={ci} className="text-[11px] text-blue-700 bg-blue-50 px-2 py-1 rounded">
                        Nguồn: {c.document_title} ({c.section_ref || `Trang ${c.page_number}`})
                      </div>
                    ))}
                  </div>
                )}
                {m.role === "assistant" && m.id && (
                  <div className="mt-1.5 flex gap-2 text-slate-400">
                    <button
                      onClick={() =>
                        apiFetch(`/rag/messages/${m.id}/feedback`, {
                          method: "POST",
                          body: JSON.stringify({ feedback: 1 }),
                        }).catch(() => undefined)
                      }
                      className="hover:text-emerald-600"
                      title="Hữu ích"
                    >
                      <ThumbsUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() =>
                        apiFetch(`/rag/messages/${m.id}/feedback`, {
                          method: "POST",
                          body: JSON.stringify({ feedback: -1 }),
                        }).catch(() => undefined)
                      }
                      className="hover:text-rose-600"
                      title="Chưa chính xác"
                    >
                      <ThumbsDown className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>

          <div className="px-3 py-1 bg-amber-50 border-t border-amber-100 text-[10px] text-amber-800">
            AI chỉ mang tính tham khảo. Vấn đề học vụ/học phí cần xác nhận với Phòng Đào tạo.
          </div>

          <div className="p-2 bg-white border-t border-slate-200 flex gap-2">
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && sendQuestion()}
              placeholder="Hỏi về quy chế, học bổng..."
              className="flex-1 text-xs px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
            />
            <button
              onClick={sendQuestion}
              disabled={loading}
              className="px-3 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
            >
              <Send className="w-4 h-4" />
            </button>
          </div>
        </div>
      ) : (
        <button
          onClick={() => setOpen(true)}
          className="flex items-center gap-2 px-4 py-3 rounded-full bg-[#0f3d7a] text-white shadow-xl hover:bg-blue-800 transition text-sm font-semibold"
        >
          <Bot className="w-5 h-5 text-amber-300" />
          Hỏi Trợ lý AI
        </button>
      )}
    </div>
  );
}
