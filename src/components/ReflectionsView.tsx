import React, { useState } from "react";
import {
  AlertTriangle,
  Check,
  ChevronDown,
  ChevronUp,
  EyeOff,
  History,
  Loader2,
  MessageSquareWarning,
  RotateCcw,
  Sparkles,
  Trash2,
} from "lucide-react";
import type { Insight, InsightCategory, YearAnalysis } from "../types";

interface ReflectionsViewProps {
  analysis: YearAnalysis;
  onInspectEvidence: (id: string) => void;
  onChallengeInsight: (insight: Insight, challengeText: string) => Promise<void>;
  onUpdateInsightStatus: (id: string, status: Insight["status"]) => void;
  onToggleInsightPrivacy: (id: string) => void;
  onReanalyze: () => void;
  isAnalyzing: boolean;
}

const CATEGORY_TABS: Array<{ id: InsightCategory | "all"; label: string }> = [
  { id: "all", label: "All Reflections" },
  { id: "pattern", label: "Patterns" },
  { id: "turning_point", label: "Turning Points" },
  { id: "blind_spot", label: "Blind Spots" },
  { id: "thin_evidence", label: "Thin Evidence" },
];

const CATEGORY_BADGE: Record<InsightCategory, { label: string; cls: string }> = {
  pattern: { label: "Pattern", cls: "bg-[#E9F2F0] text-[#1F4E46]" },
  turning_point: { label: "Turning Point", cls: "bg-[#FEF3E2] text-[#B45309]" },
  blind_spot: { label: "Blind Spot", cls: "bg-[#EEF2F6] text-[#334155]" },
  thin_evidence: { label: "Thin Evidence", cls: "bg-[#FDECE8] text-[#B8422A]" },
};

