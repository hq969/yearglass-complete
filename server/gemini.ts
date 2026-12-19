import { GoogleGenAI } from "@google/genai";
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
import { auditAndSanitizeStory, filterPublicPayload } from "./privacy.js";

const DEFAULT_MODEL = process.env.GEMINI_MODEL || "gemini-4-hydrogen";
const FALLBACK_MODEL = "gemini-3.5-flash-lite";

function isTransientDemandError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return /503|service_unavailable|high demand|overloaded|timeout|aborted|429|rate limit|fetch failed|ECONNRESET|socket/i.test(msg);
}

async function runInteraction(params: {
  apiKey: string;
  model: string;
  systemInstruction: string;
  input: string;
  thinkingLevel: "low" | "medium";
}): Promise<{ text: string; modelUsed: string }> {
  const modelsToTry =
    params.model === FALLBACK_MODEL
      ? [params.model]
      : [params.model, FALLBACK_MODEL];

  let lastErr: unknown;
  for (let i = 0; i < modelsToTry.length; i++) {
    const activeModel = modelsToTry[i];
    const ai = new GoogleGenAI({
      apiKey: params.apiKey,
      httpOptions: {
        timeout: i === 0 && modelsToTry.length > 1 ? 8000 : 45000,
      },
    });
    try {
      const interaction = await ai.interactions.create({
        model: activeModel,
        system_instruction: params.systemInstruction,
        input: params.input,
        store: false,
        generation_config: { thinking_level: params.thinkingLevel },
      });
      return {
        text: interaction.output_text || "",
        modelUsed: activeModel,
      };
    } catch (err) {
      lastErr = err;
      if (i < modelsToTry.length - 1 && isTransientDemandError(err)) {
        console.warn(
          `[Yearglass] ${activeModel} unavailable (${err instanceof Error ? err.message : err}); failing over to ${modelsToTry[i + 1]}`
        );
        continue;
      }
      throw err;
    }
  }
  throw lastErr ?? new Error("Gemini interaction failed.");
}

function extractJsonObject<T>(rawText: string): T {
  const trimmed = rawText.trim();
  // Strip optional markdown code fences
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  try {
    return JSON.parse(candidate) as T;
  } catch {
    // Fallback: locate first '{' and last '}'
    const start = candidate.indexOf("{");
    const end = candidate.lastIndexOf("}");
    if (start >= 0 && end > start) {
      return JSON.parse(candidate.slice(start, end + 1)) as T;
    }
    throw new Error("Model response was not valid JSON.");
  }
}

function formatEvidenceForPrompt(evidence: EvidenceItem[]): string {
  if (evidence.length === 0) return "(No evidence items uploaded.)";
  return evidence
    .map((e) => {
      const m = e.metrics
        ? ` | metrics: ${JSON.stringify(e.metrics)}`
        : "";
      const priv = e.isPrivate ? " [PRIVATE]" : "";
      return `[${e.id}] (${e.date}, source=${e.sourceType}, file=${e.sourceName}${priv}) ${e.title}: ${e.content}${m}`;
    })
    .join("\n");
}

function createClient(apiKey: string) {
  return new GoogleGenAI({ apiKey });
}

