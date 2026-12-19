import React, { useEffect, useRef, useState } from "react";
import { AlertCircle, ArrowUp, Loader2, Sparkles } from "lucide-react";
import type { ChatMessage, WorkspaceMode } from "../types";

interface AskViewProps {
  mode: WorkspaceMode;
  owner: string;
  year: number;
  messages: ChatMessage[];
  isThinking: boolean;
  onSendMessage: (question: string) => Promise<void>;
  onInspectEvidence: (id: string) => void;
}

const PERSONAL_PROMPTS = [
  "Which months drained me most, and why?",
  "Where did my spending or calendar contradict my goals?",
  "What actually gave me energy that I should repeat in 2027?",
  "What am I probably avoiding or rationalizing?",
];

const TEAM_PROMPTS = [
  "Which months strained the team most, and why?",
  "Where did executive praise diverge from anonymous retro reality?",
  "What rituals caused the biggest drop in rework?",
  "What risk could bite us in Q1 2027 if ignored?",
];

/** Renders inline [EV-006] tokens as clickable evidence pills */
function renderWithCitations(
  text: string,
  onInspectEvidence: (id: string) => void
): React.ReactNode {
  const parts = text.split(/(\[EV-\d+\])/g);
  return parts.map((part, idx) => {
    const match = part.match(/^\[(EV-\d+)\]$/);
    if (match) {
      return (
        <button
          key={idx}
          onClick={() => onInspectEvidence(match[1])}
          className="mx-0.5 inline-flex items-center rounded bg-[#E9F2F0] hover:bg-[#1F4E46] hover:text-white px-1.5 py-0.5 font-mono text-[10px] font-medium text-[#1F4E46] transition-colors align-baseline"
        >
          {match[1]}
        </button>
      );
    }
    // Simple bold rendering for **text**
    const subParts = part.split(/(\*\*[^*]+\*\*)/g);
    return (
      <span key={idx}>
        {subParts.map((sp, sIdx) =>
          sp.startsWith("**") && sp.endsWith("**") ? (
            <strong key={sIdx} className="font-semibold text-[#1C1917]">
              {sp.slice(2, -2)}
            </strong>
          ) : (
            sp
          )
        )}
      </span>
    );
  });
}

