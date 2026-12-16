import { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { Bot, Loader2, Send, Sparkles, Trash2, X } from "lucide-react";

import { http } from "@/lib/api/client";
import { ENDPOINTS } from "@/lib/api/endpoints";
import { getErrorMessage } from "@/lib/api/errors";
import { cn } from "@/lib/utils/cn";

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
}

interface AiChatResponse {
  reply: string;
  model: string;
  configured: boolean;
}

const QUICK_PROMPTS = [
  "How do I check a phishing link?",
  "How do I run a vulnerability audit?",
  "Explain security grades & severities",
];

const INITIAL_MESSAGE: ChatMessage = {
  id: "welcome",
  role: "assistant",
  content:
    "Hi! I'm your WebGuard AI Assistant powered by Gemini. Ask me anything about scanning URLs, running security audits, or understanding your results.",
};

export function GeminiChatWidget() {
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([INITIAL_MESSAGE]);
  const [isGeminiLive, setIsGeminiLive] = useState<boolean | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, open, loading]);

  const sendMessage = async (textToSend?: string) => {
    const trimmed = (textToSend ?? input).trim();
    if (!trimmed || loading) return;

    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      role: "user",
      content: trimmed,
    };

    const nextMessages = [...messages, userMsg];
    setMessages(nextMessages);
    if (!textToSend) setInput("");
    setLoading(true);

    try {
      const historyPayload = nextMessages
        .filter((m) => m.id !== "welcome")
        .slice(-10)
        .map((m) => ({ role: m.role, content: m.content }));

      const res = await http.post<AiChatResponse>(ENDPOINTS.ai.chat, {
        message: trimmed,
        history: historyPayload.slice(0, -1),
        page_context: pathname,
      });

      setIsGeminiLive(res.configured);
      setMessages((prev) => [
        ...prev,
        {
          id: `assistant-${Date.now()}`,
          role: "assistant",
          content: res.reply,
        },
      ]);
    } catch (error) {
      setMessages((prev) => [
        ...prev,
        {
          id: `error-${Date.now()}`,
          role: "assistant",
          content: `Sorry, I ran into an issue: ${getErrorMessage(error)}`,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void sendMessage();
  };

  const handleClear = () => {
    setMessages([INITIAL_MESSAGE]);
  };

  return (
    <div className="no-print fixed bottom-5 right-5 z-50 flex flex-col items-end gap-3">
      {open && (
        <div
          role="dialog"
          aria-label="WebGuard AI Assistant"
          className="liquid-glass glow-border animate-fade-up flex h-[500px] w-[calc(100vw-2.5rem)] flex-col overflow-hidden rounded-2xl shadow-2xl sm:w-[390px]"
        >
          <div className="flex items-center justify-between border-b border-border/60 px-4 py-3">
            <div className="flex items-center gap-2.5">
              <div className="btn-gradient-hero flex h-8 w-8 items-center justify-center rounded-xl text-white">
                <Bot className="h-4 w-4" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <p className="text-sm font-semibold text-foreground">
                    WebGuard AI
                  </p>
                  <span className="pill px-2 py-0.5 text-[10px]">
                    <Sparkles className="h-2.5 w-2.5" />
                    {isGeminiLive === false ? "Guide" : "Gemini"}
                  </span>
                </div>
                <p className="text-[11px] text-muted-foreground">
                  Security Copilot
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={handleClear}
                className="rounded-full p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                aria-label="Clear chat"
                title="Clear conversation"
              >
                <Trash2 className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-full p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                aria-label="Close assistant"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div
            ref={scrollRef}
            className="flex-1 space-y-3 overflow-y-auto px-4 py-3 text-xs leading-relaxed"
          >
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={cn(
                  "flex",
                  msg.role === "user" ? "justify-end" : "justify-start",
                )}
              >
                <div
                  className={cn(
                    "max-w-[85%] whitespace-pre-wrap rounded-2xl px-3.5 py-2.5",
                    msg.role === "user"
                      ? "bg-primary text-primary-foreground rounded-br-sm"
                      : "border border-border/60 bg-muted/60 text-foreground rounded-bl-sm",
                  )}
                >
                  {msg.content.replace(/\*\*/g, "")}
                </div>
              </div>
            ))}

            {loading && (
              <div className="flex justify-start">
                <div className="flex items-center gap-2 rounded-2xl rounded-bl-sm border border-border/60 bg-muted/60 px-3.5 py-2.5 text-muted-foreground">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />
                  <span>Thinking...</span>
                </div>
              </div>
            )}

            {messages.length === 1 && !loading && (
              <div className="space-y-1.5 pt-2">
                <p className="text-[11px] font-medium text-muted-foreground">
                  Quick questions:
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {QUICK_PROMPTS.map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => void sendMessage(q)}
                      className="rounded-full border border-primary/25 bg-primary/10 px-3 py-1 text-[11px] font-medium text-primary transition-colors hover:bg-primary/20"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <form
            onSubmit={handleSubmit}
            className="flex items-center gap-2 border-t border-border/60 bg-background/50 p-3"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about scans, phishing, or fixes..."
              disabled={loading}
              className="h-10 flex-1 rounded-full border border-border bg-background/80 px-4 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              className="btn-gradient-hero btn-shine flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-white disabled:opacity-50"
              aria-label="Send message"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </div>
      )}

      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="btn-gradient-hero btn-shine flex h-12 items-center gap-2 rounded-full px-5 text-sm font-semibold text-white shadow-xl"
        aria-label={open ? "Close WebGuard AI Assistant" : "Open WebGuard AI Assistant"}
      >
        {open ? (
          <>
            <X className="h-4 w-4" />
            <span>Close AI</span>
          </>
        ) : (
          <>
            <Sparkles className="h-4 w-4" />
            <span>Ask AI</span>
          </>
        )}
      </button>
    </div>
  );
}
