import type {
  ChatMessage,
  ConfidenceLevel,
  EvidenceItem,
  Insight,
  PrivacyRules,
  StoryTone,
  WorkspaceMode,
  YearAnalysis,
  YearPlan,
  YearStory,
} from "../src/types";
import { computeMonthlySignals, MONTH_FULL_NAMES } from "../src/lib/metrics.js";
import { auditAndSanitizeStory, filterPublicPayload } from "./privacy.js";

/**
 * Honest, deterministic evidence-grounded Demo Mode engine.
 * Works dynamically over ANY uploaded CSV/ICS/MD/JSON evidence when no Gemini API key is configured.
 * Every response explicitly marks engine: "demo".
 */
export function fallbackAnalyzeYear(params: {
  mode: WorkspaceMode;
  owner: string;
  year: number;
  evidence: EvidenceItem[];
}): YearAnalysis {
  const signals = computeMonthlySignals(params.evidence);
  const coveredMonths = signals.filter((s) => s.evidenceCount > 0);
  const missingMonths = signals.filter((s) => s.evidenceCount === 0).map((s) => s.month);
  const thinMonths = signals.filter((s) => s.evidenceCount === 1).map((s) => s.month);

  const drainedMonths = [...signals]
    .filter((s) => s.evidenceCount > 0)
    .sort((a, b) => (b.drainedCount * 2 + b.meetingHours / 40) - (a.drainedCount * 2 + a.meetingHours / 40))
    .slice(0, 2);

  const energizedMonths = [...signals]
    .filter((s) => s.avgEnergy !== null || s.positiveCount > 0)
    .sort((a, b) => (b.avgEnergy ?? 5) + b.positiveCount - ((a.avgEnergy ?? 5) + a.positiveCount))
    .slice(0, 2);

  const sourceSet = new Set(params.evidence.map((e) => e.sourceType));
  const allSources: EvidenceItem["sourceType"][] = [
    "journal",
    "calendar",
    "expense",
    "activity",
    "project_log",
    "retrospective",
  ];
  const underrepresentedSources = allSources.filter((s) => !sourceSet.has(s));

  const drainEv = params.evidence.filter(
    (e) => e.metrics?.sentiment === "drained" || (e.metrics?.meetingHours ?? 0) >= 80
  );
  const winEv = params.evidence.filter(
    (e) => e.metrics?.sentiment === "positive" || (e.metrics?.energy ?? 0) >= 8
  );
  const privateEv = params.evidence.filter((e) => e.isPrivate);

  const insights: Insight[] = [];

  if (drainEv.length > 0) {
    const topMonthsLabel = drainedMonths.map((m) => m.fullName).join(" & ");
    insights.push({
      id: "INS-01",
      category: "pattern",
      title: `Highest friction concentrated in ${topMonthsLabel || "peak-load weeks"}`,
      summary: `Across your uploaded artifacts, ${drainEv.length} entries carry drained signals or heavy meeting load (${topMonthsLabel || "multiple months"}). ${drainEv[0]?.title} illustrates the strain pattern.`,
      honestCaveat:
        "Running in Demo Mode (local heuristic scan). Connect your Gemini API key in Settings for deeper cross-source causal synthesis.",
      confidence: drainEv.length >= 3 ? "strong" : "moderate",
      evidenceIds: drainEv.slice(0, 5).map((e) => e.id),
      monthsCovered: Array.from(new Set(drainEv.map((e) => e.month))),
      impactScore: 9,
      status: "active",
      isPrivate: false,
      revisions: [],
    });
  }

  if (winEv.length > 0) {
    const bestLabel = energizedMonths.map((m) => m.fullName).join(" & ");
    insights.push({
      id: "INS-02",
      category: "turning_point",
      title: `Peak momentum & recovery emerged in ${bestLabel || "focused stretches"}`,
      summary: `${winEv.length} entries signal clear energy or shipped wins — anchored by "${winEv[0]?.title}"${winEv[1] ? ` and "${winEv[1].title}"` : ""}.`,
      honestCaveat:
        "Demo Mode detects positive markers heuristically. Connect Gemini to identify subtle narrative turning points between sources.",
      confidence: winEv.length >= 3 ? "strong" : "moderate",
      evidenceIds: winEv.slice(0, 5).map((e) => e.id),
      monthsCovered: Array.from(new Set(winEv.map((e) => e.month))),
      impactScore: 8,
      status: "active",
      isPrivate: false,
      revisions: [],
    });
  }

  const blindSpotEv = params.evidence.filter((e) =>
    /\b(goal|quota|missed|burnout|silent|avoid|discipline|perfection|rework|bus factor|unwritten)\b/i.test(
      e.title + " " + e.content
    )
  );
  if (blindSpotEv.length > 0) {
    insights.push({
      id: "INS-03",
      category: "blind_spot",
      title: "Tension between stated intentions and actual patterns",
      summary: `Found ${blindSpotEv.length} artifacts mentioning gaps between intentions, pace, or unspoken friction (e.g., "${blindSpotEv[0].title}").`,
      honestCaveat:
        "Local keyword scan flags tension points but cannot weigh nuance as deeply as Gemini 4 Hydrogen.",
      confidence: blindSpotEv.length >= 2 ? "moderate" : "thin",
      evidenceIds: blindSpotEv.slice(0, 4).map((e) => e.id),
      monthsCovered: Array.from(new Set(blindSpotEv.map((e) => e.month))),
      impactScore: 8,
      status: "active",
      isPrivate: false,
      revisions: [],
    });
  }

  if (missingMonths.length > 0 || thinMonths.length > 0) {
    const gapNames = [...missingMonths, ...thinMonths]
      .sort((a, b) => a - b)
      .slice(0, 4)
      .map((m) => MONTH_FULL_NAMES[m - 1]);
    insights.push({
      id: "INS-04",
      category: "thin_evidence",
      title: `Sparse or missing evidence for ${gapNames.join(", ")}`,
      summary: `${missingMonths.length} month(s) have zero records and ${thinMonths.length} month(s) have only one artifact. Any year-wide generalization should avoid over-claiming about those windows.`,
      honestCaveat: "Upload journal notes, calendar rows, or expenses for these months to raise confidence.",
      confidence: "thin",
      evidenceIds: params.evidence
        .filter((e) => thinMonths.includes(e.month))
        .slice(0, 3)
        .map((e) => e.id),
      monthsCovered: [...missingMonths, ...thinMonths].slice(0, 6),
      impactScore: 5,
      status: "active",
      isPrivate: false,
      revisions: [],
    });
  }

  if (privateEv.length > 0) {
    insights.push({
      id: "INS-05",
      category: "pattern",
      title: `${privateEv.length} private artifact(s) held outside public view`,
      summary: `Personal/confidential entries (${privateEv.map((e) => e.id).join(", ")}) provide emotional or organizational context during reflection, and remain automatically excluded from any shareable story.`,
      honestCaveat: "Marked private so sensitive details never leak into exported summaries.",
      confidence: "moderate",
      evidenceIds: privateEv.slice(0, 4).map((e) => e.id),
      monthsCovered: Array.from(new Set(privateEv.map((e) => e.month))),
      impactScore: 6,
      status: "active",
      isPrivate: true,
      revisions: [],
    });
  }

  return {
    generatedAt: new Date().toISOString(),
    engine: "demo",
    modelUsed: "Demo Mode (Local Evidence Analyzer)",
    headline: `${params.owner}'s ${params.year}: ${coveredMonths.length}/12 months captured, ${drainEv.length} friction signals, ${winEv.length} momentum anchors.`,
    executiveSummary: `This local Demo Mode pass analyzed ${params.evidence.length} evidence item(s) across ${sourceSet.size} source type(s). Peaks of strain clustered around ${drainedMonths.map((m) => m.fullName).join(" and ") || "isolated events"}, while stronger energy showed up in ${energizedMonths.map((m) => m.fullName).join(" and ") || "select weeks"}. Add a Gemini API key in Settings for live deep synthesis, nuance, and custom follow-up reasoning.`,
    honestyReport: {
      overallScore:
        coveredMonths.length >= 10 && sourceSet.size >= 4
          ? "High"
          : coveredMonths.length >= 6
            ? "Moderate"
            : "Low",
      summary: `${coveredMonths.length} of 12 months contain evidence. ${missingMonths.length > 0 ? `Missing: ${missingMonths.map((m) => MONTH_FULL_NAMES[m - 1]).join(", ")}.` : "Every month has at least one artifact."}`,
      missingMonths,
      underrepresentedSources,
      unanswerableQuestions: [
        missingMonths.length > 0
          ? `What actually happened in ${missingMonths.slice(0, 3).map((m) => MONTH_FULL_NAMES[m - 1]).join(", ")}?`
          : "Which external factors outside these files influenced your lowest energy weeks?",
      ],
      contradictionsFound:
        blindSpotEv.length > 0
          ? [`Potential goal-vs-reality friction surfaced in ${blindSpotEv.slice(0, 2).map((e) => e.id).join(", ")}.`]
          : [],
    },
    insights,
  };
}

