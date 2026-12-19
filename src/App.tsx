import React, { useEffect, useMemo, useState } from "react";
import { AlertCircle, X } from "lucide-react";
import type {
  AIStatus,
  AppView,
  ChatMessage,
  EvidenceItem,
  Insight,
  PrivacyRules,
  StoryTone,
  WorkspaceMode,
  YearAnalysis,
  YearPlan,
  YearStory,
} from "./types";
import { getSampleDataset } from "./data/samples";
import {
  askYearQuestion,
  fetchAIStatus,
  generateYearPlan,
  generateYearStory,
  runYearAnalysis,
  submitInsightChallenge,
} from "./lib/api";
import { Sidebar } from "./components/Sidebar";
import { EvidenceDrawer } from "./components/EvidenceDrawer";
import { SettingsModal } from "./components/SettingsModal";
import { OverviewView } from "./components/OverviewView";
import { SourcesView } from "./components/SourcesView";
import { ReflectionsView } from "./components/ReflectionsView";
import { AskView } from "./components/AskView";
import { PlanStoryView } from "./components/PlanStoryView";

interface WorkspaceState {
  meta: ReturnType<typeof getSampleDataset>["meta"];
  evidence: EvidenceItem[];
  analysis: YearAnalysis;
  plan: YearPlan;
  story: YearStory;
  privacyRules: PrivacyRules;
  chat: ChatMessage[];
}

const STORAGE_PREFIX = "yearglass_v1_";

function loadWorkspace(mode: WorkspaceMode): WorkspaceState {
  try {
    const raw = localStorage.getItem(`${STORAGE_PREFIX}${mode}`);
    if (raw) {
      const parsed = JSON.parse(raw) as WorkspaceState;
      if (parsed?.evidence && parsed?.analysis && parsed?.plan && parsed?.story) {
        return parsed;
      }
    }
  } catch {
    // ignore corrupt cache
  }
  const sample = getSampleDataset(mode);
  return { ...sample, chat: [] };
}

