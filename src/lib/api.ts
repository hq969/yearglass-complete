import type {
  AIStatus,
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
} from "../types";

async function apiRequest<T>(
  path: string,
  body?: Record<string, unknown>,
  apiKey?: string
): Promise<T> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (apiKey?.trim()) {
    headers["x-gemini-api-key"] = apiKey.trim();
  }
  const res = await fetch(path, {
    method: body ? "POST" : "GET",
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export function fetchAIStatus(): Promise<AIStatus> {
  return apiRequest<AIStatus>("/api/status");
}

export function runYearAnalysis(params: {
  mode: WorkspaceMode;
  owner: string;
  year: number;
  statedGoals: string[];
  evidence: EvidenceItem[];
  apiKey?: string;
  model?: string;
}): Promise<YearAnalysis> {
  return apiRequest<YearAnalysis>(
    "/api/analyze",
    {
      mode: params.mode,
      owner: params.owner,
      year: params.year,
      statedGoals: params.statedGoals,
      evidence: params.evidence,
      model: params.model,
    },
    params.apiKey
  );
}

export function askYearQuestion(params: {
  mode: WorkspaceMode;
  owner: string;
  question: string;
  evidence: EvidenceItem[];
  insights: Insight[];
  history: ChatMessage[];
  apiKey?: string;
  model?: string;
}): Promise<Omit<ChatMessage, "id" | "role" | "timestamp">> {
  return apiRequest(
    "/api/ask",
    {
      mode: params.mode,
      owner: params.owner,
      question: params.question,
      evidence: params.evidence,
      insights: params.insights,
      history: params.history,
      model: params.model,
    },
    params.apiKey
  );
}

export function submitInsightChallenge(params: {
  mode: WorkspaceMode;
  insight: Insight;
  userChallenge: string;
  evidence: EvidenceItem[];
  apiKey?: string;
  model?: string;
}): Promise<{
  revisedTitle: string;
  revisedSummary: string;
  revisedCaveat: string;
  revisedConfidence: ConfidenceLevel;
  aiResponse: string;
}> {
  return apiRequest(
    "/api/challenge",
    {
      mode: params.mode,
      insight: params.insight,
      userChallenge: params.userChallenge,
      evidence: params.evidence,
      model: params.model,
    },
    params.apiKey
  );
}

export function generateYearPlan(params: {
  mode: WorkspaceMode;
  owner: string;
  yearAhead: number;
  insights: Insight[];
  apiKey?: string;
  model?: string;
}): Promise<YearPlan> {
  return apiRequest<YearPlan>(
    "/api/plan",
    {
      mode: params.mode,
      owner: params.owner,
      yearAhead: params.yearAhead,
      insights: params.insights,
      model: params.model,
    },
    params.apiKey
  );
}

export function generateYearStory(params: {
  mode: WorkspaceMode;
  owner: string;
  year: number;
  tone: StoryTone;
  evidence: EvidenceItem[];
  insights: Insight[];
  privacyRules: PrivacyRules;
  apiKey?: string;
  model?: string;
}): Promise<YearStory> {
  return apiRequest<YearStory>(
    "/api/story",
    {
      mode: params.mode,
      owner: params.owner,
      year: params.year,
      tone: params.tone,
      evidence: params.evidence,
      insights: params.insights,
      privacyRules: params.privacyRules,
      model: params.model,
    },
    params.apiKey
  );
}