export function fallbackAskYear(params: {
  question: string;
  evidence: EvidenceItem[];
  insights: Insight[];
}): Omit<ChatMessage, "id" | "role" | "timestamp"> {
  const q = params.question.toLowerCase();
  const signals = computeMonthlySignals(params.evidence);

  // Special smart answer for "drain / worst / burnout / tired / hard" questions
  if (/drain|worst|burnout|exhaust|hard|stress|heavy|tired|bad/i.test(q)) {
    const ranked = [...signals]
      .filter((s) => s.evidenceCount > 0)
      .sort(
        (a, b) =>
          b.drainedCount * 3 +
          b.meetingHours / 25 +
          (b.avgEnergy !== null ? (10 - b.avgEnergy) : 0) -
          (a.drainedCount * 3 + a.meetingHours / 25 + (a.avgEnergy !== null ? (10 - a.avgEnergy) : 0))
      )
      .slice(0, 2);

    const relevantEv = params.evidence.filter((e) =>
      ranked.some((m) => m.month === e.month) &&
      (e.metrics?.sentiment === "drained" || (e.metrics?.meetingHours ?? 0) > 65 || (e.metrics?.amount ?? 0) > 250)
    );
    const evIds = (relevantEv.length > 0 ? relevantEv : params.evidence.slice(0, 3))
      .slice(0, 5)
      .map((e) => e.id);

    const missing = signals.filter((s) => s.evidenceCount === 0 || s.evidenceCount === 1);
    const details = ranked
      .map((m) => {
        const items = relevantEv.filter((e) => e.month === m.month);
        return `• **${m.fullName}** (${m.meetingHours > 0 ? `${m.meetingHours}h meetings` : `${m.evidenceCount} logs`}${m.avgEnergy !== null ? `, avg energy ${m.avgEnergy}/10` : ""}${m.totalSpend > 0 ? `, $${m.totalSpend} logged spend` : ""}): ${items.map((e) => `"${e.title}" [${e.id}]`).join("; ") || "elevated friction signals"}.`;
      })
      .join("\n");

    return {
      content: `Based on your uploaded evidence, the months that drained you most were:\n\n${details}\n\nWhat ties them together is the combination of high schedule density (meeting creep / late-day reviews) and displaced recovery rituals. *(Demo Mode — connect a Gemini API key for live nuanced causal reasoning.)*`,
      evidenceIds: evIds,
      confidence: relevantEv.length >= 3 ? "strong" : "moderate",
      gapsNote:
        missing.length > 0
          ? `Note: ${missing.slice(0, 3).map((m) => m.fullName).join(", ")} ${missing.length === 1 ? "has" : "have"} thin or missing evidence — so we cannot rule out unlogged strain there.`
          : "All 12 months have data, though external personal factors may still be under-recorded.",
      followUpSuggestions: [
        "What changed in the months that felt energized?",
        "Where did my actions contradict my stated goals?",
        "What am I probably avoiding going into 2027?",
      ],
      engine: "demo",
    };
  }

  // Keyword relevance search across evidence
  const words = q
    .replace(/[^a-z0-9\s]/g, "")
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !["what", "which", "were", "that", "this", "from", "with", "about", "most", "when", "does", "did", "how", "why"].includes(w));

  const scored = params.evidence
    .map((e) => {
      const hay = (e.title + " " + e.content + " " + e.tags.join(" ")).toLowerCase();
      const score = words.reduce((acc, w) => acc + (hay.includes(w) ? 2 : 0), 0);
      return { e, score };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 4);

  const chosen = scored.length > 0 ? scored.map((x) => x.e) : params.evidence.slice(0, 3);
  const conf: ConfidenceLevel = scored.length >= 3 ? "strong" : scored.length >= 1 ? "moderate" : "thin";

  return {
    content:
      scored.length > 0
        ? `Here is what your evidence shows regarding "${params.question}":\n\n${chosen.map((e) => `• **${e.title}** (${e.date}) [${e.id}]: ${e.content.slice(0, 180)}${e.content.length > 180 ? "…" : ""}`).join("\n")}\n\n*(Running in Demo Mode — connect a Gemini API key in Settings for full generative synthesis and deeper reasoning.)*`
        : `I didn't find strong direct keyword matches for "${params.question}" in the current Evidence Vault. Here are the closest general artifacts to inspect: ${chosen.map((e) => `[${e.id}] ${e.title}`).join(", ")}.\n\n*(Honest admission: Evidence is thin for this question. Try uploading relevant notes/CSVs or connecting a Gemini API key for semantic reasoning.)*`,
    evidenceIds: chosen.map((e) => e.id),
    confidence: conf,
    gapsNote:
      scored.length === 0
        ? "Thin direct evidence in current uploads — avoid drawing strong conclusions."
        : `Based on ${chosen.length} matching artifact(s) in Demo Mode; connect Gemini for cross-source synthesis.`,
    followUpSuggestions: [
      "Which months drained me most, and why?",
      "What actually worked that I should keep in 2027?",
    ],
    engine: "demo",
  };
}

