"use client";

import { useState } from "react";
import { Bot, Send, ThumbsDown, ThumbsUp } from "lucide-react";
import { apiFetch, Citation } from "@/lib/api";

interface ChatItem {
  id?: number;
  role: "user" | "assistant";
  content: string;
  citations?: Citation[];
}

export default function AssistantPage() {
  const [question, setQuestion] = useState("");
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<ChatItem[]>([
    {
      role: "assistant",
      content:
        "Chào bạn! Hãy đặt câu hỏi về quy chế đào tạo, điều kiện xét học bổng, cảnh báo học vụ hoặc thủ tục sinh viên.",
    },
  ]);

  async function submit() {
    const q = question.trim();
    if (!q || loading) return;
    setQuestion("");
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
            "Không thể kết nối Backend RAG API. Vui lòng chạy Docker Compose và đăng nhập để thử nghiệm.",
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm h-[calc(100vh-8.5rem)] flex flex-col overflow-hidden">
      <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
        <div className="flex items-center gap-2 font-bold text-slate-800">
          <Bot className="w-5 h-5 text-purple-600" />
          Trợ lý AI Hỏi đáp Quy chế &amp; Thủ tục (RAG)
        </div>
        <span className="text-xs text-slate-500">Trích dẫn nguồn chính thức · Chống ảo giác</span>
      </div>

      <div className="flex-1 p-5 overflow-y-auto space-y-4 bg-slate-50">
        {messages.map((m, i) => (
          <div
            key={i}
            className={`max-w-2xl p-3.5 rounded-2xl text-sm ${
              m.role === "user"
                ? "ml-auto bg-blue-600 text-white"
                : "bg-white border border-slate-200 text-slate-800"
            }`}
          >
            <p className="whitespace-pre-wrap leading-relaxed">{m.content}</p>
            {m.citations && m.citations.length > 0 && (
              <div className="mt-3 pt-2 border-t border-slate-100 space-y-1.5">
                {m.citations.map((c, ci) => (
                  <div key={ci} className="text-xs bg-blue-50 text-blue-800 p-2 rounded-lg">
                    <strong>{c.document_title}</strong> ({c.section_ref || `Trang ${c.page_number}`})
                    <div className="text-slate-600 mt-0.5">{c.excerpt}...</div>
                  </div>
                ))}
              </div>
            )}
            {m.role === "assistant" && m.id && (
              <div className="mt-2 flex gap-3 text-slate-400">
                <button
                  onClick={() =>
                    apiFetch(`/rag/messages/${m.id}/feedback`, {
                      method: "POST",
                      body: JSON.stringify({ feedback: 1 }),
                    }).catch(() => undefined)
                  }
                  className="hover:text-emerald-600"
                >
                  <ThumbsUp className="w-4 h-4" />
                </button>
                <button
                  onClick={() =>
                    apiFetch(`/rag/messages/${m.id}/feedback`, {
                      method: "POST",
                      body: JSON.stringify({ feedback: -1 }),
                    }).catch(() => undefined)
                  }
                  className="hover:text-rose-600"
                >
                  <ThumbsDown className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
        ))}
      </div>

      <div className="px-5 py-1.5 bg-amber-50 border-t border-amber-100 text-xs text-amber-800">
        Lưu ý: Đây là trợ lý AI tham khảo. Với vấn đề học vụ hoặc học phí quan trọng, vui lòng xác nhận lại với Phòng Đào tạo.
      </div>

      <div className="p-3 bg-white border-t border-slate-200 flex gap-3">
        <input
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && submit()}
          placeholder="Ví dụ: Điều kiện để xét học bổng khuyến khích học tập là gì?"
          className="flex-1 px-4 py-2.5 text-sm border border-slate-300 rounded-xl focus:outline-none focus:border-blue-600"
        />
        <button
          onClick={submit}
          disabled={loading}
          className="px-4 py-2.5 bg-purple-600 text-white rounded-xl font-semibold text-sm hover:bg-purple-700 disabled:opacity-50 inline-flex items-center gap-2"
        >
          <Send className="w-4 h-4" /> Gửi
        </button>
      </div>
    </div>
  );
}
