import React, { useRef, useState } from "react";
import {
  FileUp,
  Lock,
  LockOpen,
  Plus,
  Search,
  ShieldAlert,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import type { EvidenceItem, PrivacyRules, SourceType } from "../types";
import { smartParseUpload } from "../lib/parsers";
import { MONTH_LABELS, SOURCE_META } from "../lib/metrics";

interface SourcesViewProps {
  evidence: EvidenceItem[];
  onAddEvidence: (items: EvidenceItem[]) => void;
  onTogglePrivacy: (id: string) => void;
  onDeleteEvidence: (id: string) => void;
  onInspectEvidence: (id: string) => void;
  privacyRules: PrivacyRules;
  onUpdatePrivacyRules: (rules: PrivacyRules) => void;
  onTriggerAnalyze: () => void;
  isAnalyzing: boolean;
}

export const SourcesView: React.FC<SourcesViewProps> = ({
  evidence,
  onAddEvidence,
  onTogglePrivacy,
  onDeleteEvidence,
  onInspectEvidence,
  privacyRules,
  onUpdatePrivacyRules,
  onTriggerAnalyze,
  isAnalyzing,
}) => {
  const fileRef = useRef<HTMLInputElement>(null);
  const [dragActive, setDragActive] = useState(false);
  const [search, setSearch] = useState("");
  const [sourceFilter, setSourceFilter] = useState<SourceType | "all">("all");
  const [privacyFilter, setPrivacyFilter] = useState<"all" | "public" | "private">("all");

  // Paste / quick add state
  const [showPaste, setShowPaste] = useState(false);
  const [pasteTitle, setPasteTitle] = useState("");
  const [pasteType, setPasteType] = useState<SourceType | "auto">("auto");
  const [pasteText, setPasteText] = useState("");
  const [pastePrivate, setPastePrivate] = useState(false);

  // Import status banner
  const [importNote, setImportNote] = useState<string | null>(null);

  // Keyword rule input
  const [newKeyword, setNewKeyword] = useState("");

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    let totalAdded: EvidenceItem[] = [];
    for (const file of Array.from(files)) {
      const text = await file.text();
      const parsed = smartParseUpload(
        file.name,
        text,
        "auto",
        evidence.length + totalAdded.length
      );
      totalAdded = [...totalAdded, ...parsed];
    }
    if (totalAdded.length > 0) {
      onAddEvidence(totalAdded);
      setImportNote(
        `Imported ${totalAdded.length} artifact(s) from ${files.length} file(s). Click "Re-run Analysis" to refresh insights.`
      );
    }
  };

  const handlePasteSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pasteText.trim()) return;
    const filename = pasteTitle.trim() || `pasted-${pasteType === "auto" ? "note" : pasteType}.md`;
    const parsed = smartParseUpload(filename, pasteText, pasteType, evidence.length).map((it) => ({
      ...it,
      isPrivate: pastePrivate || it.isPrivate,
    }));
    onAddEvidence(parsed);
    setPasteTitle("");
    setPasteText("");
    setPastePrivate(false);
    setShowPaste(false);
    setImportNote(`Added ${parsed.length} artifact(s) from your pasted entry.`);
  };

  const addKeyword = () => {
    const trimmed = newKeyword.trim();
    if (!trimmed) return;
    if (privacyRules.blockedKeywords.some((k) => k.toLowerCase() === trimmed.toLowerCase())) {
      setNewKeyword("");
      return;
    }
    onUpdatePrivacyRules({
      ...privacyRules,
      blockedKeywords: [...privacyRules.blockedKeywords, trimmed],
    });
    setNewKeyword("");
  };

  const removeKeyword = (kw: string) => {
    onUpdatePrivacyRules({
      ...privacyRules,
      blockedKeywords: privacyRules.blockedKeywords.filter((k) => k !== kw),
    });
  };

  const filtered = evidence.filter((e) => {
    if (sourceFilter !== "all" && e.sourceType !== sourceFilter) return false;
    if (privacyFilter === "public" && e.isPrivate) return false;
    if (privacyFilter === "private" && !e.isPrivate) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        e.id.toLowerCase().includes(q) ||
        e.title.toLowerCase().includes(q) ||
        e.content.toLowerCase().includes(q) ||
        e.sourceName.toLowerCase().includes(q) ||
        e.tags.some((t) => t.toLowerCase().includes(q))
      );
    }
    return true;
  });

  const privateCount = evidence.filter((e) => e.isPrivate).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-serif text-4xl text-[#1C1917]">Evidence Vault</h1>
          <p className="text-sm text-[#57534E] mt-1">
            Drop journals, calendar exports (<code className="font-mono text-xs">.ics</code>), expense or activity CSVs, project logs, or retrospectives. Mark anything private to keep it out of shared stories.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowPaste((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#D2C8B8] bg-white px-3.5 py-2 text-xs font-medium text-[#1C1917] hover:bg-[#F3EFE8]"
          >
            <Plus className="h-3.5 w-3.5" /> Paste Entry / CSV
          </button>
          <button
            onClick={onTriggerAnalyze}
            disabled={isAnalyzing}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#1F4E46] px-4 py-2 text-xs font-medium text-white hover:bg-[#173B35] disabled:opacity-60"
          >
            <Sparkles className="h-3.5 w-3.5" />
            {isAnalyzing ? "Analyzing…" : "Re-run Analysis"}
          </button>
        </div>
      </div>

      {/* Upload Dropzone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragActive(true);
        }}
        onDragLeave={() => setDragActive(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragActive(false);
          void handleFiles(e.dataTransfer.files);
        }}
        onClick={() => fileRef.current?.click()}
        className={`cursor-pointer rounded-2xl border-2 border-dashed p-7 text-center transition-colors ${
          dragActive
            ? "border-[#1F4E46] bg-[#E9F2F0]"
            : "border-[#D2C8B8] bg-white hover:border-[#1F4E46]/60 hover:bg-[#FAF8F4]"
        }`}
      >
        <input
          ref={fileRef}
          type="file"
          multiple
          accept=".md,.txt,.csv,.ics,.json,.log"
          className="hidden"
          onChange={(e) => void handleFiles(e.target.files)}
        />
        <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-[#F3EFE8] text-[#1F4E46] mb-3">
          <FileUp className="h-5 w-5" />
        </div>
        <div className="text-sm font-medium text-[#1C1917]">
          Drop your year’s files here, or click to browse
        </div>
        <div className="mt-1 text-xs text-[#8C857B]">
          Smart parsing for <span className="font-mono">.ics</span> calendars, <span className="font-mono">.csv</span> expenses/habits, <span className="font-mono">.md / .txt</span> journals & retros, and <span className="font-mono">.json</span> project logs
        </div>
      </div>

      {importNote && (
        <div className="flex items-center justify-between rounded-xl border border-[#C8DDD8] bg-[#E9F2F0] px-4 py-2.5 text-xs text-[#1F4E46]">
          <span>{importNote}</span>
          <button onClick={() => setImportNote(null)}>
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Quick Paste Form */}
      {showPaste && (
        <form
          onSubmit={handlePasteSubmit}
          className="rounded-2xl border border-[#E6DFD3] bg-white p-5 space-y-4 shadow-xs"
        >
          <div className="flex items-center justify-between">
            <h3 className="font-serif text-2xl text-[#1C1917]">Paste Notes, Logs, or CSV Rows</h3>
            <button
              type="button"
              onClick={() => setShowPaste(false)}
              className="rounded-lg p-1 text-[#8C857B] hover:bg-[#F3EFE8]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <input
              type="text"
              value={pasteTitle}
              onChange={(e) => setPasteTitle(e.target.value)}
              placeholder="Source name (e.g., aug-journal.md)"
              className="md:col-span-2 rounded-xl border border-[#D2C8B8] bg-[#FAF8F4] px-3 py-2 text-sm focus:outline-none focus:border-[#1F4E46]"
            />
            <select
              value={pasteType}
              onChange={(e) => setPasteType(e.target.value as SourceType | "auto")}
              className="rounded-xl border border-[#D2C8B8] bg-[#FAF8F4] px-3 py-2 text-sm focus:outline-none focus:border-[#1F4E46]"
            >
              <option value="auto">Auto-detect source type</option>
              <option value="journal">Journal Notes</option>
              <option value="calendar">Calendar Summary</option>
              <option value="expense">Expense CSV</option>
              <option value="activity">Activity / Habit Log</option>
              <option value="project_log">Project Log</option>
              <option value="retrospective">Retrospective</option>
            </select>
          </div>
          <textarea
            rows={5}
            value={pasteText}
            onChange={(e) => setPasteText(e.target.value)}
            placeholder="Example: 2026-08-14 — Took a quiet week off after Q2 shipping. Energy 8/10. Barely checked Slack and came back wanting to simplify our Q3 roadmap."
            className="w-full rounded-xl border border-[#D2C8B8] bg-[#FAF8F4] px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#1F4E46]"
          />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="inline-flex items-center gap-2 text-xs text-[#57534E] cursor-pointer">
              <input
                type="checkbox"
                checked={pastePrivate}
                onChange={(e) => setPastePrivate(e.target.checked)}
                className="rounded accent-[#9F1239]"
              />
              Mark as private (exclude from shareable story)
            </label>
            <button
              type="submit"
              className="rounded-xl bg-[#1F4E46] px-4 py-2 text-xs font-medium text-white hover:bg-[#173B35]"
            >
              Add to Vault
            </button>
          </div>
        </form>
      )}

      {/* Privacy Keyword Redaction Panel */}
      <section className="rounded-2xl border border-[#F3D1DA] bg-[#FDF2F4]/70 p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 text-[#9F1239]" />
            <h3 className="text-sm font-semibold text-[#1C1917]">
              Private Keyword Redaction Rules
            </h3>
          </div>
          <span className="font-mono text-[11px] text-[#9F1239]">
            {privateCount} artifact(s) marked private + {privacyRules.blockedKeywords.length} blocked terms
          </span>
        </div>
        <p className="text-xs text-[#57534E]">
          Any term listed below is automatically scrubbed before composing and after auditing your shareable Year-in-Review story.
        </p>
        <div className="flex flex-wrap gap-1.5 items-center">
          {privacyRules.blockedKeywords.map((kw) => (
            <span
              key={kw}
              className="inline-flex items-center gap-1 rounded-full bg-white border border-[#F3D1DA] px-2.5 py-1 text-xs font-mono text-[#9F1239]"
            >
              {kw}
              <button
                onClick={() => removeKeyword(kw)}
                className="hover:text-[#1C1917]"
                aria-label={`Remove keyword ${kw}`}
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          ))}
          <div className="flex items-center gap-1.5">
            <input
              type="text"
              value={newKeyword}
              onChange={(e) => setNewKeyword(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && addKeyword()}
              placeholder="Add blocked term…"
              className="rounded-full border border-[#F3D1DA] bg-white px-3 py-1 text-xs focus:outline-none focus:border-[#9F1239] w-40"
            />
            <button
              onClick={addKeyword}
              className="rounded-full bg-[#9F1239] px-3 py-1 text-xs font-medium text-white hover:bg-[#820F2E]"
            >
              Add
            </button>
          </div>
        </div>
      </section>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="h-4 w-4 text-[#8C857B] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search ID, title, tag, or excerpt…"
            className="w-full rounded-xl border border-[#E6DFD3] bg-white pl-9 pr-3 py-2 text-xs focus:outline-none focus:border-[#1F4E46]"
          />
        </div>
        <select
          value={sourceFilter}
          onChange={(e) => setSourceFilter(e.target.value as SourceType | "all")}
          className="rounded-xl border border-[#E6DFD3] bg-white px-3 py-2 text-xs focus:outline-none focus:border-[#1F4E46]"
        >
          <option value="all">All sources ({evidence.length})</option>
          {(Object.keys(SOURCE_META) as SourceType[]).map((st) => (
            <option key={st} value={st}>
              {SOURCE_META[st].label}
            </option>
          ))}
        </select>
        <div className="rounded-xl border border-[#E6DFD3] bg-white p-0.5 flex text-xs">
          {(["all", "public", "private"] as const).map((val) => (
            <button
              key={val}
              onClick={() => setPrivacyFilter(val)}
              className={`rounded-lg px-2.5 py-1.5 capitalize font-medium transition-colors ${
                privacyFilter === val
                  ? "bg-[#1C1917] text-white"
                  : "text-[#57534E] hover:text-[#1C1917]"
              }`}
            >
              {val}
            </button>
          ))}
        </div>
      </div>

      {/* Evidence List */}
      <div className="rounded-2xl border border-[#E6DFD3] bg-white overflow-hidden divide-y divide-[#F0EAE0]">
        {filtered.length === 0 ? (
          <div className="p-10 text-center text-sm text-[#8C857B]">
            No evidence artifacts match your current filter.
          </div>
        ) : (
          filtered.map((item) => {
            const meta = SOURCE_META[item.sourceType];
            return (
              <div
                key={item.id}
                className={`p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3 hover:bg-[#FAF8F4] transition-colors ${
                  item.isPrivate ? "bg-[#FDF2F4]/25" : ""
                }`}
              >
                <div
                  className="flex-1 min-w-0 cursor-pointer"
                  onClick={() => onInspectEvidence(item.id)}
                >
                  <div className="flex items-center gap-2 flex-wrap mb-1">
                    <span className="font-mono text-[10px] font-medium px-1.5 py-0.5 rounded bg-[#1C1917] text-white">
                      {item.id}
                    </span>
                    <span
                      className={`text-[10px] font-medium px-2 py-0.5 rounded-full ${meta.bgClass} ${meta.colorClass}`}
                    >
                      {meta.shortLabel}
                    </span>
                    <span className="font-mono text-[11px] text-[#8C857B]">
                      {MONTH_LABELS[item.month - 1]} · {item.date}
                    </span>
                    {item.isPrivate && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#FDF2F4] border border-[#F3D1DA] px-2 py-0.5 text-[10px] font-medium text-[#9F1239]">
                        <Lock className="h-2.5 w-2.5" /> Private
                      </span>
                    )}
                  </div>
                  <div className="text-sm font-semibold text-[#1C1917]">{item.title}</div>
                  <p className="mt-1 text-xs text-[#57534E] line-clamp-2">{item.content}</p>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    onClick={() => onTogglePrivacy(item.id)}
                    title={item.isPrivate ? "Make public" : "Mark private"}
                    className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-medium inline-flex items-center gap-1 transition-colors ${
                      item.isPrivate
                        ? "border-[#F3D1DA] bg-[#FDF2F4] text-[#9F1239] hover:bg-[#FCE4EA]"
                        : "border-[#E6DFD3] bg-white text-[#57534E] hover:border-[#9F1239]/50 hover:text-[#9F1239]"
                    }`}
                  >
                    {item.isPrivate ? (
                      <>
                        <Lock className="h-3 w-3" /> Private
                      </>
                    ) : (
                      <>
                        <LockOpen className="h-3 w-3" /> Public
                      </>
                    )}
                  </button>
                  <button
                    onClick={() => onDeleteEvidence(item.id)}
                    title="Delete artifact"
                    className="rounded-lg p-1.5 text-[#8C857B] hover:text-[#B8422A] hover:bg-[#FDECE8] transition-colors"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
