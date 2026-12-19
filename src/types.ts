export type WorkspaceMode = "personal" | "team";

export type SourceType =
  | "journal"
  | "calendar"
  | "expense"
  | "activity"
  | "project_log"
  | "retrospective";

export type ConfidenceLevel = "strong" | "moderate" | "thin";

export type InsightCategory =
  | "pattern"
  | "turning_point"
  | "blind_spot"
  | "thin_evidence";

export type InsightStatus = "active" | "accepted" | "reshaped" | "dismissed";

export interface EvidenceItem {
  id: string; // e.g., EV-001
  sourceType: SourceType;
  sourceName: string; // filename or origin
  date: string; // YYYY-MM-DD
  month: number; // 1..12
  title: string;
  content: string;
  tags: string[];
  isPrivate: boolean;
  /** Optional numeric signals extracted from CSV / ICS / journal metadata */
  metrics?: {
    energy?: number; // 1..10
    meetingHours?: number;
    amount?: number; // spend ($)
    category?: string;
    durationHours?: number;
    mood?: string;
    sentiment?: "positive" | "mixed" | "drained";
  };
}

export interface InsightRevision {
  id: string;
  timestamp: string;
  userChallenge: string;
  previousTitle: string;
  previousSummary: string;
  previousConfidence: ConfidenceLevel;
  aiResponse: string;
}

export interface Insight {
  id: string; // e.g., INS-01
  category: InsightCategory;
  title: string;
  summary: string;
  honestCaveat: string; // Plain admission of limits / missing evidence / alternative explanation
  confidence: ConfidenceLevel;
  evidenceIds: string[];
  monthsCovered: number[];
  impactScore?: number; // 1..10 salience
  status: InsightStatus;
  isPrivate: boolean;
  revisions: InsightRevision[];
}

export interface HonestyReport {
  overallScore: "High" | "Moderate" | "Low";
  summary: string;
  missingMonths: number[];
  underrepresentedSources: SourceType[];
  unanswerableQuestions: string[];
  contradictionsFound: string[];
}

export interface YearAnalysis {
  generatedAt: string;
  engine: "gemini" | "demo";
  modelUsed: string;
  headline: string;
  executiveSummary: string;
  honestyReport: HonestyReport;
  insights: Insight[];
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: string;
  evidenceIds?: string[];
  confidence?: ConfidenceLevel;
  gapsNote?: string;
  followUpSuggestions?: string[];
  engine?: "gemini" | "demo";
  relatedInsightId?: string;
}

export type PlanBucket =
  | "keep"
  | "stop"
  | "experiment"
  | "anti_goal"
  | "warning_signal";

export interface PlanItem {
  id: string;
  bucket: PlanBucket;
  title: string;
  rationale: string;
  quarter?: "Q1" | "Q2" | "Q3" | "Q4" | "Ongoing";
  effort: "Low" | "Medium" | "High";
  successSignal: string;
  linkedInsightIds: string[];
  isUserEdited?: boolean;
}

export interface YearPlan {
  generatedAt: string;
  engine: "gemini" | "demo";
  theme: string;
  realismNote: string;
  items: PlanItem[];
}

export type StoryTone = "candid" | "minimal" | "team_brief" | "public_post";

export interface StoryChapter {
  id: string;
  label: string;
  heading: string;
  body: string;
  pullQuote?: string;
  statLabel?: string;
  statValue?: string;
  evidenceIdsUsed: string[];
}

export interface PrivacyAudit {
  excludedPrivateEvidenceIds: string[];
  excludedPrivateInsightIds: string[];
  redactedKeywordHits: Array<{ keyword: string; count: number; location: string }>;
  leaksDetected: string[];
  safeToShare: boolean;
  checkedAt: string;
}

export interface YearStory {
  generatedAt: string;
  engine: "gemini" | "demo";
  tone: StoryTone;
  title: string;
  subtitle: string;
  openingNote: string;
  chapters: StoryChapter[];
  closingReflection: string;
  privacyAudit: PrivacyAudit;
}

export interface PrivacyRules {
  blockedKeywords: string[];
  privateDateRanges: Array<{ start: string; end: string; label: string }>;
}

export interface AIStatus {
  hasServerKey: boolean;
  defaultModel: string;
  privacyGuarantee: string;
}

export type AppView = "overview" | "sources" | "reflections" | "ask" | "plan_story";