export function fallbackChallengeInsight(params: {
  insight: Insight;
  userChallenge: string;
}): {
  revisedTitle: string;
  revisedSummary: string;
  revisedCaveat: string;
  revisedConfidence: ConfidenceLevel;
  aiResponse: string;
} {
  return {
    revisedTitle: `${params.insight.title} (revised with your context)`,
    revisedSummary: `${params.insight.summary} User correction integrated: "${params.userChallenge.trim()}". This reframes the earlier interpretation rather than treating the raw logs as the whole truth.`,
    revisedCaveat: `Reshaped by user challenge on ${new Date().toISOString().slice(0, 10)}. Underlying artifacts remain unchanged, so keep this nuance visible in downstream planning. (Demo Mode — connect Gemini for full AI re-synthesis.)`,
    revisedConfidence: params.insight.confidence === "strong" ? "moderate" : params.insight.confidence,
    aiResponse:
      "Fair pushback — I incorporated your context, dialed back certainty, and logged this revision so your 2027 plan and story reflect your correction.",
  };
}

export function fallbackGeneratePlan(params: {
  yearAhead: number;
  insights: Insight[];
}): YearPlan {
  const active = params.insights.filter((i) => i.status !== "dismissed");
  const first = active[0]?.id;
  const second = active[1]?.id || first;
  const third = active[2]?.id || first;

  return {
    generatedAt: new Date().toISOString(),
    engine: "demo",
    theme: `Build ${params.yearAhead} around proven calm rituals, smaller bets, and visible limits.`,
    realismNote:
      "Generated in Demo Mode directly from your active and reshaped insights. Connect Gemini for tailored, deeply contextual planning.",
    items: [
      {
        id: "PL-01",
        bucket: "keep",
        title: "Protect the conditions behind your highest-energy stretches",
        rationale: active[1]?.title || "Repeat what produced measurable momentum.",
        quarter: "Ongoing",
        effort: "Low",
        successSignal: "Calendar preserves focus blocks during at least 3 weeks/month.",
        linkedInsightIds: second ? [second] : [],
      },
      {
        id: "PL-02",
        bucket: "stop",
        title: "Stop absorbing silent overload during peak months",
        rationale: active[0]?.title || "Peak strain tracked directly with recurring friction.",
        quarter: "Q1",
        effort: "Low",
        successSignal: "Trigger scope trim or async swap whenever load crosses threshold.",
        linkedInsightIds: first ? [first] : [],
      },
      {
        id: "PL-03",
        bucket: "experiment",
        title: "Run one small Q1 experiment to test your core blind spot",
        rationale: active[2]?.title || "Close the gap between stated goals and observed behavior.",
        quarter: "Q1",
        effort: "Medium",
        successSignal: "Observable checkpoint reviewed honestly at end of March.",
        linkedInsightIds: third ? [third] : [],
      },
      {
        id: "PL-04",
        bucket: "warning_signal",
        title: "Log an early warning check before burnout compounds",
        rationale: "Catching friction two weeks earlier prevents multi-month recovery dips.",
        quarter: "Ongoing",
        effort: "Low",
        successSignal: "Monthly 10-minute review comparing calendar hours + energy.",
        linkedInsightIds: first ? [first] : [],
      },
      {
        id: "PL-05",
        bucket: "anti_goal",
        title: "Refuse guilt-heavy perfectionist quotas",
        rationale: "Rigid streaks hid structural bottlenecks rather than fixing them.",
        quarter: "Ongoing",
        effort: "Low",
        successSignal: "Favor sustainable cadence over vanity frequency.",
        linkedInsightIds: third ? [third] : [],
      },
    ],
  };
}