export async function geminiAnalyzeYear(params: {
  apiKey: string;
  model?: string;
  mode: WorkspaceMode;
  owner: string;
  year: number;
  statedGoals: string[];
  evidence: EvidenceItem[];
}): Promise<YearAnalysis> {
  const model = params.model || DEFAULT_MODEL;
  const validIds = new Set(params.evidence.map((e) => e.id));

  const systemInstruction = `You are Yearglass, an exceptionally honest, psychologically perceptive, non-sycophantic year-in-review analyst for a ${params.mode === "team" ? "product/engineering team" : "person"}.
Your job is to turn raw multi-source evidence into candid, grounded reflection.
Rules:
1. NEVER flatter or invent facts. Every single insight MUST cite exact evidence IDs (e.g. "EV-006") that exist in the provided list.
2. Explicitly admit whenever evidence is thin, missing for specific months, or ambiguous. Do NOT smooth over gaps.
3. Look for:
   - "pattern": recurring loops across sources (e.g. meetings <-> takeout <-> energy)
   - "turning_point": concrete inflection moments with before/after evidence
   - "blind_spot": uncomfortable contradictions between stated goals, retrospective praise, and raw behavioral/calendar/spend data
   - "thin_evidence": explicit admission of missing months or unanswerable questions
4. Keep prose sharp, warm, editorial, and deeply specific — zero corporate jargon.
5. Output ONLY a single valid JSON object matching the schema requested.`;

  const prompt = `Analyze ${params.owner}'s ${params.year} (${params.mode} reflection).

Stated goals:
${params.statedGoals.map((g, i) => `${i + 1}. ${g}`).join("\n") || "(None specified)"}

Evidence Vault (${params.evidence.length} items):
${formatEvidenceForPrompt(params.evidence)}

Return ONLY valid JSON with this exact shape:
{
  "headline": "Sharp 1-sentence thesis capturing the truth of the year",
  "executiveSummary": "2-4 candid sentences tying together key patterns, turning points, and blind spots",
  "honestyReport": {
    "overallScore": "High" | "Moderate" | "Low",
    "summary": "Plain admission of coverage strengths and blind spots",
    "missingMonths": [8],
    "underrepresentedSources": ["activity"],
    "unanswerableQuestions": ["Specific question the data cannot answer yet"],
    "contradictionsFound": ["Specific contradiction citing EV-xxx IDs"]
  },
  "insights": [
    {
      "id": "INS-01",
      "category": "pattern" | "turning_point" | "blind_spot" | "thin_evidence",
      "title": "Concise punchy insight title",
      "summary": "Specific, evidence-grounded explanation citing exact dates/numbers/events",
      "honestCaveat": "Plain admission of limitations, confounders, or alternative explanations",
      "confidence": "strong" | "moderate" | "thin",
      "evidenceIds": ["EV-001", "EV-002"],
      "monthsCovered": [1, 3],
      "impactScore": 8,
      "isPrivate": false
    }
  ]
}
Include 5 to 8 insights spanning patterns, turning_points, blind_spots, and at least one thin_evidence insight.`;

  const { text: raw, modelUsed } = await runInteraction({
    apiKey: params.apiKey,
    model,
    systemInstruction,
    input: prompt,
    thinkingLevel: "medium",
  });
  const parsed = extractJsonObject<{
    headline: string;
    executiveSummary: string;
    honestyReport: YearAnalysis["honestyReport"];
    insights: Array<Partial<Insight>>;
  }>(raw);

  const sanitizedInsights: Insight[] = (parsed.insights || []).map((ins, i) => {
    const evIds = (ins.evidenceIds || []).filter((id) => validIds.has(id));
    const allPrivate =
      evIds.length > 0 &&
      evIds.every((id) => params.evidence.find((e) => e.id === id)?.isPrivate);
    return {
      id: ins.id || `INS-${String(i + 1).padStart(2, "0")}`,
      category: ins.category || "pattern",
      title: ins.title || "Untitled reflection",
      summary: ins.summary || "",
      honestCaveat: ins.honestCaveat || "Evidence boundaries were not further detailed.",
      confidence: ins.confidence || (evIds.length >= 3 ? "strong" : evIds.length >= 2 ? "moderate" : "thin"),
      evidenceIds: evIds,
      monthsCovered: Array.isArray(ins.monthsCovered) ? ins.monthsCovered : [],
      impactScore: typeof ins.impactScore === "number" ? ins.impactScore : 7,
      status: "active",
      isPrivate: Boolean(ins.isPrivate || allPrivate),
      revisions: [],
    };
  });

  return {
    generatedAt: new Date().toISOString(),
    engine: "gemini",
    modelUsed,
    headline: parsed.headline,
    executiveSummary: parsed.executiveSummary,
    honestyReport: {
      overallScore: parsed.honestyReport?.overallScore || "Moderate",
      summary: parsed.honestyReport?.summary || "",
      missingMonths: parsed.honestyReport?.missingMonths || [],
      underrepresentedSources: parsed.honestyReport?.underrepresentedSources || [],
      unanswerableQuestions: parsed.honestyReport?.unanswerableQuestions || [],
      contradictionsFound: parsed.honestyReport?.contradictionsFound || [],
    },
    insights: sanitizedInsights,
  };
}

