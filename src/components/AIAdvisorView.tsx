import React, { useEffect, useRef, useState } from "react";
import {
  Send,
  Plus,
  MessageSquare,
  Trash2,
  Pencil,
  Check,
  X,
  RefreshCw,
  AlertCircle,
  Loader2,
  Scale,
  PiggyBank,
  ShieldCheck,
  Bot,
  ArrowUpRight,
} from "lucide-react";
import { useTax } from "../context/TaxContext";
import { AdvisorMessage } from "../types/tax";
import { IS_EXTERNAL_FLASK_API, sendAdvisorMessageApi } from "../services/api";
import { formatINR } from "../utils/format";
import { TypingDots } from "./MotionPrimitives";

const SUGGESTED_QUESTIONS = [
  "Why does the recommended regime work best for my income?",
  "How can I make better use of my remaining Section 80C headroom?",
  "Explain Section 80D and 80CCD(1B) in simple terms.",
  "How does the ₹12 lakh rebate u/s 87A apply in FY 2025-26?",
];

function renderMarkdownLite(content: string): React.ReactNode {
  const lines = content.split("\n");
  const inline = (line: string, keyPrefix: string) =>
    line.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
      part.startsWith("**") && part.endsWith("**") && part.length > 4 ? (
        <strong key={`${keyPrefix}-${i}`} className="font-semibold text-[#0A1628]">
          {part.slice(2, -2)}
        </strong>
      ) : (
        <React.Fragment key={`${keyPrefix}-${i}`}>{part}</React.Fragment>
      )
    );

  return (
    <div className="space-y-1.5 text-[13.5px] leading-relaxed">
      {lines.map((raw, idx) => {
        const line = raw.trim();
        if (!line) return <div key={idx} className="h-1" />;
        if (line.startsWith("- ") || line.startsWith("* ")) {
          return (
            <div key={idx} className="flex items-start gap-2 pl-1">
              <span className="mt-2 h-1.5 w-1.5 rounded-full bg-[#2563EB] shrink-0" />
              <span>{inline(line.slice(2), String(idx))}</span>
            </div>
          );
        }
        return <p key={idx}>{inline(line, String(idx))}</p>;
      })}
    </div>
  );
}

