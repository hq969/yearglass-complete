import React from "react";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  EyeOff,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type {
  AppView,
  EvidenceItem,
  Insight,
  YearAnalysis,
} from "../types";
import { computeMonthlySignals, computeSourceBreakdown, SOURCE_META } from "../lib/metrics";

interface OverviewViewProps {
  owner: string;
  year: number;
  roleLabel: string;
  evidence: EvidenceItem[];
  analysis: YearAnalysis;
  isAnalyzing: boolean;
  onReanalyze: () => void;
  onNavigate: (view: AppView) => void;
  onInspectEvidence: (id: string) => void;
  onQuickAsk: (prompt: string) => void;
}

const CONFIDENCE_STYLES: Record<Insight["confidence"], string> = {
  strong: "bg-[#E9F2F0] text-[#1F4E46] border-[#C8DDD8]",
  moderate: "bg-[#FEF3E2] text-[#B45309] border-[#F3D8AF]",
  thin: "bg-[#FDECE8] text-[#B8422A] border-[#F3C5BA]",
};

export const OverviewView: React.FC<OverviewViewProps> = ({
  owner,
  year,
  roleLabel,
  evidence,
  analysis,
  isAnalyzing,
  onReanalyze,
  onNavigate,
  onInspectEvidence,
  onQuickAsk,
}) => {
  const signals = computeMonthlySignals(evidence);
  const breakdown = computeSourceBreakdown(evidence);
  const privateCount = evidence.filter((e) => e.isPrivate).length;
  const coveredMonths = signals.filter((s) => s.evidenceCount > 0).length;
  const thinOrMissing = signals.filter(
    (s) => s.coverageLevel === "missing" || s.coverageLevel === "thin"
  );

  const visibleInsights = analysis.insights
    .filter((i) => i.status !== "dismissed")
    .slice(0, 4);

  return (
    <div className="space-y-8">
      {/* Hero Editorial Thesis */}
      <section className="rounded-3xl border border-[#E6DFD3] bg-white p-6 md:p-9 shadow-xs relative overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#1F4E46] bg-[#E9F2F0] px-2.5 py-1 rounded-full">
              {year} Reflection · {owner}
            </span>
            <span
              className={`font-mono text-[10px] uppercase tracking-wider px-2.5 py-1 rounded-full border ${
                analysis.engine === "gemini"
                  ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                  : "bg-[#FEF3E2] text-[#B45309] border-[#F3D8AF]"
              }`}
            >
              {analysis.engine === "gemini"
                ? `Live AI · ${analysis.modelUsed}`
                : "Demo Mode Synthesis"}
            </span>
          </div>
          <button
            onClick={onReanalyze}
            disabled={isAnalyzing}
            className="inline-flex items-center gap-2 rounded-xl bg-[#1F4E46] px-4 py-2 text-xs font-medium text-white hover:bg-[#173B35] disabled:opacity-60 transition-colors"
          >
            {isAnalyzing ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <RefreshCw className="h-3.5 w-3.5" />
            )}
            {isAnalyzing ? "Synthesizing…" : "Re-run Analysis"}
          </button>
        </div>

        <h1 className="font-serif text-4xl md:text-5xl leading-[1.08] text-[#1C1917] max-w-4xl">
          {analysis.headline}
        </h1>
        <p className="mt-4 text-[15px] md:text-base leading-relaxed text-[#57534E] max-w-3xl">
          {analysis.executiveSummary}
        </p>

        {/* Stat Strip */}
        <div className="mt-7 pt-6 border-t border-[#F0EAE0] grid grid-cols-2 md:grid-cols-4 gap-4">
          <div>
            <div className="font-mono text-[10px] uppercase tracking-wider text-[#8C857B]">
              Evidence Vault
            </div>
            <div className="mt-1 text-2xl font-semibold text-[#1C1917]">
              {evidence.length} <span className="text-xs font-normal text-[#8C857B]">artifacts</span>
            </div>
          </div>
          <div>
            <div className="font-mono text-[10px] uppercase tracking-wider text-[#8C857B]">
              Month Coverage
            </div>
            <div className="mt-1 text-2xl font-semibold text-[#1C1917]">
              {coveredMonths}/12{" "}
              <span className="text-xs font-normal text-[#8C857B]">
                ({thinOrMissing.length} thin)
              </span>
            </div>
          </div>
          <div>
            <div className="font-mono text-[10px] uppercase tracking-wider text-[#8C857B]">
              Honesty Rating
            </div>
            <div className="mt-1 text-2xl font-semibold text-[#1F4E46]">
              {analysis.honestyReport.overallScore}
            </div>
          </div>
          <div>
            <div className="font-mono text-[10px] uppercase tracking-wider text-[#8C857B]">
              Privacy Shield
            </div>
            <div className="mt-1 flex items-center gap-1.5 text-2xl font-semibold text-[#9F1239]">
              <ShieldCheck className="h-5 w-5" />
              {privateCount}
              <span className="text-xs font-normal text-[#8C857B]">private</span>
            </div>
          </div>
        </div>
      </section>

      {/* Two-Column Analytics & Honesty Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Monthly Energy vs Meeting Load */}
        <section className="xl:col-span-2 rounded-2xl border border-[#E6DFD3] bg-white p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="font-serif text-2xl text-[#1C1917]">
                Rhythm & Strain Across {year}
              </h2>
              <p className="text-xs text-[#8C857B]">
                Monthly meeting hours (bars) vs. self-reported energy 1–10 (line) · Gaps stay blank, never guessed.
              </p>
            </div>
          </div>
          <div className="h-[250px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={signals} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#EFEAE1" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: "#8C857B", fontSize: 11 }}
                  axisLine={{ stroke: "#E6DFD3" }}
                  tickLine={false}
                />
                <YAxis
                  yAxisId="left"
                  tick={{ fill: "#8C857B", fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  unit="h"
                />
                <YAxis
                  yAxisId="right"
                  orientation="right"
                  domain={[0, 10]}
                  tick={{ fill: "#1F4E46", fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#FFFFFF",
                    borderColor: "#E6DFD3",
                    borderRadius: 12,
                    fontSize: 12,
                  }}
                />
                <Bar
                  yAxisId="left"
                  dataKey="meetingHours"
                  name="Meeting Hours"
                  fill="#E8D7BE"
                  radius={[6, 6, 0, 0]}
                  barSize={24}
                />
                <Line
                  yAxisId="right"
                  type="monotone"
                  dataKey="avgEnergy"
                  name="Energy (1–10)"
                  stroke="#1F4E46"
                  strokeWidth={2.5}
                  dot={{ r: 4, fill: "#1F4E46", strokeWidth: 2, stroke: "#FFFFFF" }}
                  connectNulls={false}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>

          {/* Evidence Coverage Strip (Visual Honesty!) */}
          <div className="mt-5 pt-4 border-t border-[#F0EAE0]">
            <div className="flex items-center justify-between mb-2">
              <span className="font-mono text-[10px] uppercase tracking-wider text-[#8C857B]">
                Evidence Coverage Heatmap (Honesty View)
              </span>
              <div className="flex items-center gap-3 text-[10px] text-[#8C857B]">
                <span className="flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded-sm bg-[#1F4E46]" /> Strong
                </span>
                <span className="flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded-sm bg-[#78A39B]" /> Moderate
                </span>
                <span className="flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded-sm bg-[#F3C5BA]" /> Thin
                </span>
                <span className="flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded-sm bg-[#EFEAE1]" /> None
                </span>
              </div>
            </div>
            <div className="grid grid-cols-12 gap-1.5">
              {signals.map((s) => {
                const bg =
                  s.coverageLevel === "strong"
                    ? "bg-[#1F4E46] text-white"
                    : s.coverageLevel === "moderate"
                      ? "bg-[#78A39B] text-white"
                      : s.coverageLevel === "thin"
                        ? "bg-[#F3C5BA] text-[#8A2E1B]"
                        : "bg-[#EFEAE1] text-[#8C857B]";
                return (
                  <div
                    key={s.month}
                    title={`${s.fullName}: ${s.evidenceCount} item(s) across ${s.sourceTypes.length} source(s)`}
                    className={`rounded-md py-1.5 text-center font-mono text-[10px] font-medium ${bg}`}
                  >
                    <div>{s.label}</div>
                    <div className="text-[9px] opacity-80">{s.evidenceCount}</div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Plain Honesty & Blind-Spot Box */}
        <section className="rounded-2xl border border-[#E6DFD3] bg-[#FAF8F4] p-6 flex flex-col justify-between space-y-5">
          <div className="space-y-4">
            <div className="flex items-center gap-2 text-[#B45309]">
              <AlertTriangle className="h-4 w-4" />
              <h2 className="font-serif text-2xl text-[#1C1917]">Where Evidence Is Thin</h2>
            </div>
            <p className="text-xs leading-relaxed text-[#57534E]">
              {analysis.honestyReport.summary}
            </p>

            {analysis.honestyReport.unanswerableQuestions.length > 0 && (
              <div>
                <div className="font-mono text-[10px] uppercase tracking-wider text-[#8C857B] mb-1.5">
                  Questions I Won’t Guess
                </div>
                <ul className="space-y-1.5 text-xs text-[#292524]">
                  {analysis.honestyReport.unanswerableQuestions.slice(0, 3).map((q, idx) => (
                    <li
                      key={idx}
                      className="rounded-lg bg-white border border-[#E6DFD3] px-3 py-2"
                    >
                      {q}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div>
              <div className="font-mono text-[10px] uppercase tracking-wider text-[#8C857B] mb-1.5">
                Sources Loaded
              </div>
              <div className="flex flex-wrap gap-1.5">
                {Object.entries(breakdown).map(([key, count]) => {
                  if (count === 0) return null;
                  const meta = SOURCE_META[key as keyof typeof SOURCE_META];
                  return (
                    <span
                      key={key}
                      className={`text-[11px] font-medium px-2 py-0.5 rounded-full ${meta.bgClass} ${meta.colorClass}`}
                    >
                      {meta.shortLabel}: {count}
                    </span>
                  );
                })}
              </div>
            </div>
          </div>

          <button
            onClick={() => onNavigate("sources")}
            className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#D2C8B8] bg-white py-2 text-xs font-medium text-[#1C1917] hover:border-[#1F4E46] transition-colors"
          >
            Add missing notes or CSVs <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </section>
      </div>

      {/* Key Insights Snapshot */}
      <section className="space-y-4">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2 className="font-serif text-3xl text-[#1C1917]">Core Reflections</h2>
            <p className="text-sm text-[#57534E]">
              Every claim cites specific artifacts. Click any ID to inspect the raw excerpt.
            </p>
          </div>
          <button
            onClick={() => onNavigate("reflections")}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#1F4E46] hover:underline shrink-0"
          >
            Explore & challenge all <ArrowRight className="h-4 w-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {visibleInsights.map((ins) => (
            <article
              key={ins.id}
              className="rounded-2xl border border-[#E6DFD3] bg-white p-5 flex flex-col justify-between hover:border-[#D2C8B8] transition-colors"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-2.5">
                  <span className="font-mono text-[10px] uppercase tracking-wider text-[#8C857B]">
                    {ins.category.replace("_", " ")}
                  </span>
                  <div className="flex items-center gap-1.5">
                    {ins.isPrivate && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#FDF2F4] px-2 py-0.5 text-[10px] font-medium text-[#9F1239]">
                        <EyeOff className="h-2.5 w-2.5" /> Private
                      </span>
                    )}
                    {ins.status === "reshaped" && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#EEF2F6] px-2 py-0.5 text-[10px] font-medium text-[#334155]">
                        <CheckCircle2 className="h-2.5 w-2.5" /> Reshaped
                      </span>
                    )}
                    <span
                      className={`text-[10px] font-mono uppercase px-2 py-0.5 rounded-full border ${CONFIDENCE_STYLES[ins.confidence]}`}
                    >
                      {ins.confidence}
                    </span>
                  </div>
                </div>
                <h3 className="font-serif text-2xl leading-snug text-[#1C1917]">
                  {ins.title}
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-[#57534E]">
                  {ins.summary}
                </p>
              </div>

              <div className="mt-4 pt-3 border-t border-[#F0EAE0] flex flex-wrap gap-1.5">
                {ins.evidenceIds.slice(0, 5).map((evId) => (
                  <button
                    key={evId}
                    onClick={() => onInspectEvidence(evId)}
                    className="font-mono text-[10px] rounded-md bg-[#F3EFE8] hover:bg-[#1F4E46] hover:text-white px-2 py-0.5 text-[#57534E] transition-colors"
                  >
                    {evId}
                  </button>
                ))}
                {ins.evidenceIds.length > 5 && (
                  <span className="font-mono text-[10px] text-[#8C857B] py-0.5 px-1">
                    +{ins.evidenceIds.length - 5}
                  </span>
                )}
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Prompt launchpad */}
      <section className="rounded-2xl border border-[#1F4E46]/20 bg-[#1F4E46] p-6 text-[#FAF8F4]">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-widest text-[#B8D8D1]">
              <Sparkles className="h-3 w-3" /> Ask Anything About {year}
            </div>
            <h3 className="font-serif text-3xl">Push past the highlight reel</h3>
            <p className="text-xs text-[#D3E5E1]">{roleLabel}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {[
              "Which months drained me most, and why?",
              "Where did actions contradict goals?",
              "What actually worked?",
            ].map((prompt) => (
              <button
                key={prompt}
                onClick={() => onQuickAsk(prompt)}
                className="rounded-xl bg-white/12 hover:bg-white/20 border border-white/20 px-3.5 py-2 text-xs font-medium text-white transition-colors"
              >
                “{prompt}”
              </button>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
};