export function fallbackGenerateStory(params: {
  owner: string;
  year: number;
  tone: StoryTone;
  evidence: EvidenceItem[];
  insights: Insight[];
  privacyRules: PrivacyRules;
}): YearStory {
  const filtered = filterPublicPayload(
    params.evidence,
    params.insights,
    params.privacyRules
  );

  const chapters: YearStory["chapters"] = filtered.publicInsights.slice(0, 3).map((ins, i) => ({
    id: `CH-${i + 1}`,
    label: `Chapter ${["I", "II", "III"][i] || i + 1}`,
    heading: ins.title,
    body: ins.summary,
    pullQuote: ins.category === "turning_point" ? ins.honestCaveat : undefined,
    evidenceIdsUsed: ins.evidenceIds,
  }));

  if (chapters.length === 0) {
    chapters.push({
      id: "CH-1",
      label: "Chapter I",
      heading: "A quiet public snapshot",
      body: `With ${filtered.excludedPrivateEvidenceIds.length} private item(s) excluded, there are currently few public entries to narrate. Add or unmark public reflections to expand your shareable story.`,
      evidenceIdsUsed: [],
    });
  }

  return auditAndSanitizeStory(
    {
      generatedAt: new Date().toISOString(),
      engine: "demo",
      tone: params.tone,
      title: `${params.owner} · ${params.year} Year in Review`,
      subtitle: `A ${params.tone.replace("_", " ")} reflection composed strictly from ${filtered.publicEvidence.length} public artifacts.`,
      openingNote: `${filtered.excludedPrivateEvidenceIds.length} private artifact(s) and ${filtered.excludedPrivateInsightIds.length} private insight(s) were withheld before composition. (Demo Mode — connect Gemini for richer literary prose.)`,
      chapters,
      closingReflection: `Heading into ${params.year + 1}: keep what gave real energy, drop what drained silently, and stay honest about what's still unknown.`,
    },
    filtered
  );
}