export const AIAdvisorView: React.FC = () => {
  const {
    taxResult,
    threads,
    activeThreadId,
    setActiveThreadId,
    refreshThreads,
    createThread,
    renameThread,
    deleteThread,
    updateThreadMessages,
    syncServerThreadId,
    setActivePage,
    dataError,
  } = useTax();

  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isManagingThread, setIsManagingThread] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editingThreadId, setEditingThreadId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState("");
  const endRef = useRef<HTMLDivElement | null>(null);

  const activeThread = threads.find((t) => t.id === activeThreadId) ?? threads[0] ?? null;
  const messages = activeThread?.messages ?? [];

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, isLoading]);

  const handleRefreshThreads = async () => {
    if (!IS_EXTERNAL_FLASK_API || isRefreshing) return;
    setError(null);
    setIsRefreshing(true);
    try {
      await refreshThreads();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load saved conversations.");
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleCreateThread = async () => {
    if (isManagingThread) return;
    setError(null);
    setIsManagingThread(true);
    try {
      await createThread();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create conversation.");
    } finally {
      setIsManagingThread(false);
    }
  };

  const startRename = (id: string, currentTitle: string) => {
    setEditingThreadId(id);
    setRenameDraft(currentTitle);
    setError(null);
  };

  const commitRename = async (id: string) => {
    const cleaned = renameDraft.trim();
    if (!cleaned) {
      setEditingThreadId(null);
      return;
    }
    setError(null);
    setIsManagingThread(true);
    try {
      await renameThread(id, cleaned);
      setEditingThreadId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to rename conversation.");
    } finally {
      setIsManagingThread(false);
    }
  };

  const handleDeleteThread = async (id: string) => {
    if (isManagingThread) return;
    setError(null);
    setIsManagingThread(true);
    try {
      await deleteThread(id);
      if (editingThreadId === id) {
        setEditingThreadId(null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete conversation.");
    } finally {
      setIsManagingThread(false);
    }
  };

  const handleSend = async (overrideText?: string) => {
    const trimmed = (overrideText ?? input).trim();
    if (!trimmed || isLoading) return;
    if (!IS_EXTERNAL_FLASK_API && !activeThread) return;

    setError(null);
    const currentThread = activeThread;
    const priorMessages = currentThread?.messages ?? [];

    const userMsg: AdvisorMessage = {
      id: `u-${Date.now()}`,
      role: "user",
      content: trimmed,
      timestamp: new Date().toISOString(),
    };

    const nextMessages = [...priorMessages, userMsg];
    const derivedTitle =
      priorMessages.length === 0
        ? trimmed.length > 42
          ? `${trimmed.slice(0, 42)}…`
          : trimmed
        : undefined;

    if (currentThread) {
      updateThreadMessages(currentThread.id, nextMessages, derivedTitle);
    }
    setInput("");
    setIsLoading(true);

    try {
      const response = await sendAdvisorMessageApi({
        message: trimmed,
        history: priorMessages.map((m) => ({ role: m.role, content: m.content })),
        taxContext: taxResult,
        threadId: IS_EXTERNAL_FLASK_API ? currentThread?.id : undefined,
      });

      const assistantMsg: AdvisorMessage = {
        id: `a-${Date.now()}`,
        role: "assistant",
        content: response.reply,
        timestamp: new Date().toISOString(),
      };

      if (currentThread) {
        if (response.threadId && response.threadId !== currentThread.id) {
          syncServerThreadId(currentThread.id, response.threadId);
          updateThreadMessages(response.threadId, [...nextMessages, assistantMsg], derivedTitle);
        } else {
          updateThreadMessages(currentThread.id, [...nextMessages, assistantMsg]);
        }
      } else if (IS_EXTERNAL_FLASK_API) {
        await refreshThreads();
        if (response.threadId) {
          setActiveThreadId(response.threadId);
        }
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to reach the AI Tax Advisor service."
      );
      if (currentThread) {
        // Keep the user's message visible only if not failing silently; restore prior list in Flask mode so UI mirrors SQLite
        if (IS_EXTERNAL_FLASK_API) {
          updateThreadMessages(currentThread.id, priorMessages);
          setInput(trimmed);
        }
      }
    } finally {
      setIsLoading(false);
    }
  };

  const recommendations = taxResult
    ? [
        {
          icon: Scale,
          title:
            taxResult.recommendation.recommendedRegime === "equal"
              ? "Both regimes match"
              : `${taxResult.recommendation.recommendedRegime === "old" ? "Old" : "New"} Regime optimal`,
          body: taxResult.recommendation.headline,
          prompt: `Explain in detail why the ${
            taxResult.recommendation.recommendedRegime === "old" ? "Old" : "New"
          } Tax Regime is better for my current income and deductions.`,
        },
        {
          icon: PiggyBank,
          title: "Section 80C headroom",
          body:
            taxResult.recommendation.optimizationHeadroom.unused80C > 0
              ? `${formatINR(taxResult.recommendation.optimizationHeadroom.unused80C)} eligible capacity left under Old Regime.`
              : "Full ₹1,50,000 Section 80C ceiling utilised.",
          prompt:
            "What practical investments can help utilise my remaining Section 80C deduction limit before the financial year ends?",
        },
        {
          icon: ShieldCheck,
          title: "NPS Tier-1 (80CCD(1B))",
          body:
            taxResult.recommendation.optimizationHeadroom.unused80CCD1B > 0
              ? `${formatINR(taxResult.recommendation.optimizationHeadroom.unused80CCD1B)} additional room over 80C.`
              : "Full ₹50,000 extra NPS deduction claimed.",
          prompt:
            "How does Section 80CCD(1B) NPS deduction work and when does it make sense to invest?",
        },
      ]
    : [];

  return (
    <div className="grid gap-5 lg:grid-cols-12 h-[calc(100vh-9.75rem)] min-h-[580px]">
      {/* Left: Chat History Panel */}
      <aside className="hidden lg:flex lg:col-span-3 flex-col overflow-hidden fintech-card">
        <div className="border-b border-[#EEF3F9] p-4 space-y-2">
          <button
            type="button"
            disabled={isManagingThread}
            onClick={() => void handleCreateThread()}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#0A1628] px-3.5 py-2.5 text-xs font-semibold text-white hover:bg-[#162C4E] disabled:opacity-60 transition-colors cursor-pointer"
          >
            {isManagingThread ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Plus className="h-4 w-4" />
            )}
            <span>New Conversation</span>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-3 space-y-1">
          <div className="flex items-center justify-between px-2 pb-1">
            <p className="text-[10px] font-semibold tracking-wide text-[#64748B]">Chat History</p>
            {IS_EXTERNAL_FLASK_API && (
              <button
                type="button"
                disabled={isRefreshing}
                onClick={() => void handleRefreshThreads()}
                aria-label="Refresh chat history"
                className="text-[#8096B2] hover:text-[#2563EB] disabled:opacity-50 cursor-pointer"
              >
                <RefreshCw className={`h-3 w-3 ${isRefreshing ? "animate-spin" : ""}`} />
              </button>
            )}
          </div>

          {threads.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#DCE7F4] bg-[#F8FBFF] px-3 py-6 text-center">
              <p className="text-xs font-semibold text-[#0A1628]">No conversations yet</p>
              <p className="mt-1 text-[11px] text-[#64748B]">
                Start typing a question or click New Conversation to begin.
              </p>
            </div>
          ) : (
            threads.map((thread) => {
              const active = activeThread?.id === thread.id;
              const isRenaming = editingThreadId === thread.id;
              return (
                <div
                  key={thread.id}
                  className={`group flex items-center justify-between gap-1.5 rounded-xl px-3 py-2.5 text-xs transition-colors ${
                    active
                      ? "bg-[#EFF6FF] text-[#1D4ED8] font-semibold"
                      : "text-[#475E7A] hover:bg-[#F5F8FC]"
                  }`}
                >
                  {isRenaming ? (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        void commitRename(thread.id);
                      }}
                      className="flex min-w-0 flex-1 items-center gap-1"
                    >
                      <input
                        type="text"
                        value={renameDraft}
                        onChange={(e) => setRenameDraft(e.target.value)}
                        autoFocus
                        maxLength={80}
                        className="min-w-0 flex-1 rounded-md border border-[#93B8E8] bg-white px-2 py-1 text-xs font-normal text-[#0A1628] focus:outline-none"
                      />
                      <button
                        type="submit"
                        disabled={isManagingThread}
                        aria-label="Save title"
                        className="text-emerald-600 hover:text-emerald-700 cursor-pointer"
                      >
                        <Check className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingThreadId(null)}
                        aria-label="Cancel rename"
                        className="text-[#8096B2] hover:text-[#475E7A] cursor-pointer"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </form>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => setActiveThreadId(thread.id)}
                        className="flex min-w-0 flex-1 items-center gap-2 text-left cursor-pointer"
                      >
                        <MessageSquare className="h-3.5 w-3.5 shrink-0 opacity-75" />
                        <span className="truncate">{thread.title}</span>
                      </button>
                      <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
                        <button
                          type="button"
                          onClick={() => startRename(thread.id, thread.title)}
                          aria-label="Rename conversation"
                          className="text-[#8096B2] hover:text-[#2563EB] cursor-pointer"
                        >
                          <Pencil className="h-3 w-3" />
                        </button>
                        {(IS_EXTERNAL_FLASK_API || threads.length > 1) && (
                          <button
                            type="button"
                            disabled={isManagingThread}
                            onClick={() => void handleDeleteThread(thread.id)}
                            aria-label="Delete conversation"
                            className="text-[#8096B2] hover:text-red-600 disabled:opacity-50 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </>
                  )}
                </div>
              );
            })
          )}
        </div>
      </aside>

      {/* Center: Main AI Financial Assistant */}
      <section className="flex flex-col overflow-hidden fintech-card lg:col-span-6">
        <div className="animate-gradient-slow flex items-center justify-between gap-3 border-b border-[#EEF3F9] bg-gradient-to-r from-[#0A1628] via-[#122B50] to-[#16315B] px-5 py-4 text-white">
          <div className="flex items-center gap-3 min-w-0">
            <span className="animate-ai-halo flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#2563EB] shadow-sm">
              <Bot className="h-5 w-5 text-white" />
            </span>
            <div className="min-w-0">
              <h1 className="truncate font-display text-sm font-bold text-white">
                AI Tax Advisor
              </h1>
              <p className="truncate text-[11px] text-[#BDD0E8]">
                Explains FY 2025-26 rules using your verified backend figures
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={isManagingThread}
            onClick={() => void handleCreateThread()}
            className="lg:hidden rounded-lg bg-white/10 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-white/20 disabled:opacity-60 cursor-pointer"
          >
            New Chat
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-5 space-y-4 bg-[#FAFBFD]">
          {dataError && (
            <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <p>{dataError}</p>
            </div>
          )}

          {messages.length === 0 ? (
            <div className="mx-auto flex h-full max-w-md flex-col items-center justify-center text-center">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#EFF6FF] text-[#2563EB]">
                <Bot className="h-6 w-6" />
              </span>
              <h2 className="mt-4 font-display text-lg font-bold text-[#0A1628]">
                How can I help optimise your taxes?
              </h2>
              <p className="mt-1.5 text-xs leading-relaxed text-[#5B6E87]">
                I review your pre-calculated Old vs New Regime results and explain eligible
                deductions in simple language without performing or overriding tax math.
              </p>

              <div className="mt-6 grid w-full gap-2">
                {SUGGESTED_QUESTIONS.map((q) => (
                  <button
                    key={q}
                    type="button"
                    disabled={isLoading}
                    onClick={() => void handleSend(q)}
                    className="btn-motion rounded-xl border border-[#DCE7F4] bg-white px-4 py-2.5 text-left text-xs font-medium text-[#0A1628] hover:border-[#93B8E8] hover:bg-[#EFF6FF] hover:shadow-sm disabled:opacity-50 cursor-pointer"
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg) => (
              <div
                key={msg.id}
                className={`animate-message-in flex items-start gap-2.5 ${
                  msg.role === "user" ? "justify-end" : "justify-start"
                }`}
              >
                {msg.role === "assistant" && (
                  <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#EFF6FF] text-[#2563EB]">
                    <Bot className="h-4 w-4" />
                  </span>
                )}
                <div
                  className={`max-w-[85%] rounded-2xl px-4 py-3 shadow-sm transition-shadow hover:shadow-md ${
                    msg.role === "user"
                      ? "bg-[#2563EB] text-white rounded-br-md"
                      : "bg-white border border-[#E2EBF5] text-[#233955] rounded-bl-md"
                  }`}
                >
                  {msg.role === "user" ? (
                    <p className="text-[13.5px] leading-relaxed whitespace-pre-wrap">
                      {msg.content}
                    </p>
                  ) : (
                    renderMarkdownLite(msg.content)
                  )}
                </div>
              </div>
            ))
          )}

          {isLoading && (
            <div className="animate-message-in flex items-start gap-2.5">
              <span className="animate-ai-halo flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#EFF6FF] text-[#2563EB]">
                <Bot className="h-4 w-4" />
              </span>
              <div className="inline-flex items-center rounded-2xl rounded-bl-md border border-[#E2EBF5] bg-white px-4 py-3 shadow-sm">
                <TypingDots label="Analysing your tax profile…" />
              </div>
            </div>
          )}

          {error && (
            <div className="animate-field-error flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <p>{error}</p>
            </div>
          )}
          <div ref={endRef} />
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void handleSend();
          }}
          className="border-t border-[#EEF3F9] bg-white p-3.5"
        >
          <div className="flex items-center gap-2 rounded-2xl border border-[#CBDCEE] bg-[#F8FBFF] p-1.5 pl-4 focus-within:border-[#2563EB] focus-within:bg-white focus-within:shadow-[0_0_0_3px_rgba(37,99,235,0.1)] transition-all">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              disabled={isLoading}
              placeholder="Ask about deductions, HRA, NPS, or FY 2025-26 rules…"
              className="flex-1 bg-transparent text-sm text-[#0A1628] placeholder:text-[#8096B2] focus:outline-none disabled:opacity-60"
            />
            <button
              type="submit"
              disabled={isLoading || !input.trim()}
              aria-label="Send message"
              className="btn-motion inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#2563EB] text-white hover:bg-[#1D4ED8] hover:shadow-md hover:shadow-blue-600/25 disabled:opacity-45 cursor-pointer shrink-0"
            >
              <Send className="h-4 w-4" />
            </button>
          </div>
        </form>
      </section>

      {/* Right: Contextual Recommendation Cards */}
      <aside className="hidden lg:flex lg:col-span-3 flex-col gap-3 overflow-y-auto">
        <div className="fintech-card p-4">
          <p className="text-xs font-bold text-[#0A1628]">Verified Calculation Context</p>
          {taxResult ? (
            <dl className="mt-3 space-y-2 text-xs">
              <div className="flex justify-between">
                <dt className="text-[#5B6E87]">Gross Income</dt>
                <dd className="font-mono font-semibold text-[#0A1628] tabular-nums">
                  {formatINR(taxResult.newRegime.grossTotalIncome)}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[#5B6E87]">Old Regime Tax</dt>
                <dd className="font-mono font-medium text-[#0A1628] tabular-nums">
                  {formatINR(taxResult.oldRegime.totalTaxPayable)}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[#5B6E87]">New Regime Tax</dt>
                <dd className="font-mono font-medium text-[#0A1628] tabular-nums">
                  {formatINR(taxResult.newRegime.totalTaxPayable)}
                </dd>
              </div>
            </dl>
          ) : (
            <div className="mt-2 space-y-2">
              <p className="text-xs text-[#5B6E87]">
                No verified calculation available yet. You can still ask general tax-rule questions.
              </p>
              <button
                type="button"
                onClick={() => setActivePage("calculator")}
                className="text-xs font-semibold text-[#2563EB] hover:underline cursor-pointer"
              >
                Open Tax Calculator
              </button>
            </div>
          )}
        </div>

        {recommendations.length > 0 && (
          <>
            <p className="px-1 text-[11px] font-semibold text-[#5B6E87]">Recommendation Cards</p>
            {recommendations.map((rec) => {
              const Icon = rec.icon;
              return (
                <button
                  key={rec.title}
                  type="button"
                  disabled={isLoading}
                  onClick={() => void handleSend(rec.prompt)}
                  className="fintech-card fintech-card-hover p-4 text-left disabled:opacity-50 cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#EFF6FF] text-[#2563EB]">
                      <Icon className="h-4 w-4" />
                    </span>
                    <ArrowUpRight className="h-3.5 w-3.5 text-[#8096B2]" />
                  </div>
                  <p className="mt-3 text-xs font-bold text-[#0A1628]">{rec.title}</p>
                  <p className="mt-1 text-[11px] leading-relaxed text-[#5B6E87]">{rec.body}</p>
                </button>
              );
            })}
          </>
        )}
      </aside>
    </div>
  );
};
