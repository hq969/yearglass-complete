import React from "react";
import { Calendar, Lock, LockOpen, Tag, X, FileText } from "lucide-react";
import type { EvidenceItem } from "../types";
import { SOURCE_META } from "../lib/metrics";

interface EvidenceDrawerProps {
  item: EvidenceItem | null;
  onClose: () => void;
  onTogglePrivacy: (id: string) => void;
}

export const EvidenceDrawer: React.FC<EvidenceDrawerProps> = ({
  item,
  onClose,
  onTogglePrivacy,
}) => {
  if (!item) return null;
  const meta = SOURCE_META[item.sourceType];

  return (
    <div className="no-print fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-[#1C1917]/30 backdrop-blur-[1px]"
        onClick={onClose}
      />
      <aside className="relative z-10 w-full max-w-md h-full bg-[#FAF8F4] border-l border-[#E6DFD3] shadow-2xl flex flex-col">
        <div className="flex items-start justify-between border-b border-[#E6DFD3] px-6 py-5 bg-white">
          <div className="space-y-1.5 pr-4">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-mono text-xs font-medium px-2 py-0.5 rounded bg-[#1C1917] text-white">
                {item.id}
              </span>
              <span
                className={`text-[11px] font-medium px-2 py-0.5 rounded-full ${meta.bgClass} ${meta.colorClass}`}
              >
                {meta.label}
              </span>
              {item.isPrivate && (
                <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full bg-[#FDF2F4] text-[#9F1239]">
                  <Lock className="h-3 w-3" /> Private
                </span>
              )}
            </div>
            <h3 className="font-serif text-2xl leading-tight text-[#1C1917]">
              {item.title}
            </h3>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#57534E] hover:bg-[#F3EFE8] transition-colors"
            aria-label="Close evidence inspector"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {/* Metadata strip */}
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="rounded-xl border border-[#E6DFD3] bg-white p-3">
              <div className="text-[#8C857B] flex items-center gap-1 mb-1">
                <Calendar className="h-3.5 w-3.5" /> Date
              </div>
              <div className="font-mono font-medium text-[#1C1917]">{item.date}</div>
            </div>
            <div className="rounded-xl border border-[#E6DFD3] bg-white p-3">
              <div className="text-[#8C857B] flex items-center gap-1 mb-1">
                <FileText className="h-3.5 w-3.5" /> Origin file
              </div>
              <div className="font-mono font-medium text-[#1C1917] truncate" title={item.sourceName}>
                {item.sourceName}
              </div>
            </div>
          </div>

          {/* Raw Excerpt */}
          <div>
            <div className="font-mono text-[11px] uppercase tracking-wider text-[#8C857B] mb-2">
              Source Excerpt
            </div>
            <div className="rounded-xl border border-[#E6DFD3] bg-white p-4 text-sm leading-relaxed text-[#292524] whitespace-pre-wrap">
              {item.content}
            </div>
          </div>

          {/* Metrics */}
          {item.metrics && (
            <div>
              <div className="font-mono text-[11px] uppercase tracking-wider text-[#8C857B] mb-2">
                Extracted Signals
              </div>
              <div className="flex flex-wrap gap-2">
                {item.metrics.energy !== undefined && (
                  <span className="rounded-lg border border-[#E6DFD3] bg-white px-2.5 py-1 text-xs">
                    Energy: <strong>{item.metrics.energy}/10</strong>
                  </span>
                )}
                {item.metrics.meetingHours !== undefined && (
                  <span className="rounded-lg border border-[#E6DFD3] bg-white px-2.5 py-1 text-xs">
                    Meetings: <strong>{item.metrics.meetingHours}h</strong>
                  </span>
                )}
                {item.metrics.amount !== undefined && (
                  <span className="rounded-lg border border-[#E6DFD3] bg-white px-2.5 py-1 text-xs">
                    Amount: <strong>${item.metrics.amount.toLocaleString()}</strong>
                  </span>
                )}
                {item.metrics.durationHours !== undefined && (
                  <span className="rounded-lg border border-[#E6DFD3] bg-white px-2.5 py-1 text-xs">
                    Duration: <strong>{item.metrics.durationHours}h</strong>
                  </span>
                )}
                {item.metrics.sentiment && (
                  <span className="rounded-lg border border-[#E6DFD3] bg-white px-2.5 py-1 text-xs capitalize">
                    Tone: <strong>{item.metrics.sentiment}</strong>
                  </span>
                )}
              </div>
            </div>
          )}

          {/* Tags */}
          {item.tags.length > 0 && (
            <div>
              <div className="font-mono text-[11px] uppercase tracking-wider text-[#8C857B] mb-2 flex items-center gap-1">
                <Tag className="h-3 w-3" /> Tags
              </div>
              <div className="flex flex-wrap gap-1.5">
                {item.tags.map((t) => (
                  <span
                    key={t}
                    className="rounded-full bg-[#F3EFE8] px-2.5 py-0.5 text-[11px] text-[#57534E]"
                  >
                    #{t}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Privacy toggle footer */}
        <div className="border-t border-[#E6DFD3] bg-white px-6 py-4 space-y-2.5">
          <p className="text-[11px] text-[#57534E]">
            {item.isPrivate
              ? "Marked private: excluded from shareable Year-in-Review stories before AI composition."
              : "Currently eligible for public stories unless blocked by a keyword rule."}
          </p>
          <button
            onClick={() => onTogglePrivacy(item.id)}
            className={`w-full flex items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-medium transition-colors ${
              item.isPrivate
                ? "bg-[#F3EFE8] text-[#1C1917] hover:bg-[#E6DFD3]"
                : "bg-[#FDF2F4] text-[#9F1239] border border-[#F3D1DA] hover:bg-[#FCE4EA]"
            }`}
          >
            {item.isPrivate ? (
              <>
                <LockOpen className="h-4 w-4" /> Mark as Public
              </>
            ) : (
              <>
                <Lock className="h-4 w-4" /> Mark as Private
              </>
            )}
          </button>
        </div>
      </aside>
    </div>
  );
};