export async function geminiAskYear(params: {
  apiKey: string;
  model?: string;
  mode: WorkspaceMode;
  owner: string;
  question: string;
  evidence: EvidenceItem[];
  insights: Insight[];
  history: ChatMessage[];
}): Promise<Omit<ChatMessage, "id" | "role" | "timestamp">> {
  const model = params.model || DEFAULT_MODEL;
  const validIds = new Set(params.evidence.map((e) => e.id));

  const systemInstruction = `You are Yearglass, a candid, empathetic, evidence-first reflection partner for ${params.owner} (${params.mode} mode).
Answer questions directly and honestly using ONLY the provided evidence and existing insights.
- Cite exact evidence IDs inline (e.g. [EV-006]).
- Always include a plain "gapsNote" admitting what is missing, uncertain, or confounded (e.g. private notes, missing months).
- If the user pushes back or corrects an assumption, acknowledge the new lens graciously and update your reasoning instead of defending the old claim.
- Output ONLY valid JSON.`;

  const recentHistory = params.history
    .slice(-6)
    .map((m) => `${m.role.toUpperCase()}: ${m.content}`)
    .join("\n");

  const insightDigest = params.insights
    .filter((i) => i.status !== "dismissed")
    .map((i) => `[${i.id}] (${i.category}, ${i.confidence}, status=${i.status}): ${i.title} — ${i.summary}`)
    .join("\n");

  const prompt = `Current Insights:
${insightDigest}

Evidence Vault:
${formatEvidenceForPrompt(params.evidence)}

Recent Conversation:
${recentHistory || "(Start of conversation)"}

User's Question:
"${params.question}"

Return ONLY valid JSON:
{
  "content": "Direct, well-structured candid answer citing [EV-xxx] inline where relevant (2-4 crisp paragraphs or concise bullets).",
  "evidenceIds": ["EV-006", "EV-007"],
  "confidence": "strong" | "moderate" | "thin",
  "gapsNote": "Plain admission of missing data, confounders, or small sample caveats.",
  "followUpSuggestions": ["Short insightful follow-up question 1", "Short follow-up question 2"]
}`;

  const { text: rawAsk } = await runInteraction({
    apiKey: params.apiKey,
    model,
    systemInstruction,
    input: prompt,
    thinkingLevel: "low",
  });

  const parsed = extractJsonObject<{
    content: string;
    evidenceIds: string[];
    confidence: ConfidenceLevel;
    gapsNote: string;
    followUpSuggestions?: string[];
  }>(rawAsk);

  return {
    content: parsed.content,
    evidenceIds: (parsed.evidenceIds || []).filter((id) => validIds.has(id)),
    confidence: parsed.confidence || "moderate",
    gapsNote: parsed.gapsNote || "Limited to the artifacts currently uploaded in your Evidence Vault.",
    followUpSuggestions: (parsed.followUpSuggestions || []).slice(0, 3),
    engine: "gemini",
  };
}

