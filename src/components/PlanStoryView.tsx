import React, { useState } from "react";
import {
  AlertTriangle,
  Ban,
  BookOpen,
  Check,
  CheckCircle2,
  Copy,
  Download,
  FlaskConical,
  Loader2,
  Maximize2,
  Minimize2,
  Plus,
  Printer,
  RefreshCw,
  ShieldCheck,
  Target,
  Trash2,
  XCircle,
} from "lucide-react";
import type {
  EvidenceItem,
  Insight,
  PlanBucket,
  PlanItem,
  PrivacyRules,
  StoryTone,
  YearPlan,
  YearStory,
} from "../types";
import {
  planToMarkdown,
  storyToMarkdown,
  storyToStandaloneHTML,
  triggerDownload,
} from "../lib/export";

interface PlanStoryViewProps {
  owner: string;
  year: number;
  evidence: EvidenceItem[];
  insights: Insight[];
  privacyRules: PrivacyRules;
  plan: YearPlan;
  story: YearStory;
  isGeneratingPlan: boolean;
  isGeneratingStory: boolean;
  onRegeneratePlan: () => Promise<void>;
  onUpdatePlan: (plan: YearPlan) => void;
  onRegenerateStory: (tone: StoryTone) => Promise<void>;
  onInspectEvidence: (id: string) => void;
}

const BUCKET_META: Record<
  PlanBucket,
  { label: string; desc: string; icon: React.FC<{ className?: string }>; badgeCls: string }
> = {
  keep: {
    label: "Keep Doing",
    desc: "Systems proven to protect energy and output",
    icon: CheckCircle2,
    badgeCls: "bg-[#E9F2F0] text-[#1F4E46]",
  },
  stop: {
    label: "Stop & Trim",
    desc: "Recurring drains and low-value commitments to cut",
    icon: XCircle,
    badgeCls: "bg-[#FDECE8] text-[#B8422A]",
  },
  experiment: {
    label: "Small Experiments",
    desc: "Realistic quarterly bets with clear exit checks",
    icon: FlaskConical,
    badgeCls: "bg-[#EEF2F6] text-[#334155]",
  },
  warning_signal: {
    label: "Early Warning Signals",
    desc: "Tripwires that catch burnout before it compounds",
    icon: AlertTriangle,
    badgeCls: "bg-[#FEF3E2] text-[#B45309]",
  },
  anti_goal: {
    label: "Anti-Goals",
    desc: "Quotas and traps you refuse to chase next year",
    icon: Ban,
    badgeCls: "bg-[#F3EFE8] text-[#57534E]",
  },
};

const TONE_OPTIONS: Array<{ id: StoryTone; label: string; hint: string }> = [
  { id: "candid", label: "Candid & Warm", hint: "Honest literary essay" },
  { id: "minimal", label: "Minimal & Crisp", hint: "Spare facts & key pivots" },
  { id: "team_brief", label: "Team Brief", hint: "All-hands retro deck" },
  { id: "public_post", label: "Public Post", hint: "Shareable social summary" },
];