export default function App() {
  const [mode, setMode] = useState<WorkspaceMode>("personal");
  const [workspaces, setWorkspaces] = useState<Record<WorkspaceMode, WorkspaceState>>(() => ({
    personal: loadWorkspace("personal"),
    team: loadWorkspace("team"),
  }));

  const [activeView, setActiveView] = useState<AppView>("overview");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [inspectId, setInspectId] = useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);

  // API Key kept in sessionStorage only — never written to server disk or logs
  const [apiKey, setApiKey] = useState<string>(() =>
    sessionStorage.getItem("yearglass_gemini_key") || ""
  );
  const [model, setModel] = useState<string>(() =>
    localStorage.getItem("yearglass_gemini_model") || "gemini-4-hydrogen"
  );
  const [aiStatus, setAiStatus] = useState<AIStatus>({
    hasServerKey: false,
    defaultModel: "gemini-4-hydrogen",
    privacyGuarantee: "",
  });

  // Loading & error states
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isThinking, setIsThinking] = useState(false);
  const [isGeneratingPlan, setIsGeneratingPlan] = useState(false);
  const [isGeneratingStory, setIsGeneratingStory] = useState(false);
  const [toastError, setToastError] = useState<string | null>(null);

  const ws = workspaces[mode];
  const isLiveAI = Boolean(apiKey.trim() || aiStatus.hasServerKey);

  useEffect(() => {
    fetchAIStatus()
      .then((s) => {
        setAiStatus(s);
        if (!localStorage.getItem("yearglass_gemini_model") && s.defaultModel) {
          setModel(s.defaultModel);
        }
      })
      .catch(() => {
        // server might still be starting
      });
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(`${STORAGE_PREFIX}${mode}`, JSON.stringify(ws));
    } catch {
      // ignore storage quota errors
    }
  }, [mode, ws]);

  const updateCurrent = (updater: (prev: WorkspaceState) => WorkspaceState) => {
    setWorkspaces((prev) => ({
      ...prev,
      [mode]: updater(prev[mode]),
    }));
  };

  const handleSaveApiKey = (k: string) => {
    setApiKey(k);
    if (k) sessionStorage.setItem("yearglass_gemini_key", k);
    else sessionStorage.removeItem("yearglass_gemini_key");
  };

  const handleSaveModel = (m: string) => {
    setModel(m);
    localStorage.setItem("yearglass_gemini_model", m);
  };

  const handleResetSample = () => {
    const fresh = { ...getSampleDataset(mode), chat: [] };
    updateCurrent(() => fresh);
    setInspectId(null);
  };

  const showError = (err: unknown) => {
    const msg = err instanceof Error ? err.message : "Something went wrong.";
    setToastError(msg);
  };

  const inspectedItem = useMemo(
    () => ws.evidence.find((e) => e.id === inspectId) ?? null,
    [ws.evidence, inspectId]
  );

  // Actions
  const handleToggleEvidencePrivacy = (id: string) => {
    updateCurrent((prev) => ({
      ...prev,
      evidence: prev.evidence.map((e) =>
        e.id === id ? { ...e, isPrivate: !e.isPrivate } : e
      ),
    }));
  };

  const handleDeleteEvidence = (id: string) => {
    updateCurrent((prev) => ({
      ...prev,
      evidence: prev.evidence.filter((e) => e.id !== id),
    }));
    if (inspectId === id) setInspectId(null);
  };

  const handleAddEvidence = (items: EvidenceItem[]) => {
    updateCurrent((prev) => ({
      ...prev,
      evidence: [...prev.evidence, ...items],
    }));
  };

  const handleUpdatePrivacyRules = (privacyRules: PrivacyRules) => {
    updateCurrent((prev) => ({ ...prev, privacyRules }));
  };

  const handleReanalyze = async () => {
    setIsAnalyzing(true);
    setToastError(null);
    try {
      const analysis = await runYearAnalysis({
        mode,
        owner: ws.meta.owner,
        year: ws.meta.year,
        statedGoals: ws.meta.statedGoals,
        evidence: ws.evidence,
        apiKey,
        model,
      });
      updateCurrent((prev) => ({ ...prev, analysis }));
    } catch (err) {
      showError(err);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleAsk = async (question: string) => {
    const userMsg: ChatMessage = {
      id: `MSG-${Date.now()}`,
      role: "user",
      content: question,
      timestamp: new Date().toISOString(),
    };
    const historySnapshot = [...ws.chat, userMsg];
    updateCurrent((prev) => ({ ...prev, chat: historySnapshot }));
    setIsThinking(true);
    setToastError(null);

    try {
      const answer = await askYearQuestion({
        mode,
        owner: ws.meta.owner,
        question,
        evidence: ws.evidence,
        insights: ws.analysis.insights,
        history: historySnapshot,
        apiKey,
        model,
      });
      const aiMsg: ChatMessage = {
        id: `MSG-${Date.now() + 1}`,
        role: "assistant",
        timestamp: new Date().toISOString(),
        ...answer,
      };
      updateCurrent((prev) => ({ ...prev, chat: [...prev.chat, aiMsg] }));
    } catch (err) {
      showError(err);
    } finally {
      setIsThinking(false);
    }
  };

  const handleQuickAsk = (prompt: string) => {
    setActiveView("ask");
    void handleAsk(prompt);
  };

  const handleChallengeInsight = async (insight: Insight, userChallenge: string) => {
    setToastError(null);
    try {
      const revised = await submitInsightChallenge({
        mode,
        insight,
        userChallenge,
        evidence: ws.evidence,
        apiKey,
        model,
      });

      updateCurrent((prev) => ({
        ...prev,
        analysis: {
          ...prev.analysis,
          insights: prev.analysis.insights.map((it) => {
            if (it.id !== insight.id) return it;
            return {
              ...it,
              title: revised.revisedTitle,
              summary: revised.revisedSummary,
              honestCaveat: revised.revisedCaveat,
              confidence: revised.revisedConfidence,
              status: "reshaped",
              revisions: [
                ...it.revisions,
                {
                  id: `REV-${Date.now()}`,
                  timestamp: new Date().toISOString(),
                  userChallenge,
                  previousTitle: it.title,
                  previousSummary: it.summary,
                  previousConfidence: it.confidence,
                  aiResponse: revised.aiResponse,
                },
              ],
            };
          }),
        },
      }));
    } catch (err) {
      showError(err);
    }
  };

  const handleUpdateInsightStatus = (id: string, status: Insight["status"]) => {
    updateCurrent((prev) => ({
      ...prev,
      analysis: {
        ...prev.analysis,
        insights: prev.analysis.insights.map((i) => (i.id === id ? { ...i, status } : i)),
      },
    }));
  };

  const handleToggleInsightPrivacy = (id: string) => {
    updateCurrent((prev) => ({
      ...prev,
      analysis: {
        ...prev.analysis,
        insights: prev.analysis.insights.map((i) =>
          i.id === id ? { ...i, isPrivate: !i.isPrivate } : i
        ),
      },
    }));
  };

  const handleRegeneratePlan = async () => {
    setIsGeneratingPlan(true);
    setToastError(null);
    try {
      const plan = await generateYearPlan({
        mode,
        owner: ws.meta.owner,
        yearAhead: ws.meta.year + 1,
        insights: ws.analysis.insights,
        apiKey,
        model,
      });
      updateCurrent((prev) => ({ ...prev, plan }));
    } catch (err) {
      showError(err);
    } finally {
      setIsGeneratingPlan(false);
    }
  };

  const handleRegenerateStory = async (tone: StoryTone) => {
    setIsGeneratingStory(true);
    setToastError(null);
    try {
      const story = await generateYearStory({
        mode,
        owner: ws.meta.owner,
        year: ws.meta.year,
        tone,
        evidence: ws.evidence,
        insights: ws.analysis.insights,
        privacyRules: ws.privacyRules,
        apiKey,
        model,
      });
      updateCurrent((prev) => ({ ...prev, story }));
    } catch (err) {
      showError(err);
    } finally {
      setIsGeneratingStory(false);
    }
  };

  const privateCount = ws.evidence.filter((e) => e.isPrivate).length;
  const activeInsights = ws.analysis.insights.filter((i) => i.status !== "dismissed");
  const thinCount = activeInsights.filter((i) => i.confidence === "thin").length;

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[#FAF8F4] text-[#1C1917]">
      <Sidebar
        activeView={activeView}
        onSelectView={setActiveView}
        mode={mode}
        onSwitchMode={setMode}
        owner={ws.meta.owner}
        year={ws.meta.year}
        evidenceCount={ws.evidence.length}
        privateCount={privateCount}
        insightCount={activeInsights.length}
        thinCount={thinCount}
        isLiveAI={isLiveAI}
        activeModel={model}
        onOpenSettings={() => setSettingsOpen(true)}
        mobileOpen={mobileMenuOpen}
        setMobileOpen={setMobileMenuOpen}
      />

      <main className="flex-1 min-w-0 px-4 sm:px-8 lg:px-12 py-6 lg:py-9 max-w-[1260px]">
        {toastError && (
          <div className="no-print mb-5 flex items-center justify-between gap-3 rounded-xl border border-[#F3C5BA] bg-[#FDECE8] px-4 py-3 text-xs text-[#8A2E1B]">
            <span className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0" />
              {toastError}
            </span>
            <button onClick={() => setToastError(null)}>
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {activeView === "overview" && (
          <OverviewView
            owner={ws.meta.owner}
            year={ws.meta.year}
            roleLabel={ws.meta.roleLabel}
            evidence={ws.evidence}
            analysis={ws.analysis}
            isAnalyzing={isAnalyzing}
            onReanalyze={() => void handleReanalyze()}
            onNavigate={setActiveView}
            onInspectEvidence={setInspectId}
            onQuickAsk={handleQuickAsk}
          />
        )}

        {activeView === "sources" && (
          <SourcesView
            evidence={ws.evidence}
            onAddEvidence={handleAddEvidence}
            onTogglePrivacy={handleToggleEvidencePrivacy}
            onDeleteEvidence={handleDeleteEvidence}
            onInspectEvidence={setInspectId}
            privacyRules={ws.privacyRules}
            onUpdatePrivacyRules={handleUpdatePrivacyRules}
            onTriggerAnalyze={() => void handleReanalyze()}
            isAnalyzing={isAnalyzing}
          />
        )}

        {activeView === "reflections" && (
          <ReflectionsView
            analysis={ws.analysis}
            onInspectEvidence={setInspectId}
            onChallengeInsight={handleChallengeInsight}
            onUpdateInsightStatus={handleUpdateInsightStatus}
            onToggleInsightPrivacy={handleToggleInsightPrivacy}
            onReanalyze={() => void handleReanalyze()}
            isAnalyzing={isAnalyzing}
          />
        )}

        {activeView === "ask" && (
          <AskView
            mode={mode}
            owner={ws.meta.owner}
            year={ws.meta.year}
            messages={ws.chat}
            isThinking={isThinking}
            onSendMessage={handleAsk}
            onInspectEvidence={setInspectId}
          />
        )}

        {activeView === "plan_story" && (
          <PlanStoryView
            owner={ws.meta.owner}
            year={ws.meta.year}
            evidence={ws.evidence}
            insights={ws.analysis.insights}
            privacyRules={ws.privacyRules}
            plan={ws.plan}
            story={ws.story}
            isGeneratingPlan={isGeneratingPlan}
            isGeneratingStory={isGeneratingStory}
            onRegeneratePlan={handleRegeneratePlan}
            onUpdatePlan={(plan) => updateCurrent((prev) => ({ ...prev, plan }))}
            onRegenerateStory={handleRegenerateStory}
            onInspectEvidence={setInspectId}
          />
        )}
      </main>

      <EvidenceDrawer
        item={inspectedItem}
        onClose={() => setInspectId(null)}
        onTogglePrivacy={handleToggleEvidencePrivacy}
      />

      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        apiKey={apiKey}
        onSaveApiKey={handleSaveApiKey}
        model={model}
        onSaveModel={handleSaveModel}
        hasServerKey={aiStatus.hasServerKey}
        onResetSample={handleResetSample}
      />
    </div>
  );
}
