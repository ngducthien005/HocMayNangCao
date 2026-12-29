"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  AUTH_CHANGED_EVENT,
  ApiHttpError,
  deleteRagSession,
  fetchRagStatus,
  getAuthUser,
  getToken,
  listRagMessages,
  listRagSessions,
  streamAskRag,
  submitRagFeedback,
  type AiProviderStatusDTO,
  type ChatMessageDTO,
  type ChatSessionDTO,
  type Citation,
} from "@/lib/api";
import { answerDemoRag } from "@/lib/demoData";

export interface UiChatMessage {
  id: number;
  role: "user" | "assistant";
  content: string;
  citations?: Citation[];
  usedTools?: string[];
  disclaimer?: string;
  feedback?: 1 | -1 | null;
  isStreaming?: boolean;
  isError?: boolean;
  isWelcome?: boolean;
  createdAt: string;
}

interface AiChatContextValue {
  isOpen: boolean;
  isExpanded: boolean;
  sessionId: number | null;
  sessions: ChatSessionDTO[];
  loadingSession: boolean;
  messages: UiChatMessage[];
  sending: boolean;
  offlineMode: boolean;
  providerStatus: AiProviderStatusDTO | null;
  apiError: string | null;
  draftQuestion: string;
  lowQualityDemoLogs: ChatMessageDTO[];
  setDraftQuestion: (value: string) => void;
  openChat: (prefillQuestion?: string, autoSend?: boolean) => void;
  closeChat: () => void;
  toggleChat: () => void;
  toggleExpand: () => void;
  sendQuestion: (question: string) => Promise<void>;
  stopStreaming: () => void;
  regenerateLastAnswer: () => Promise<void>;
  startNewSession: () => void;
  selectSession: (targetSessionId: number) => Promise<void>;
  removeSession: (targetSessionId: number) => Promise<void>;
  refreshStatus: () => Promise<void>;
  rateMessage: (
    messageId: number,
    value: 1 | -1,
    note?: string
  ) => Promise<void>;
  clearConversation: () => Promise<void>;
}

function createWelcomeMessage(): UiChatMessage {
  return {
    id: 1,
    role: "assistant",
    content:
      "Xin chào! Tôi là **Trợ lý AI Học vụ Cá nhân hóa**.\n• **Dữ liệu cá nhân:** Kiểm tra bảng điểm, CPA, môn nợ, lịch học/lịch thi, công nợ học phí và gợi ý lộ trình môn học kỳ tới của riêng bạn.\n• **Đối chiếu quy chế chính thức:** Tự động so sánh kết quả của bạn với QĐ 1486/2023 (ĐH & Bậc 7), QĐ 33/2016, chuẩn TOEIC (TB 551/2025), GDTC và Văn hóa học đường.",
    citations: [
      {
        document_title:
          "Quy định về xét, cấp học bổng khuyến khích học tập (QĐ 1061/QĐ-ĐHXD)",
        source_filename: "QD_1061_DHXD_2020_Hoc_bong_KKHT.pdf",
        section_ref: "Chương II - Điều 4, 5, 6",
        page_number: 4,
        excerpt:
          "Mỗi học kỳ chính sinh viên đăng ký tối thiểu 14 tín chỉ, tối đa 22 tín chỉ; học bổng KKHT xét từ GPA học kỳ >= 2.50 (Khá), >= 3.20 (Giỏi), >= 3.60 (Xuất sắc), không có môn dưới C, tối thiểu 15 tín chỉ.",
        score: 0.95,
      },
    ],
    disclaimer:
      "Trợ lý AI chỉ mang tính tham khảo dựa trên tài liệu quy chế đã nạp. Với vấn đề học vụ quan trọng, vui lòng đối chiếu với Phòng Đào tạo.",
    feedback: null,
    isWelcome: true,
    createdAt: new Date().toISOString(),
  };
}

const AiChatContext = createContext<AiChatContextValue | undefined>(undefined);