export async function geminiChallengeInsight(params: {
  apiKey: string;
  model?: string;
  mode: WorkspaceMode;
  insight: Insight;
  userChallenge: string;
  evidence: EvidenceItem[];
}): Promise<{
  revisedTitle: string;
  revisedSummary: string;
  revisedCaveat: string;
  revisedConfidence: ConfidenceLevel;
  aiResponse: string;
}> {
  const model = params.model || DEFAULT_MODEL;

  const citedEvidence = params.evidence.filter((e) =>
    params.insight.evidenceIds.includes(e.id)
  );

  const prompt = `A user (${params.mode} mode) is challenging or adding missing context to one of your year-in-review insights.

Original Insight [${params.insight.id}] (${params.insight.category}, confidence=${params.insight.confidence}):
Title: ${params.insight.title}
Summary: ${params.insight.summary}
Caveat: ${params.insight.honestCaveat}

Cited Evidence:
${formatEvidenceForPrompt(citedEvidence)}

User's Challenge / New Context:
"${params.userChallenge}"

Re-evaluate honestly. Do NOT be defensive and do NOT capitulate blindly if the evidence still partially holds — integrate the user's lived context with the recorded evidence. Preserve honest nuance.

Return ONLY valid JSON:
{
  "revisedTitle": "Updated insight title incorporating the corrected framing",
  "revisedSummary": "Updated insight summary honoring both the evidence and the user's added context",
  "revisedCaveat": "Updated caveat noting what remains uncertain or context-dependent",
  "revisedConfidence": "strong" | "moderate" | "thin",
  "aiResponse": "1-2 concise sentences explaining how your conclusion shifted and why."
}`;

  const { text: rawChallenge } = await runInteraction({
    apiKey: params.apiKey,
    model,
    systemInstruction:
      "You are Yearglass. You welcome user pushback and revise conclusions intellectually honestly.",
    input: prompt,
    thinkingLevel: "low",
  });

  return extractJsonObject(rawChallenge);
}

export async function geminiGeneratePlan(params: {
  apiKey: string;
  model?: string;
  mode: WorkspaceMode;
  owner: string;
  yearAhead: number;
  insights: Insight[];
}): Promise<YearPlan> {
  const model = params.model || DEFAULT_MODEL;
  const activeInsights = params.insights.filter((i) => i.status !== "dismissed");
  const validInsightIds = new Set(activeInsights.map((i) => i.id));

  const insightBlock = activeInsights
    .map(
      (i) =>
        `[${i.id}] (${i.category}, ${i.confidence}, status=${i.status}): ${i.title}\n  ${i.summary}\n  Caveat: ${i.honestCaveat}`
    )
    .join("\n\n");

  const prompt = `Turn ${params.owner}'s verified and reshaped reflections (${params.mode} mode) into a grounded, realistic, anti-overwhelm plan for ${params.yearAhead}.

Rules:
- NO inflated 20-goal wishlists. Produce 6–9 sharp, realistic items across buckets:
  "keep", "stop", "experiment", "warning_signal", "anti_goal".
- Every item MUST reference at least one linkedInsightId from the list below.
- Respect user-reshaped insights (status="reshaped") as authoritative.
- Return ONLY valid JSON.

Insights:
${insightBlock}

JSON shape:
{
  "theme": "Concise 1-sentence strategic theme for ${params.yearAhead}",
  "realismNote": "Plain 1-2 sentence explanation of why this plan fits real-world constraints",
  "items": [
    {
      "id": "PL-01",
      "bucket": "keep" | "stop" | "experiment" | "warning_signal" | "anti_goal",
      "title": "Concrete, small, actionable commitment",
      "rationale": "Why this follows directly from last year's evidence",
      "quarter": "Q1" | "Q2" | "Q3" | "Q4" | "Ongoing",
      "effort": "Low" | "Medium" | "High",
      "successSignal": "Observable check that shows it's working",
      "linkedInsightIds": ["INS-01"]
    }
  ]
}`;

  const { text: rawPlan } = await runInteraction({
    apiKey: params.apiKey,
    model,
    systemInstruction:
      "You are Yearglass, a pragmatic strategist crafting humane, evidence-backed plans.",
    input: prompt,
    thinkingLevel: "medium",
  });

  const parsed = extractJsonObject<{
    theme: string;
    realismNote: string;
    items: YearPlan["items"];
  }>(rawPlan);

  return {
    generatedAt: new Date().toISOString(),
    engine: "gemini",
    theme: parsed.theme,
    realismNote: parsed.realismNote,
    items: (parsed.items || []).map((item, idx) => ({
      ...item,
      id: item.id || `PL-${String(idx + 1).padStart(2, "0")}`,
      linkedInsightIds: (item.linkedInsightIds || []).filter((id) =>
        validInsightIds.has(id)
      ),
    })),
  };
}

