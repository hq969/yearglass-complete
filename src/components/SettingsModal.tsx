import React, { useState } from "react";
import { KeyRound, RotateCcw, ShieldCheck, X } from "lucide-react";

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  apiKey: string;
  onSaveApiKey: (key: string) => void;
  model: string;
  onSaveModel: (model: string) => void;
  hasServerKey: boolean;
  onResetSample: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  onClose,
  apiKey,
  onSaveApiKey,
  model,
  onSaveModel,
  hasServerKey,
  onResetSample,
}) => {
  const [draftKey, setDraftKey] = useState(apiKey);
  const [draftModel, setDraftModel] = useState(model);

  if (!open) return null;

  const handleSave = () => {
    onSaveApiKey(draftKey.trim());
    onSaveModel(draftModel);
    onClose();
  };

  return (
    <div className="no-print fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-[#1C1917]/40 backdrop-blur-xs"
        onClick={onClose}
      />
      <div className="relative z-10 w-full max-w-lg rounded-2xl border border-[#E6DFD3] bg-[#FAF8F4] shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between border-b border-[#E6DFD3] bg-white px-6 py-4">
          <div className="flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-[#1F4E46]" />
            <h3 className="font-serif text-2xl text-[#1C1917]">AI Engine & Privacy</h3>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#57534E] hover:bg-[#F3EFE8]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          <div className="rounded-xl border border-[#C8DDD8] bg-[#E9F2F0] p-3.5 text-xs text-[#1F4E46] flex gap-2.5">
            <ShieldCheck className="h-4 w-4 shrink-0 mt-0.5" />
            <div>
              <strong>Privacy-first architecture:</strong> Every live Gemini Interactions API call uses{" "}
              <code className="font-mono bg-white/70 px-1 rounded">store: false</code> so your notes aren't retained server-side. Private items and blocked keywords are stripped before story generation.
            </div>
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-semibold text-[#1C1917]">
              Gemini API Key{" "}
              {hasServerKey && (
                <span className="ml-1 font-normal text-emerald-700">
                  (Server key detected — optional override)
                </span>
              )}
            </label>
            <input
              type="password"
              value={draftKey}
              onChange={(e) => setDraftKey(e.target.value)}
              placeholder="AIza... (stored only in your browser session)"
              className="w-full rounded-xl border border-[#D2C8B8] bg-white px-3.5 py-2.5 text-sm font-mono focus:outline-none focus:border-[#1F4E46]"
            />
            <p className="text-[11px] text-[#8C857B]">
              Without a key, Yearglass runs in clearly labeled <strong>Demo Mode</strong> using local evidence heuristics.
            </p>
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-semibold text-[#1C1917]">
              Gemini Model
            </label>
            <select
              value={draftModel}
              onChange={(e) => setDraftModel(e.target.value)}
              className="w-full rounded-xl border border-[#D2C8B8] bg-white px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#1F4E46]"
            >
              <option value="gemini-4-hydrogen">Gemini 4 Hydrogen (Recommended · Fast & Balanced)</option>
              <option value="gemini-4-neon">Gemini 4 Neon (Deeper Synthesis · Paid Tier)</option>
              <option value="gemini-4-carbon">Gemini 4 Carbon (Maximum Reasoning Depth)</option>
              <option value="gemini-3.5-flash-lite">Gemini 3.5 Flash-Lite (Ultra-Fast)</option>
            </select>
          </div>

          <div className="pt-3 border-t border-[#E6DFD3] flex items-center justify-between gap-3">
            <button
              onClick={() => {
                onResetSample();
                onClose();
              }}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#57534E] hover:text-[#B8422A] transition-colors"
            >
              <RotateCcw className="h-3.5 w-3.5" /> Reset sample data
            </button>
            <div className="flex gap-2">
              <button
                onClick={onClose}
                className="rounded-xl border border-[#D2C8B8] bg-white px-4 py-2 text-sm font-medium text-[#57534E] hover:bg-[#F3EFE8]"
              >
                Cancel
              </button>
              <button
                onClick={handleSave}
                className="rounded-xl bg-[#1F4E46] px-4 py-2 text-sm font-medium text-white hover:bg-[#173B35]"
              >
                Save Settings
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
