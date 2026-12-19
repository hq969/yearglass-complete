import React from "react";
import {
  BookOpen,
  Compass,
  FolderOpen,
  MessageSquareText,
  Settings,
  ShieldCheck,
  Sparkles,
  Users,
  User,
  Menu,
  X,
} from "lucide-react";
import type { AppView, WorkspaceMode } from "../types";

interface SidebarProps {
  activeView: AppView;
  onSelectView: (view: AppView) => void;
  mode: WorkspaceMode;
  onSwitchMode: (mode: WorkspaceMode) => void;
  owner: string;
  year: number;
  evidenceCount: number;
  privateCount: number;
  insightCount: number;
  thinCount: number;
  isLiveAI: boolean;
  activeModel: string;
  onOpenSettings: () => void;
  mobileOpen: boolean;
  setMobileOpen: (open: boolean) => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeView,
  onSelectView,
  mode,
  onSwitchMode,
  owner,
  year,
  evidenceCount,
  privateCount,
  insightCount,
  thinCount,
  isLiveAI,
  activeModel,
  onOpenSettings,
  mobileOpen,
  setMobileOpen,
}) => {
  const navItems: Array<{
    id: AppView;
    label: string;
    icon: React.FC<{ className?: string }>;
    badge?: string;
    badgeTone?: "default" | "warn";
  }> = [
    { id: "overview", label: "Overview", icon: Compass },
    {
      id: "sources",
      label: "Evidence Vault",
      icon: FolderOpen,
      badge: `${evidenceCount}`,
    },
    {
      id: "reflections",
      label: "Reflections",
      icon: Sparkles,
      badge: thinCount > 0 ? `${insightCount} · ${thinCount} thin` : `${insightCount}`,
      badgeTone: thinCount > 0 ? "warn" : "default",
    },
    { id: "ask", label: "Ask & Challenge", icon: MessageSquareText },
    { id: "plan_story", label: "Plan & Story", icon: BookOpen },
  ];

  const content = (
    <div className="flex h-full flex-col justify-between bg-[#F3EFE8] border-r border-[#E6DFD3] px-4 py-5">
      <div className="space-y-6">
        {/* Brand */}
        <div className="flex items-center justify-between px-1">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#1F4E46] text-[#FAF8F4] shadow-sm">
              <Sparkles className="h-4 w-4" />
            </div>
            <div>
              <div className="font-serif text-xl leading-none text-[#1C1917]">
                Yearglass
              </div>
              <div className="mt-0.5 font-mono text-[10px] uppercase tracking-[0.14em] text-[#8C857B]">
                Honest Reflection
              </div>
            </div>
          </div>
          <button
            className="lg:hidden rounded-md p-1.5 text-[#57534E] hover:bg-[#E6DFD3]"
            onClick={() => setMobileOpen(false)}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Personal vs Team Switcher */}
        <div className="rounded-xl bg-[#EAE4D9] p-1 flex gap-1">
          <button
            onClick={() => onSwitchMode("personal")}
            className={`flex-1 flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-medium transition-all ${
              mode === "personal"
                ? "bg-white text-[#1C1917] shadow-xs"
                : "text-[#57534E] hover:text-[#1C1917]"
            }`}
          >
            <User className="h-3.5 w-3.5" />
            Personal
          </button>
          <button
            onClick={() => onSwitchMode("team")}
            className={`flex-1 flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-medium transition-all ${
              mode === "team"
                ? "bg-white text-[#1C1917] shadow-xs"
                : "text-[#57534E] hover:text-[#1C1917]"
            }`}
          >
            <Users className="h-3.5 w-3.5" />
            Team
          </button>
        </div>

        {/* Workspace context */}
        <div className="rounded-xl border border-[#E6DFD3] bg-[#FAF8F4] px-3 py-2.5">
          <div className="text-[11px] font-mono uppercase tracking-wider text-[#8C857B]">
            Active Archive · {year}
          </div>
          <div className="mt-0.5 text-sm font-semibold text-[#1C1917] truncate">
            {owner}
          </div>
          {privateCount > 0 && (
            <div className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-medium text-[#9F1239]">
              <ShieldCheck className="h-3 w-3" />
              {privateCount} private item{privateCount === 1 ? "" : "s"} shielded
            </div>
          )}
        </div>

        {/* Nav */}
        <nav className="space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  onSelectView(item.id);
                  setMobileOpen(false);
                }}
                className={`w-full flex items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                  active
                    ? "bg-[#1F4E46] text-[#FAF8F4] shadow-xs"
                    : "text-[#57534E] hover:bg-[#EAE4D9] hover:text-[#1C1917]"
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="h-4 w-4 shrink-0" />
                  {item.label}
                </span>
                {item.badge && (
                  <span
                    className={`rounded-full px-2 py-0.5 font-mono text-[10px] ${
                      active
                        ? "bg-white/20 text-white"
                        : item.badgeTone === "warn"
                          ? "bg-[#FEF3E2] text-[#B45309]"
                          : "bg-[#E6DFD3] text-[#57534E]"
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Bottom Engine status & settings */}
      <div className="space-y-2.5 pt-4 border-t border-[#E6DFD3]">
        <button
          onClick={onOpenSettings}
          className="w-full text-left rounded-xl border border-[#E6DFD3] bg-[#FAF8F4] px-3 py-2.5 hover:border-[#1F4E46]/40 transition-colors"
        >
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-[11px] font-medium text-[#1C1917]">
              <span
                className={`h-2 w-2 rounded-full ${
                  isLiveAI ? "bg-emerald-600" : "bg-amber-500"
                }`}
              />
              {isLiveAI ? "Live Gemini Engine" : "Demo Mode"}
            </span>
            <Settings className="h-3.5 w-3.5 text-[#8C857B]" />
          </div>
          <div className="mt-1 font-mono text-[10px] text-[#8C857B] truncate">
            {isLiveAI ? activeModel : "Click to connect Gemini API key"}
          </div>
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Mobile top bar */}
      <div className="no-print lg:hidden sticky top-0 z-30 flex items-center justify-between bg-[#F3EFE8]/95 backdrop-blur border-b border-[#E6DFD3] px-4 py-3">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#1F4E46] text-[#FAF8F4]">
            <Sparkles className="h-3.5 w-3.5" />
          </div>
          <span className="font-serif text-xl text-[#1C1917]">Yearglass</span>
        </div>
        <button
          onClick={() => setMobileOpen(true)}
          className="rounded-lg border border-[#E6DFD3] bg-white p-2 text-[#1C1917]"
        >
          <Menu className="h-4 w-4" />
        </button>
      </div>

      {/* Desktop sidebar */}
      <aside className="no-print hidden lg:block w-[264px] shrink-0 h-screen sticky top-0">
        {content}
      </aside>

      {/* Mobile slide-over */}
      {mobileOpen && (
        <div className="no-print lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-[#1C1917]/40 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative w-[270px] max-w-[85vw] h-full shadow-2xl">
            {content}
          </div>
        </div>
      )}
    </>
  );
};