export function AiChatProvider({ children }: { children: React.ReactNode }) {
  const [isOpen, setIsOpen] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [sessionId, setSessionId] = useState<number | null>(null);
  const [sessions, setSessions] = useState<ChatSessionDTO[]>([]);
  const [loadingSession, setLoadingSession] = useState(false);
  const [messages, setMessages] = useState<UiChatMessage[]>(() => [
    createWelcomeMessage(),
  ]);
  const [sending, setSending] = useState(false);
  const [offlineMode, setOfflineMode] = useState(false);
  const [providerStatus, setProviderStatus] =
    useState<AiProviderStatusDTO | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);
  const [draftQuestion, setDraftQuestion] = useState("");
  const [lowQualityDemoLogs, setLowQualityDemoLogs] = useState<ChatMessageDTO[]>(
    []
  );

  const abortRef = useRef<AbortController | null>(null);
  const lastQuestionRef = useRef<string>("");
  const authIdentityRef = useRef<string | null>(null);

  const refreshSessions = useCallback(async () => {
    const token = getToken();
    if (!token || token === "demo-local-token") {
      setSessions([]);
      return;
    }
    try {
      const list = await listRagSessions();
      setSessions(list);
    } catch {
      // ignore when unauthenticated or offline
    }
  }, []);

  const refreshStatus = useCallback(async () => {
    const token = getToken();
    if (!token || token === "demo-local-token") {
      setProviderStatus(null);
      setOfflineMode(true);
      setApiError(null);
      return;
    }
    try {
      const st = await fetchRagStatus();
      setProviderStatus(st);
      setOfflineMode(false);
      if (st.mode === "missing_key") {
        setApiError(
          "Máy chủ AI đang đặt AI_PROVIDER=gemini nhưng chưa có GEMINI_API_KEY. Vui lòng cấp GEMINI_API_KEY trong tệp .env."
        );
      } else {
        setApiError(null);
      }
    } catch (err) {
      if (!(err instanceof ApiHttpError)) {
        setOfflineMode(true);
      }
    }
  }, []);

  const stopStreaming = useCallback(() => {
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
  }, []);

  useEffect(() => {
    const syncAuthAndChat = () => {
      const token = getToken() || "";
      const username = getAuthUser()?.username || "";
      const nextIdentity = `${username}::${token}`;
      const prevIdentity = authIdentityRef.current;
      authIdentityRef.current = nextIdentity;

      if (prevIdentity !== null && prevIdentity !== nextIdentity) {
        stopStreaming();
        setSessionId(null);
        setSessions([]);
        setMessages([createWelcomeMessage()]);
        setApiError(null);
      }
      void refreshStatus();
      void refreshSessions();
    };

    syncAuthAndChat();
    window.addEventListener(AUTH_CHANGED_EVENT, syncAuthAndChat);
    window.addEventListener("storage", syncAuthAndChat);
    return () => {
      window.removeEventListener(AUTH_CHANGED_EVENT, syncAuthAndChat);
      window.removeEventListener("storage", syncAuthAndChat);
    };
  }, [refreshStatus, refreshSessions, stopStreaming]);

  const sendQuestion = useCallback(
    async (rawQuestion: string) => {
      const q = rawQuestion.trim();
      if (!q || sending) return;

      lastQuestionRef.current = q;
      const nowIso = new Date().toISOString();
      const userMsgId = Date.now();
      const placeholderId = userMsgId + 1;

      const userMsg: UiChatMessage = {
        id: userMsgId,
        role: "user",
        content: q,
        createdAt: nowIso,
      };
      const assistantPlaceholder: UiChatMessage = {
        id: placeholderId,
        role: "assistant",
        content: "",
        citations: [],
        usedTools: [],
        feedback: null,
        isStreaming: true,
        createdAt: nowIso,
      };

      setMessages((prev) => [...prev, userMsg, assistantPlaceholder]);
      setDraftQuestion("");
      setSending(true);
      setApiError(null);

      const controller = new AbortController();
      abortRef.current = controller;

      try {
        await streamAskRag(
          q,
          sessionId,
          {
            onMeta: ({ session_id, citations }) => {
              setSessionId(session_id);
              setOfflineMode(false);
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === placeholderId ? { ...m, citations } : m
                )
              );
            },
            onTool: ({ label }) => {
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === placeholderId
                    ? {
                        ...m,
                        usedTools: m.usedTools?.includes(label)
                          ? m.usedTools
                          : [...(m.usedTools || []), label],
                      }
                    : m
                )
              );
            },
            onToken: (chunk) => {
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === placeholderId
                    ? { ...m, content: m.content + chunk }
                    : m
                )
              );
            },
            onDone: ({ message_id, citations, used_tools }) => {
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === placeholderId
                    ? {
                        ...m,
                        id: message_id,
                        citations: citations ?? m.citations,
                        usedTools: used_tools ?? m.usedTools,
                        isStreaming: false,
                      }
                    : m
                )
              );
            },
          },
          controller.signal
        );
        setMessages((prev) =>
          prev.map((m) =>
            m.id === placeholderId ? { ...m, isStreaming: false } : m
          )
        );
        void refreshSessions();
        if (!providerStatus) {
          void refreshStatus();
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") {
          setMessages((prev) =>
            prev.map((m) =>
              m.id === placeholderId
                ? {
                    ...m,
                    content: m.content
                      ? `${m.content}\n\n*(Đã dừng sinh phản hồi theo yêu cầu)*`
                      : "*(Đã hủy câu trả lời)*",
                    isStreaming: false,
                  }
                : m
            )
          );
        } else if (err instanceof ApiHttpError) {
          // Lỗi thật từ Backend / Gemini API (ví dụ thiếu/sai GEMINI_API_KEY, hết quota 429)
          setOfflineMode(false);
          setApiError(err.message);
          setMessages((prev) =>
            prev.map((m) =>
              m.id === placeholderId
                ? {
                    ...m,
                    content: `**Không thể hoàn tất yêu cầu tới Gemini API (${err.status}):**\n${err.message}`,
                    isStreaming: false,
                    isError: true,
                  }
                : m
            )
          );
        } else {
          // Mất kết nối tới Backend hoặc tài khoản Demo local -> mô phỏng stream mượt trên dữ liệu Demo
          setOfflineMode(true);
          const demoRes = answerDemoRag(q);
          const tokens = demoRes.answer.split(" ");
          let acc = "";
          setMessages((prev) =>
            prev.map((m) =>
              m.id === placeholderId
                ? {
                    ...m,
                    citations: demoRes.citations,
                    usedTools: demoRes.usedTools || [],
                    disclaimer: demoRes.disclaimer,
                  }
                : m
            )
          );
          for (let i = 0; i < tokens.length; i += 2) {
            if (controller.signal.aborted) break;
            const slice = tokens.slice(i, i + 2).join(" ");
            acc = acc ? `${acc} ${slice}` : slice;
            const snapshot = acc;
            setMessages((prev) =>
              prev.map((m) =>
                m.id === placeholderId ? { ...m, content: snapshot } : m
              )
            );
            await new Promise((r) => setTimeout(r, 18));
          }
          setMessages((prev) =>
            prev.map((m) =>
              m.id === placeholderId ? { ...m, isStreaming: false } : m
            )
          );
        }
      } finally {
        abortRef.current = null;
        setSending(false);
      }
    },
    [sending, sessionId, refreshSessions, refreshStatus, providerStatus]
  );

  const regenerateLastAnswer = useCallback(async () => {
    if (sending) return;
    const lastUser = [...messages]
      .reverse()
      .find((m) => m.role === "user")?.content;
    const q = lastUser || lastQuestionRef.current;
    if (!q) return;

    setMessages((prev) => {
      if (prev.length >= 2 && prev[prev.length - 1].role === "assistant") {
        const trimmed = prev.slice(0, -1);
        if (trimmed.length >= 1 && trimmed[trimmed.length - 1].role === "user") {
          return trimmed.slice(0, -1);
        }
        return trimmed;
      }
      return prev;
    });

    await sendQuestion(q);
  }, [messages, sending, sendQuestion]);

  const startNewSession = useCallback(() => {
    stopStreaming();
    setSessionId(null);
    setMessages([createWelcomeMessage()]);
  }, [stopStreaming]);

  const selectSession = useCallback(
    async (targetSessionId: number) => {
      stopStreaming();
      setLoadingSession(true);
      try {
        const serverMsgs = await listRagMessages(targetSessionId);
        setSessionId(targetSessionId);
        setOfflineMode(false);
        setMessages(
          serverMsgs.map((m) => ({
            id: m.id,
            role: m.role === "user" ? "user" : "assistant",
            content: m.content,
            citations: m.citations || [],
            feedback:
              m.feedback === 1 || m.feedback === -1 ? m.feedback : null,
            createdAt: m.created_at,
          }))
        );
      } catch (err) {
        if (err instanceof ApiHttpError) {
          setApiError(err.message);
        }
      } finally {
        setLoadingSession(false);
      }
    },
    [stopStreaming]
  );

  const removeSession = useCallback(
    async (targetSessionId: number) => {
      try {
        await deleteRagSession(targetSessionId);
      } catch {
        // ignore offline delete error
      }
      setSessions((prev) => prev.filter((s) => s.id !== targetSessionId));
      if (sessionId === targetSessionId) {
        setSessionId(null);
        setMessages([createWelcomeMessage()]);
      }
    },
    [sessionId]
  );

  const openChat = useCallback(
    (prefillQuestion?: string, autoSend = false) => {
      setIsOpen(true);
      void refreshStatus();
      if (prefillQuestion) {
        if (autoSend) {
          void sendQuestion(prefillQuestion);
        } else {
          setDraftQuestion(prefillQuestion);
        }
      }
    },
    [sendQuestion, refreshStatus]
  );

  const closeChat = useCallback(() => setIsOpen(false), []);
  const toggleChat = useCallback(() => {
    setIsOpen((prev) => {
      const next = !prev;
      if (next) void refreshStatus();
      return next;
    });
  }, [refreshStatus]);
  const toggleExpand = useCallback(() => setIsExpanded((prev) => !prev), []);

  const rateMessage = useCallback(
    async (messageId: number, value: 1 | -1, note?: string) => {
      setMessages((prev) =>
        prev.map((m) => (m.id === messageId ? { ...m, feedback: value } : m))
      );

      if (value === -1) {
        const target = messages.find((m) => m.id === messageId);
        if (target) {
          const feedbackNote =
            note || "Sinh viên đánh dấu câu trả lời cần rà soát";
          setLowQualityDemoLogs((prev) => {
            const filtered = prev.filter((item) => item.id !== messageId);
            return [
              {
                id: messageId,
                role: "assistant",
                content: target.content,
                citations: target.citations || [],
                feedback: -1,
                feedback_note: feedbackNote,
                is_resolved: false,
                created_at: new Date().toISOString(),
              },
              ...filtered,
            ];
          });
        }
      }

      try {
        await submitRagFeedback(
          messageId,
          value,
          value === -1 ? note || "Phản hồi từ Trợ lý AI" : undefined
        );
      } catch {
        // Offline demo state already updated locally
      }
    },
    [messages]
  );

  const clearConversation = useCallback(async () => {
    stopStreaming();
    if (sessionId) {
      await removeSession(sessionId);
    } else {
      setMessages([createWelcomeMessage()]);
    }
  }, [sessionId, removeSession, stopStreaming]);

  return (
    <AiChatContext.Provider
      value={{
        isOpen,
        isExpanded,
        sessionId,
        sessions,
        loadingSession,
        messages,
        sending,
        offlineMode,
        providerStatus,
        apiError,
        draftQuestion,
        lowQualityDemoLogs,
        setDraftQuestion,
        openChat,
        closeChat,
        toggleChat,
        toggleExpand,
        sendQuestion,
        stopStreaming,
        regenerateLastAnswer,
        startNewSession,
        selectSession,
        removeSession,
        refreshStatus,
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