export const ReflectionsView: React.FC<ReflectionsViewProps> = ({
  analysis,
  onInspectEvidence,
  onChallengeInsight,
  onUpdateInsightStatus,
  onToggleInsightPrivacy,
  onReanalyze,
  isAnalyzing,
}) => {
  const [tab, setTab] = useState<InsightCategory | "all">("all");
  const [challengingId, setChallengingId] = useState<string | null>(null);
  const [challengeText, setChallengeText] = useState("");
  const [submittingId, setSubmittingId] = useState<string | null>(null);
  const [expandedHistory, setExpandedHistory] = useState<Record<string, boolean>>({});
  const [showDismissed, setShowDismissed] = useState(false);

  const items = analysis.insights.filter((i) => {
    if (!showDismissed && i.status === "dismissed") return false;
    if (tab !== "all" && i.category !== tab) return false;
    return true;
  });

  const handleSubmitChallenge = async (ins: Insight) => {
    if (!challengeText.trim()) return;
    setSubmittingId(ins.id);
    try {
      await onChallengeInsight(ins, challengeText.trim());
      setChallengeText("");
      setChallengingId(null);
      setExpandedHistory((prev) => ({ ...prev, [ins.id]: true }));
    } finally {
      setSubmittingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-serif text-4xl text-[#1C1917]">Reflections & Blind Spots</h1>
          <p className="text-sm text-[#57534E] mt-1">
            Every insight shows its evidence and where it could be wrong. Push back on any claim to reshape your plan and story.
          </p>
        </div>
        <button
          onClick={onReanalyze}
          disabled={isAnalyzing}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#1F4E46] px-4 py-2 text-xs font-medium text-white hover:bg-[#173B35] disabled:opacity-60"
        >
          <Sparkles className="h-3.5 w-3.5" />
          {isAnalyzing ? "Synthesizing…" : "Re-run Synthesis"}
        </button>
      </div>

      {/* Category tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {CATEGORY_TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors ${
                tab === t.id
                  ? "bg-[#1C1917] text-white"
                  : "bg-white border border-[#E6DFD3] text-[#57534E] hover:border-[#1C1917]/40"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
        <label className="inline-flex items-center gap-1.5 text-xs text-[#8C857B] cursor-pointer">
          <input
            type="checkbox"
            checked={showDismissed}
            onChange={(e) => setShowDismissed(e.target.checked)}
            className="rounded accent-[#1F4E46]"
          />
          Show dismissed
        </label>
      </div>

      {/* Insight cards */}
      <div className="space-y-4">
        {items.map((ins) => {
          const badge = CATEGORY_BADGE[ins.category];
          const isChallenging = challengingId === ins.id;
          const isSubmitting = submittingId === ins.id;
          const historyOpen = Boolean(expandedHistory[ins.id]);

          return (
            <article
              key={ins.id}
              className={`rounded-2xl border bg-white p-6 transition-all ${
                ins.status === "dismissed"
                  ? "opacity-60 border-[#E6DFD3]"
                  : ins.status === "reshaped"
                    ? "border-[#1F4E46]/45 shadow-xs"
                    : "border-[#E6DFD3]"
              }`}
            >
              {/* Header badges */}
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-mono text-[10px] text-[#8C857B]">{ins.id}</span>
                  <span className={`text-[11px] font-medium px-2.5 py-0.5 rounded-full ${badge.cls}`}>
                    {badge.label}
                  </span>
                  <span
                    className={`font-mono text-[10px] uppercase px-2 py-0.5 rounded-full border ${
                      ins.confidence === "strong"
                        ? "border-[#C8DDD8] text-[#1F4E46]"
                        : ins.confidence === "moderate"
                          ? "border-[#F3D8AF] text-[#B45309]"
                          : "border-[#F3C5BA] text-[#B8422A]"
                    }`}
                  >
                    Confidence: {ins.confidence}
                  </span>
                  {ins.status === "reshaped" && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#EEF2F6] px-2 py-0.5 text-[10px] font-medium text-[#334155]">
                      <History className="h-2.5 w-2.5" /> Reshaped by you
                    </span>
                  )}
                  {ins.status === "accepted" && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#E9F2F0] px-2 py-0.5 text-[10px] font-medium text-[#1F4E46]">
                      <Check className="h-2.5 w-2.5" /> Accepted
                    </span>
                  )}
                  {ins.isPrivate && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#FDF2F4] border border-[#F3D1DA] px-2 py-0.5 text-[10px] font-medium text-[#9F1239]">
                      <EyeOff className="h-2.5 w-2.5" /> Private (omitted from story)
                    </span>
                  )}
                </div>
              </div>

              <h2 className="font-serif text-3xl leading-snug text-[#1C1917]">
                {ins.title}
              </h2>
              <p className="mt-2.5 text-sm leading-relaxed text-[#292524]">
                {ins.summary}
              </p>

              {/* Honest Caveat */}
              <div className="mt-4 rounded-xl border border-[#F0EAE0] bg-[#FAF8F4] px-4 py-3 flex gap-2.5">
                <AlertTriangle className="h-4 w-4 text-[#B45309] shrink-0 mt-0.5" />
                <div className="text-xs leading-relaxed text-[#57534E]">
                  <strong className="text-[#1C1917]">Honest caveat:</strong> {ins.honestCaveat}
                </div>
              </div>

              {/* Citations */}
              <div className="mt-4 flex flex-wrap items-center gap-1.5">
                <span className="font-mono text-[10px] uppercase tracking-wider text-[#8C857B] mr-1">
                  Evidence:
                </span>
                {ins.evidenceIds.length === 0 ? (
                  <span className="text-xs text-[#B8422A] italic">No direct artifact linked (thin)</span>
                ) : (
                  ins.evidenceIds.map((evId) => (
                    <button
                      key={evId}
                      onClick={() => onInspectEvidence(evId)}
                      className="font-mono text-[11px] rounded-md bg-[#F3EFE8] hover:bg-[#1F4E46] hover:text-white px-2 py-0.5 text-[#57534E] transition-colors"
                    >
                      {evId}
                    </button>
                  ))
                )}
              </div>

              {/* Action bar */}
              <div className="mt-5 pt-4 border-t border-[#F0EAE0] flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() => {
                      setChallengingId(isChallenging ? null : ins.id);
                      setChallengeText("");
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#FAF8F4] border border-[#D2C8B8] hover:border-[#1F4E46] px-3 py-1.5 text-xs font-medium text-[#1C1917] transition-colors"
                  >
                    <MessageSquareWarning className="h-3.5 w-3.5 text-[#B45309]" />
                    Challenge / Reshape
                  </button>
                  {ins.status !== "accepted" && ins.status !== "dismissed" && (
                    <button
                      onClick={() => onUpdateInsightStatus(ins.id, "accepted")}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#E9F2F0] hover:bg-[#D5E7E3] px-3 py-1.5 text-xs font-medium text-[#1F4E46] transition-colors"
                    >
                      <Check className="h-3.5 w-3.5" /> Looks True
                    </button>
                  )}
                  <button
                    onClick={() => onToggleInsightPrivacy(ins.id)}
                    className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors ${
                      ins.isPrivate
                        ? "border-[#F3D1DA] bg-[#FDF2F4] text-[#9F1239]"
                        : "border-[#E6DFD3] bg-white text-[#57534E] hover:text-[#9F1239]"
                    }`}
                  >
                    <EyeOff className="h-3.5 w-3.5" />
                    {ins.isPrivate ? "Private" : "Mark Private"}
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  {ins.revisions.length > 0 && (
                    <button
                      onClick={() =>
                        setExpandedHistory((p) => ({ ...p, [ins.id]: !p[ins.id] }))
                      }
                      className="inline-flex items-center gap-1 text-xs text-[#57534E] hover:text-[#1C1917]"
                    >
                      <History className="h-3.5 w-3.5" />
                      {ins.revisions.length} revision{ins.revisions.length === 1 ? "" : "s"}
                      {historyOpen ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
                    </button>
                  )}
                  {ins.status === "dismissed" ? (
                    <button
                      onClick={() => onUpdateInsightStatus(ins.id, "active")}
                      className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs text-[#1F4E46] hover:bg-[#E9F2F0]"
                    >
                      <RotateCcw className="h-3 w-3" /> Restore
                    </button>
                  ) : (
                    <button
                      onClick={() => onUpdateInsightStatus(ins.id, "dismissed")}
                      className="rounded-lg p-1.5 text-[#8C857B] hover:text-[#B8422A] hover:bg-[#FDECE8]"
                      title="Dismiss insight"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {/* Challenge Drawer */}
              {isChallenging && (
                <div className="mt-4 rounded-xl border border-[#1F4E46]/30 bg-[#FAF8F4] p-4 space-y-3">
                  <div className="text-xs font-semibold text-[#1C1917]">
                    Add missing context, push back, or reshape this conclusion
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      "External life context affected this period more than work.",
                      "This metric hides the actual win/reason behind my choice.",
                      "You're overweighting one noisy month.",
                    ].map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setChallengeText(preset)}
                        className="rounded-full bg-white border border-[#E6DFD3] px-2.5 py-1 text-[11px] text-[#57534E] hover:border-[#1F4E46]"
                      >
                        {preset}
                      </button>
                    ))}
                  </div>
                  <textarea
                    rows={3}
                    value={challengeText}
                    onChange={(e) => setChallengeText(e.target.value)}
                    placeholder="Example: Actually July wasn't just roadmap meetings — I was covering for a teammate AND dealing with a personal stress spike I hadn't logged..."
                    className="w-full rounded-xl border border-[#D2C8B8] bg-white px-3 py-2 text-xs focus:outline-none focus:border-[#1F4E46]"
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      onClick={() => setChallengingId(null)}
                      className="rounded-lg px-3 py-1.5 text-xs text-[#57534E] hover:bg-[#E6DFD3]"
                    >
                      Cancel
                    </button>
                    <button
                      onClick={() => void handleSubmitChallenge(ins)}
                      disabled={isSubmitting || !challengeText.trim()}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#1F4E46] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-[#173B35] disabled:opacity-60"
                    >
                      {isSubmitting && <Loader2 className="h-3 w-3 animate-spin" />}
                      Re-evaluate & Revise
                    </button>
                  </div>
                </div>
              )}

              {/* Revision History */}
              {historyOpen && ins.revisions.length > 0 && (
                <div className="mt-4 pt-3 border-t border-dashed border-[#D2C8B8] space-y-2.5">
                  <div className="font-mono text-[10px] uppercase tracking-wider text-[#8C857B]">
                    Revision Trail
                  </div>
                  {ins.revisions.map((rev) => (
                    <div
                      key={rev.id}
                      className="rounded-xl bg-[#F3EFE8]/70 p-3 text-xs space-y-1.5"
                    >
                      <div className="text-[#57534E]">
                        <strong className="text-[#1C1917]">You pushed back:</strong> “{rev.userChallenge}”
                      </div>
                      <div className="text-[#1F4E46]">
                        <strong>Yearglass revised:</strong> {rev.aiResponse}
                      </div>
                      <div className="text-[11px] text-[#8C857B]">
                        Previous title: “{rev.previousTitle}” ({rev.previousConfidence})
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </article>
          );
        })}
      </div>

      {/* Contradictions Found Panel */}
      {analysis.honestyReport.contradictionsFound.length > 0 && (
        <section className="rounded-2xl border border-[#E6DFD3] bg-[#FAF8F4] p-6 space-y-3">
          <h3 className="font-serif text-2xl text-[#1C1917]">
            Stated Goals vs. Reality Contradictions
          </h3>
          <ul className="space-y-2 text-xs text-[#292524]">
            {analysis.honestyReport.contradictionsFound.map((c, idx) => (
              <li
                key={idx}
                className="rounded-xl border border-[#E6DFD3] bg-white px-4 py-3 leading-relaxed"
              >
                {c}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
};