export const AskView: React.FC<AskViewProps> = ({
  mode,
  owner,
  year,
  messages,
  isThinking,
  onSendMessage,
  onInspectEvidence,
}) => {
  const [input, setInput] = useState("");
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isThinking]);

  const prompts = mode === "team" ? TEAM_PROMPTS : PERSONAL_PROMPTS;

  const handleSubmit = async (e?: React.FormEvent, override?: string) => {
    e?.preventDefault();
    const q = (override ?? input).trim();
    if (!q || isThinking) return;
    setInput("");
    await onSendMessage(q);
  };

  return (
    <div className="flex flex-col h-[calc(100vh-110px)] lg:h-[calc(100vh-76px)] max-w-4xl">
      <div className="mb-4">
        <h1 className="font-serif text-4xl text-[#1C1917]">Ask & Challenge</h1>
        <p className="text-sm text-[#57534E] mt-1">
          Interrogate {owner}’s {year} evidence directly. Every answer cites sources and flags what it doesn’t know.
        </p>
      </div>

      {/* Messages area */}
      <div className="flex-1 overflow-y-auto rounded-2xl border border-[#E6DFD3] bg-white p-5 space-y-5">
        {messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center px-4 py-10">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#E9F2F0] text-[#1F4E46] mb-4">
              <Sparkles className="h-5 w-5" />
            </div>
            <h2 className="font-serif text-3xl text-[#1C1917]">
              What do you actually want to know about {year}?
            </h2>
            <p className="mt-2 text-sm text-[#57534E] max-w-md">
              Ask hard questions, test your own assumptions, or push back on a conclusion you think is incomplete.
            </p>
            <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-2.5 w-full max-w-xl">
              {prompts.map((p) => (
                <button
                  key={p}
                  onClick={() => void handleSubmit(undefined, p)}
                  className="text-left rounded-xl border border-[#E6DFD3] bg-[#FAF8F4] hover:border-[#1F4E46] hover:bg-[#E9F2F0]/40 px-3.5 py-3 text-xs font-medium text-[#1C1917] transition-colors"
                >
                  “{p}”
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
            >
              {msg.role === "user" ? (
                <div className="max-w-[80%] rounded-2xl rounded-br-sm bg-[#1C1917] px-4 py-3 text-sm text-[#FAF8F4]">
                  {msg.content}
                </div>
              ) : (
                <div className="max-w-[92%] rounded-2xl rounded-bl-sm border border-[#E6DFD3] bg-[#FAF8F4] p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-[#1F4E46]">
                      <Sparkles className="h-3 w-3" /> Yearglass ·{" "}
                      {msg.engine === "gemini" ? "Gemini Live" : "Demo Mode"}
                    </span>
                    {msg.confidence && (
                      <span
                        className={`font-mono text-[10px] uppercase px-2 py-0.5 rounded-full border ${
                          msg.confidence === "strong"
                            ? "border-[#C8DDD8] bg-[#E9F2F0] text-[#1F4E46]"
                            : msg.confidence === "moderate"
                              ? "border-[#F3D8AF] bg-[#FEF3E2] text-[#B45309]"
                              : "border-[#F3C5BA] bg-[#FDECE8] text-[#B8422A]"
                        }`}
                      >
                        {msg.confidence} evidence
                      </span>
                    )}
                  </div>

                  <div className="text-sm leading-relaxed text-[#292524] whitespace-pre-wrap">
                    {renderWithCitations(msg.content, onInspectEvidence)}
                  </div>

                  {msg.gapsNote && (
                    <div className="rounded-xl border border-[#F0EAE0] bg-white px-3 py-2 text-[11px] text-[#57534E] flex gap-2">
                      <AlertCircle className="h-3.5 w-3.5 text-[#B45309] shrink-0 mt-0.5" />
                      <span>
                        <strong className="text-[#1C1917]">Limits & gaps:</strong> {msg.gapsNote}
                      </span>
                    </div>
                  )}

                  {msg.evidenceIds && msg.evidenceIds.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5 pt-1">
                      <span className="font-mono text-[10px] text-[#8C857B]">Cited:</span>
                      {msg.evidenceIds.map((evId) => (
                        <button
                          key={evId}
                          onClick={() => onInspectEvidence(evId)}
                          className="font-mono text-[10px] rounded bg-white border border-[#E6DFD3] hover:bg-[#1F4E46] hover:text-white px-1.5 py-0.5 text-[#57534E] transition-colors"
                        >
                          {evId}
                        </button>
                      ))}
                    </div>
                  )}

                  {msg.followUpSuggestions && msg.followUpSuggestions.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1 border-t border-[#E6DFD3]/70">
                      {msg.followUpSuggestions.map((f) => (
                        <button
                          key={f}
                          onClick={() => void handleSubmit(undefined, f)}
                          className="rounded-full bg-white border border-[#D2C8B8] hover:border-[#1F4E46] px-2.5 py-1 text-[11px] text-[#57534E] hover:text-[#1F4E46] transition-colors"
                        >
                          {f}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          ))
        )}

        {isThinking && (
          <div className="flex justify-start">
            <div className="inline-flex items-center gap-2 rounded-2xl border border-[#E6DFD3] bg-[#FAF8F4] px-4 py-3 text-xs text-[#57534E]">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-[#1F4E46]" />
              Weighing evidence & checking for blind spots…
            </div>
          </div>
        )}
        <div ref={endRef} />
      </div>

      {/* Composer */}
      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="mt-3 flex items-center gap-2 rounded-2xl border border-[#D2C8B8] bg-white p-2 shadow-xs focus-within:border-[#1F4E46]"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask anything about your year or challenge a conclusion…"
          className="flex-1 bg-transparent px-3 py-2 text-sm focus:outline-none"
        />
        <button
          type="submit"
          disabled={!input.trim() || isThinking}
          className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#1F4E46] text-white hover:bg-[#173B35] disabled:opacity-40 transition-colors"
          aria-label="Send question"
        >
          <ArrowUp className="h-4 w-4" />
        </button>
      </form>
    </div>
  );
};
