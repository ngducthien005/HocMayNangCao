"use client";

import React, { createContext, useCallback, useContext, useState } from "react";
import {
  askRag,
  deleteRagSession,
  submitRagFeedback,
  type ChatMessageDTO,
  type Citation,
} from "@/lib/api";
import { answerDemoRag } from "@/lib/demoData";

export interface UiChatMessage {
  id: number;
  role: "user" | "assistant";
  content: string;
  citations?: Citation[];
  disclaimer?: string;
  feedback?: 1 | -1 | null;
  createdAt: string;
}

interface AiChatContextValue {
  isOpen: boolean;
  isExpanded: boolean;
  sessionId: number | null;
  messages: UiChatMessage[];
  sending: boolean;
  offlineMode: boolean;
  draftQuestion: string;
  lowQualityDemoLogs: ChatMessageDTO[];
  setDraftQuestion: (value: string) => void;
  openChat: (prefillQuestion?: string, autoSend?: boolean) => void;
  closeChat: () => void;
  toggleChat: () => void;
  toggleExpand: () => void;
  sendQuestion: (question: string) => Promise<void>;
  rateMessage: (messageId: number, value: 1 | -1) => Promise<void>;
  clearConversation: () => Promise<void>;
}

const INITIAL_WELCOME_MESSAGE: UiChatMessage = {
  id: 1,
  role: "assistant",
  content:
    "Xin chào! Tôi là Trợ lý AI Học vụ HUCE. Bạn có thể hỏi về quy chế đào tạo tín chỉ, điều kiện học bổng, học phần tiên quyết hoặc cách xử lý môn điểm F.",
  citations: [
    {
      document_title: "Quy chế đào tạo trình độ đại học theo hệ thống tín chỉ (trích yếu)",
      source_filename: "quy_che_dao_tao_tin_chi.txt",
      section_ref: "Điều 10 & Điều 14",
      page_number: 5,
      excerpt:
        "Mỗi học kỳ chính sinh viên đăng ký tối thiểu 14 tín chỉ, tối đa 22 tín chỉ; học bổng xét từ GPA >= 3.20.",
      score: 0.95,
    },
  ],
  disclaimer:
    "Trợ lý AI chỉ mang tính tham khảo dựa trên tài liệu quy chế đã nạp. Với vấn đề học vụ quan trọng, vui lòng đối chiếu với Phòng Đào tạo.",
  feedback: null,
  createdAt: new Date().toISOString(),
};

const AiChatContext = createContext<AiChatContextValue | undefined>(undefined);

export function AiChatProvider({ children }: { children: React.ReactNode }) {
  const [isOpen, setIsOpen] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [sessionId, setSessionId] = useState<number | null>(null);
  const [messages, setMessages] = useState<UiChatMessage[]>([
    INITIAL_WELCOME_MESSAGE,
  ]);
  const [sending, setSending] = useState(false);
  const [offlineMode, setOfflineMode] = useState(false);
  const [draftQuestion, setDraftQuestion] = useState("");
  const [lowQualityDemoLogs, setLowQualityDemoLogs] = useState<ChatMessageDTO[]>(
    []
  );

  const sendQuestion = useCallback(
    async (rawQuestion: string) => {
      const q = rawQuestion.trim();
      if (!q || sending) return;

      const userMsg: UiChatMessage = {
        id: Date.now(),
        role: "user",
        content: q,
        createdAt: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, userMsg]);
      setDraftQuestion("");
      setSending(true);

      try {
        const res = await askRag(q, sessionId);
        setSessionId(res.session_id);
        setOfflineMode(false);
        setMessages((prev) => [
          ...prev,
          {
            id: res.message_id,
            role: "assistant",
            content: res.answer,
            citations: res.citations,
            disclaimer: res.disclaimer,
            feedback: null,
            createdAt: new Date().toISOString(),
          },
        ]);
      } catch {
        setOfflineMode(true);
        const demoRes = answerDemoRag(q);
        setMessages((prev) => [
          ...prev,
          {
            id: Date.now() + 1,
            role: "assistant",
            content: demoRes.answer,
            citations: demoRes.citations,
            disclaimer: demoRes.disclaimer,
            feedback: null,
            createdAt: new Date().toISOString(),
          },
        ]);
      } finally {
        setSending(false);
      }
    },
    [sending, sessionId]
  );

  const openChat = useCallback(
    (prefillQuestion?: string, autoSend = false) => {
      setIsOpen(true);
      if (prefillQuestion) {
        if (autoSend) {
          void sendQuestion(prefillQuestion);
        } else {
          setDraftQuestion(prefillQuestion);
        }
      }
    },
    [sendQuestion]
  );

  const closeChat = useCallback(() => setIsOpen(false), []);
  const toggleChat = useCallback(() => setIsOpen((prev) => !prev), []);
  const toggleExpand = useCallback(() => setIsExpanded((prev) => !prev), []);

  const rateMessage = useCallback(
    async (messageId: number, value: 1 | -1) => {
      setMessages((prev) =>
        prev.map((m) => (m.id === messageId ? { ...m, feedback: value } : m))
      );

      if (value === -1) {
        const target = messages.find((m) => m.id === messageId);
        if (target) {
          setLowQualityDemoLogs((prev) => {
            if (prev.some((item) => item.id === messageId)) return prev;
            return [
              {
                id: messageId,
                role: "assistant",
                content: target.content,
                citations: target.citations || [],
                feedback: -1,
                feedback_note: "Sinh viên đánh dấu câu trả lời cần rà soát",
                created_at: new Date().toISOString(),
              },
              ...prev,
            ];
          });
        }
      }

      try {
        await submitRagFeedback(
          messageId,
          value,
          value === -1 ? "Phản hồi từ góc Trợ lý AI" : undefined
        );
      } catch {
        // Offline demo state already updated locally
      }
    },
    [messages]
  );

  const clearConversation = useCallback(async () => {
    if (sessionId) {
      try {
        await deleteRagSession(sessionId);
      } catch {
        // Ignore offline delete error
      }
    }
    setSessionId(null);
    setMessages([{ ...INITIAL_WELCOME_MESSAGE, id: Date.now() }]);
  }, [sessionId]);

  return (
    <AiChatContext.Provider
      value={{
        isOpen,
        isExpanded,
        sessionId,
        messages,
        sending,
        offlineMode,
        draftQuestion,
        lowQualityDemoLogs,
        setDraftQuestion,
        openChat,
        closeChat,
        toggleChat,
        toggleExpand,
        sendQuestion,
        rateMessage,
        clearConversation,
      }}
    >
      {children}
    </AiChatContext.Provider>
  );
}

export function useAiChat(): AiChatContextValue {
  const ctx = useContext(AiChatContext);
  if (!ctx) {
    throw new Error("useAiChat must be used within AiChatProvider");
  }
  return ctx;
}