export const PlanStoryView: React.FC<PlanStoryViewProps> = ({
  owner,
  year,
  evidence,
  insights,
  privacyRules,
  plan,
  story,
  isGeneratingPlan,
  isGeneratingStory,
  onRegeneratePlan,
  onUpdatePlan,
  onRegenerateStory,
  onInspectEvidence,
}) => {
  const [subTab, setSubTab] = useState<"plan" | "story">("plan");
  const [selectedTone, setSelectedTone] = useState<StoryTone>(story.tone);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [fullscreen, setFullscreen] = useState(false);

  // Add custom plan item
  const [addingItem, setAddingItem] = useState(false);
  const [newBucket, setNewBucket] = useState<PlanBucket>("experiment");
  const [newTitle, setNewTitle] = useState("");
  const [newSignal, setNewSignal] = useState("");

  const yearAhead = year + 1;

  const copyText = async (key: string, text: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const handleAddPlanItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    const item: PlanItem = {
      id: `PL-${Date.now().toString().slice(-4)}`,
      bucket: newBucket,
      title: newTitle.trim(),
      rationale: "Added manually by you.",
      quarter: "Q1",
      effort: "Low",
      successSignal: newSignal.trim() || "Review progress at quarter end.",
      linkedInsightIds: [],
      isUserEdited: true,
    };
    onUpdatePlan({ ...plan, items: [...plan.items, item] });
    setNewTitle("");
    setNewSignal("");
    setAddingItem(false);
  };

  const handleRemovePlanItem = (id: string) => {
    onUpdatePlan({ ...plan, items: plan.items.filter((i) => i.id !== id) });
  };

  // Live counts of what IS currently private (in case user toggled privacy after story was generated)
  const currentPrivateEvCount = evidence.filter((e) => e.isPrivate).length;
  const currentPrivateInsCount = insights.filter((i) => i.isPrivate).length;
  const storyOutOfSync =
    currentPrivateEvCount !== story.privacyAudit.excludedPrivateEvidenceIds.length ||
    currentPrivateInsCount !== story.privacyAudit.excludedPrivateInsightIds.length;

  return (
    <div className="space-y-6">
      {/* Header + Subtab switcher */}
      <div className="no-print flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-serif text-4xl text-[#1C1917]">
            {subTab === "plan" ? `${yearAhead} Grounded Plan` : "Shareable Year Story"}
          </h1>
          <p className="text-sm text-[#57534E] mt-1">
            {subTab === "plan"
              ? "Realistic commitments wired directly to your accepted and reshaped reflections."
              : "Editorial year-in-review that leaves out every private item and blocked keyword."}
          </p>
        </div>

        <div className="rounded-xl bg-[#EAE4D9] p-1 flex gap-1">
          <button
            onClick={() => setSubTab("plan")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-medium transition-all ${
              subTab === "plan"
                ? "bg-white text-[#1C1917] shadow-xs"
                : "text-[#57534E] hover:text-[#1C1917]"
            }`}
          >
            <Target className="h-3.5 w-3.5" /> {yearAhead} Plan
          </button>
          <button
            onClick={() => setSubTab("story")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-medium transition-all ${
              subTab === "story"
                ? "bg-white text-[#1C1917] shadow-xs"
                : "text-[#57534E] hover:text-[#1C1917]"
            }`}
          >
            <BookOpen className="h-3.5 w-3.5" /> Shareable Story
          </button>
        </div>
      </div>

      {/* ========================= 2027 PLAN TAB ========================= */}
      {subTab === "plan" && (
        <div className="space-y-6">
          <section className="rounded-2xl border border-[#E6DFD3] bg-white p-6 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="space-y-1.5 max-w-2xl">
                <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#1F4E46]">
                  Theme for {yearAhead} · {plan.engine === "gemini" ? "Gemini Live" : "Demo Mode"}
                </div>
                <h2 className="font-serif text-3xl text-[#1C1917] leading-snug">
                  {plan.theme}
                </h2>
                <p className="text-xs text-[#57534E] leading-relaxed">{plan.realismNote}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={() => setAddingItem((v) => !v)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#D2C8B8] bg-white px-3 py-2 text-xs font-medium text-[#1C1917] hover:bg-[#F3EFE8]"
                >
                  <Plus className="h-3.5 w-3.5" /> Add item
                </button>
                <button
                  onClick={() =>
                    void copyText("plan-md", planToMarkdown(owner, yearAhead, plan))
                  }
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#D2C8B8] bg-white px-3 py-2 text-xs font-medium text-[#1C1917] hover:bg-[#F3EFE8]"
                >
                  {copiedKey === "plan-md" ? (
                    <Check className="h-3.5 w-3.5 text-[#1F4E46]" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  {copiedKey === "plan-md" ? "Copied" : "Copy MD"}
                </button>
                <button
                  onClick={() =>
                    triggerDownload(
                      `${owner.toLowerCase().replace(/\s+/g, "-")}-${yearAhead}-plan.md`,
                      planToMarkdown(owner, yearAhead, plan),
                      "text/markdown"
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#D2C8B8] bg-white px-3 py-2 text-xs font-medium text-[#1C1917] hover:bg-[#F3EFE8]"
                >
                  <Download className="h-3.5 w-3.5" /> Export
                </button>
                <button
                  onClick={() => void onRegeneratePlan()}
                  disabled={isGeneratingPlan}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#1F4E46] px-4 py-2 text-xs font-medium text-white hover:bg-[#173B35] disabled:opacity-60"
                >
                  {isGeneratingPlan ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <RefreshCw className="h-3.5 w-3.5" />
                  )}
                  Regenerate Plan
                </button>
              </div>
            </div>

            {addingItem && (
              <form
                onSubmit={handleAddPlanItem}
                className="pt-4 border-t border-[#F0EAE0] grid grid-cols-1 md:grid-cols-4 gap-2.5"
              >
                <select
                  value={newBucket}
                  onChange={(e) => setNewBucket(e.target.value as PlanBucket)}
                  className="rounded-xl border border-[#D2C8B8] bg-[#FAF8F4] px-3 py-2 text-xs"
                >
                  {(Object.keys(BUCKET_META) as PlanBucket[]).map((b) => (
                    <option key={b} value={b}>
                      {BUCKET_META[b].label}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="Commitment title…"
                  className="rounded-xl border border-[#D2C8B8] bg-[#FAF8F4] px-3 py-2 text-xs"
                />
                <input
                  type="text"
                  value={newSignal}
                  onChange={(e) => setNewSignal(e.target.value)}
                  placeholder="Success signal…"
                  className="rounded-xl border border-[#D2C8B8] bg-[#FAF8F4] px-3 py-2 text-xs"
                />
                <button
                  type="submit"
                  className="rounded-xl bg-[#1C1917] px-3 py-2 text-xs font-medium text-white hover:bg-[#333]"
                >
                  Save Item
                </button>
              </form>
            )}
          </section>

          {/* Buckets */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {(["keep", "stop", "experiment", "warning_signal", "anti_goal"] as PlanBucket[]).map(
              (bucket) => {
                const meta = BUCKET_META[bucket];
                const Icon = meta.icon;
                const bucketItems = plan.items.filter((i) => i.bucket === bucket);
                if (bucketItems.length === 0) return null;

                return (
                  <section
                    key={bucket}
                    className={`rounded-2xl border border-[#E6DFD3] bg-white p-5 space-y-3 ${
                      bucket === "experiment" ? "md:col-span-2" : ""
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span className={`rounded-lg p-1.5 ${meta.badgeCls}`}>
                        <Icon className="h-4 w-4" />
                      </span>
                      <div>
                        <h3 className="text-sm font-semibold text-[#1C1917]">{meta.label}</h3>
                        <p className="text-[11px] text-[#8C857B]">{meta.desc}</p>
                      </div>
                    </div>

                    <div
                      className={`grid gap-3 ${
                        bucket === "experiment" ? "md:grid-cols-2" : "grid-cols-1"
                      }`}
                    >
                      {bucketItems.map((item) => (
                        <div
                          key={item.id}
                          className="rounded-xl border border-[#F0EAE0] bg-[#FAF8F4] p-3.5 space-y-2 relative group"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="text-sm font-semibold text-[#1C1917]">
                              {item.title}
                            </div>
                            <button
                              onClick={() => handleRemovePlanItem(item.id)}
                              className="opacity-0 group-hover:opacity-100 rounded p-1 text-[#8C857B] hover:text-[#B8422A] transition-opacity"
                              title="Remove item"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                          <p className="text-xs text-[#57534E] leading-relaxed">
                            {item.rationale}
                          </p>
                          <div className="text-[11px] text-[#1F4E46] bg-white rounded-lg border border-[#E6DFD3] px-2.5 py-1.5">
                            <strong>Signal:</strong> {item.successSignal}
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                            <span className="font-mono text-[10px] rounded bg-[#E6DFD3] px-1.5 py-0.5 text-[#57534E]">
                              {item.quarter || "Ongoing"}
                            </span>
                            <span className="font-mono text-[10px] rounded bg-white border border-[#E6DFD3] px-1.5 py-0.5 text-[#57534E]">
                              Effort: {item.effort}
                            </span>
                            {item.linkedInsightIds.map((id) => (
                              <span
                                key={id}
                                className="font-mono text-[10px] rounded bg-[#E9F2F0] px-1.5 py-0.5 text-[#1F4E46]"
                              >
                                {id}
                              </span>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  </section>
                );
              }
            )}
          </div>
        </div>
      )}

      {/* ========================= SHAREABLE STORY TAB ========================= */}
      {subTab === "story" && (
        <div className="space-y-6">
          {/* Controls & Privacy Shield Audit */}
          <div className="no-print grid grid-cols-1 lg:grid-cols-3 gap-4">
            <section className="lg:col-span-2 rounded-2xl border border-[#E6DFD3] bg-white p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-semibold text-[#1C1917]">
                  Choose Story Tone
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    onClick={() => setFullscreen((v) => !v)}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#E6DFD3] px-2.5 py-1.5 text-[11px] font-medium text-[#57534E] hover:text-[#1C1917]"
                  >
                    {fullscreen ? (
                      <Minimize2 className="h-3.5 w-3.5" />
                    ) : (
                      <Maximize2 className="h-3.5 w-3.5" />
                    )}
                    {fullscreen ? "Exit" : "Present"}
                  </button>
                  <button
                    onClick={() => window.print()}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#E6DFD3] px-2.5 py-1.5 text-[11px] font-medium text-[#57534E] hover:text-[#1C1917]"
                  >
                    <Printer className="h-3.5 w-3.5" /> Print / PDF
                  </button>
                  <button
                    onClick={() => void copyText("story-md", storyToMarkdown(story))}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#E6DFD3] px-2.5 py-1.5 text-[11px] font-medium text-[#57534E] hover:text-[#1C1917]"
                  >
                    {copiedKey === "story-md" ? (
                      <Check className="h-3.5 w-3.5 text-[#1F4E46]" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                    {copiedKey === "story-md" ? "Copied" : "Copy MD"}
                  </button>
                  <button
                    onClick={() =>
                      triggerDownload(
                        `${owner.toLowerCase().replace(/\s+/g, "-")}-${year}-story.html`,
                        storyToStandaloneHTML(story),
                        "text/html"
                      )
                    }
                    className="inline-flex items-center gap-1 rounded-lg bg-[#1C1917] px-3 py-1.5 text-[11px] font-medium text-white hover:bg-[#333]"
                  >
                    <Download className="h-3.5 w-3.5" /> Download HTML
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {TONE_OPTIONS.map((t) => (
                  <button
                    key={t.id}
                    onClick={() => setSelectedTone(t.id)}
                    className={`rounded-xl border p-2.5 text-left transition-colors ${
                      selectedTone === t.id
                        ? "border-[#1F4E46] bg-[#E9F2F0]"
                        : "border-[#E6DFD3] bg-[#FAF8F4] hover:border-[#1F4E46]/40"
                    }`}
                  >
                    <div className="text-xs font-semibold text-[#1C1917]">{t.label}</div>
                    <div className="text-[10px] text-[#8C857B] mt-0.5">{t.hint}</div>
                  </button>
                ))}
              </div>

              <button
                onClick={() => void onRegenerateStory(selectedTone)}
                disabled={isGeneratingStory}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#1F4E46] py-2.5 text-xs font-medium text-white hover:bg-[#173B35] disabled:opacity-60"
              >
                {isGeneratingStory ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <RefreshCw className="h-3.5 w-3.5" />
                )}
                {isGeneratingStory
                  ? "Composing privacy-cleared story…"
                  : storyOutOfSync
                    ? "Privacy changed — Regenerate Story Now"
                    : "Regenerate Shareable Story"}
              </button>
            </section>

            {/* Privacy Shield Audit */}
            <section className="rounded-2xl border border-[#C8DDD8] bg-[#E9F2F0]/70 p-5 space-y-2.5">
              <div className="flex items-center gap-2 text-[#1F4E46]">
                <ShieldCheck className="h-4 w-4" />
                <h3 className="text-xs font-semibold uppercase tracking-wider font-mono">
                  Privacy Shield Audit
                </h3>
              </div>
              <div className="text-xs text-[#1C1917] space-y-1.5">
                <div className="flex justify-between">
                  <span className="text-[#57534E]">Private artifacts excluded:</span>
                  <strong className="font-mono text-[#9F1239]">
                    {story.privacyAudit.excludedPrivateEvidenceIds.length}
                  </strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#57534E]">Private insights omitted:</span>
                  <strong className="font-mono text-[#9F1239]">
                    {story.privacyAudit.excludedPrivateInsightIds.length}
                  </strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#57534E]">Blocked keyword rules:</span>
                  <strong className="font-mono">{privacyRules.blockedKeywords.length}</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#57534E]">Keyword hits scrubbed:</span>
                  <strong className="font-mono">
                    {story.privacyAudit.redactedKeywordHits.reduce((a, b) => a + b.count, 0)}
                  </strong>
                </div>
              </div>
              <div
                className={`mt-2 rounded-lg px-2.5 py-1.5 text-[11px] font-medium ${
                  storyOutOfSync
                    ? "bg-[#FEF3E2] text-[#B45309]"
                    : "bg-white text-[#1F4E46]"
                }`}
              >
                {storyOutOfSync
                  ? "Privacy toggles changed since last generation — click Regenerate."
                  : "Verified safe to share · 0 private leaks detected."}
              </div>
            </section>
          </div>

          {/* Editorial Shareable Story Card */}
          <article
            className={`print-container rounded-3xl border border-[#E6DFD3] bg-[#FFFFFF] shadow-sm transition-all ${
              fullscreen
                ? "fixed inset-4 z-50 overflow-y-auto p-8 md:p-14 shadow-2xl"
                : "p-7 md:p-12 max-w-4xl"
            }`}
          >
            {fullscreen && (
              <button
                onClick={() => setFullscreen(false)}
                className="no-print sticky top-0 float-right rounded-full border border-[#E6DFD3] bg-white px-3 py-1.5 text-xs font-medium text-[#1C1917] shadow-xs"
              >
                Exit presentation
              </button>
            )}

            <div className="max-w-2xl mx-auto space-y-8">
              <header className="space-y-4">
                <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#1F4E46]">
                  Yearglass Edition · {year} · {story.tone.replace("_", " ")}
                </div>
                <h2 className="font-serif text-4xl md:text-5xl leading-[1.08] text-[#1C1917]">
                  {story.title}
                </h2>
                <p className="text-base text-[#57534E] leading-relaxed">{story.subtitle}</p>
                <div className="inline-flex items-center gap-2 rounded-xl bg-[#E9F2F0] px-3.5 py-2 text-xs text-[#1F4E46]">
                  <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                  <span>{story.openingNote}</span>
                </div>
              </header>

              <div className="space-y-9">
                {story.chapters.map((ch) => (
                  <section
                    key={ch.id}
                    className="pt-7 border-t border-[#EAE4D9] space-y-3"
                  >
                    <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#8C857B]">
                      {ch.label}
                    </div>
                    <h3 className="font-serif text-3xl text-[#1C1917]">{ch.heading}</h3>

                    {ch.statLabel && ch.statValue && (
                      <div className="inline-flex flex-col rounded-xl border border-[#E6DFD3] bg-[#FAF8F4] px-4 py-2.5">
                        <span className="font-mono text-[10px] uppercase tracking-wider text-[#8C857B]">
                          {ch.statLabel}
                        </span>
                        <span className="text-lg font-semibold text-[#1F4E46]">
                          {ch.statValue}
                        </span>
                      </div>
                    )}

                    <p className="text-[15px] leading-[1.75] text-[#292524]">{ch.body}</p>

                    {ch.pullQuote && (
                      <blockquote className="border-l-2 border-[#1F4E46] pl-4 py-1 font-serif italic text-2xl text-[#1C1917] leading-snug">
                        “{ch.pullQuote}”
                      </blockquote>
                    )}

                    {ch.evidenceIdsUsed.length > 0 && (
                      <div className="no-print flex flex-wrap gap-1.5 pt-1">
                        {ch.evidenceIdsUsed.map((id) => (
                          <button
                            key={id}
                            onClick={() => onInspectEvidence(id)}
                            className="font-mono text-[10px] rounded bg-[#F3EFE8] hover:bg-[#1F4E46] hover:text-white px-1.5 py-0.5 text-[#8C857B] transition-colors"
                          >
                            {id}
                          </button>
                        ))}
                      </div>
                    )}
                  </section>
                ))}
              </div>

              <footer className="rounded-2xl bg-[#1C1917] p-7 text-[#FAF8F4] space-y-2">
                <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#A8A29E]">
                  Heading into {yearAhead}
                </div>
                <p className="font-serif text-2xl md:text-3xl leading-snug">
                  {story.closingReflection}
                </p>
              </footer>
            </div>
          </article>
        </div>
      )}
    </div>
  );
};