export async function geminiGenerateStory(params: {
  apiKey: string;
  model?: string;
  mode: WorkspaceMode;
  owner: string;
  year: number;
  tone: StoryTone;
  evidence: EvidenceItem[];
  insights: Insight[];
  privacyRules: PrivacyRules;
}): Promise<YearStory> {
  const model = params.model || DEFAULT_MODEL;

  // STRICT SERVER-SIDE PRIVACY GATE: private evidence/insights/keywords never enter Gemini prompt!
  const filtered = filterPublicPayload(
    params.evidence,
    params.insights,
    params.privacyRules
  );

  const toneGuide: Record<StoryTone, string> = {
    candid: "Honest, reflective, warm editorial essay — admits stumbles alongside wins.",
    minimal: "Crisp, spare, restrained prose with sharp numbers and short paragraphs.",
    team_brief: "Clear, grounded executive/all-hands retrospective balancing craft pride and real risks.",
    public_post: "Shareable LinkedIn/newsletter style narrative — human, humble, zero oversharing.",
  };

  const prompt = `Write a shareable ${params.year} Year-in-Review story for ${params.owner} (${params.mode} mode).
Tone: ${params.tone} — ${toneGuide[params.tone]}

IMPORTANT PRIVACY CONTRACT:
Only the public, sanitized items below are provided. Never speculate about hidden or private context, never invent missing months, and never reveal anything marked [redacted].

Public Insights:
${filtered.publicInsights.map((i) => `[${i.id}] (${i.category}): ${i.title} — ${i.summary}`).join("\n") || "(None)"}

Public Evidence (${filtered.publicEvidence.length} items):
${formatEvidenceForPrompt(filtered.publicEvidence)}

Return ONLY valid JSON:
{
  "title": "Editorial headline for the year-in-review story",
  "subtitle": "1-sentence framing subtitle",
  "openingNote": "Short transparent note explaining what public evidence grounds this story (do not reveal private details)",
  "chapters": [
    {
      "id": "CH-1",
      "label": "Chapter I · ...",
      "heading": "Memorable chapter title",
      "body": "Compelling 2-4 sentence narrative grounded in the public evidence",
      "pullQuote": "Optional memorable line",
      "statLabel": "Optional short label",
      "statValue": "Optional concise value",
      "evidenceIdsUsed": ["EV-001"]
    }
  ],
  "closingReflection": "Resonant 1-sentence closing line looking toward ${params.year + 1}"
}`;

  const { text: rawStory } = await runInteraction({
    apiKey: params.apiKey,
    model,
    systemInstruction:
      "You are an editorial storyteller at a literary annual review magazine. Never fabricate metrics.",
    input: prompt,
    thinkingLevel: "medium",
  });

  const parsed = extractJsonObject<{
    title: string;
    subtitle: string;
    openingNote: string;
    chapters: YearStory["chapters"];
    closingReflection: string;
  }>(rawStory);

  return auditAndSanitizeStory(
    {
      generatedAt: new Date().toISOString(),
      engine: "gemini",
      tone: params.tone,
      title: parsed.title,
      subtitle: parsed.subtitle,
      openingNote:
        parsed.openingNote ||
        `${filtered.excludedPrivateEvidenceIds.length} private artifact(s) withheld prior to story generation.`,
      chapters: parsed.chapters || [],
      closingReflection: parsed.closingReflection || "",
    },
    filtered
  );
}
