import type { EvidenceItem, SourceType } from "../types";

export const MONTH_LABELS = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

export const MONTH_FULL_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

export interface MonthSignal {
  month: number;
  label: string;
  fullName: string;
  evidenceCount: number;
  publicCount: number;
  privateCount: number;
  avgEnergy: number | null;
  meetingHours: number;
  totalSpend: number;
  drainedCount: number;
  positiveCount: number;
  coverageLevel: "strong" | "moderate" | "thin" | "missing";
  sourceTypes: SourceType[];
}

export function computeMonthlySignals(evidence: EvidenceItem[]): MonthSignal[] {
  return MONTH_LABELS.map((label, idx) => {
    const month = idx + 1;
    const items = evidence.filter((e) => e.month === month);
    const energyVals = items
      .map((e) => e.metrics?.energy)
      .filter((v): v is number => typeof v === "number" && Number.isFinite(v));
    const meetingHours = items.reduce((sum, e) => sum + (e.metrics?.meetingHours ?? 0), 0);
    const totalSpend = items.reduce((sum, e) => sum + (e.metrics?.amount ?? 0), 0);
    const drainedCount = items.filter((e) => e.metrics?.sentiment === "drained").length;
    const positiveCount = items.filter((e) => e.metrics?.sentiment === "positive").length;
    const sourceTypes = Array.from(new Set(items.map((e) => e.sourceType)));

    let coverageLevel: MonthSignal["coverageLevel"] = "missing";
    if (items.length >= 3 && sourceTypes.length >= 2) coverageLevel = "strong";
    else if (items.length >= 2) coverageLevel = "moderate";
    else if (items.length === 1) coverageLevel = "thin";

    return {
      month,
      label,
      fullName: MONTH_FULL_NAMES[idx],
      evidenceCount: items.length,
      publicCount: items.filter((e) => !e.isPrivate).length,
      privateCount: items.filter((e) => e.isPrivate).length,
      avgEnergy:
        energyVals.length > 0
          ? Math.round((energyVals.reduce((a, b) => a + b, 0) / energyVals.length) * 10) / 10
          : null,
      meetingHours: Math.round(meetingHours * 10) / 10,
      totalSpend: Math.round(totalSpend),
      drainedCount,
      positiveCount,
      coverageLevel,
      sourceTypes,
    };
  });
}

export function computeSourceBreakdown(evidence: EvidenceItem[]) {
  const counts: Record<SourceType, number> = {
    journal: 0,
    calendar: 0,
    expense: 0,
    activity: 0,
    project_log: 0,
    retrospective: 0,
  };
  evidence.forEach((e) => {
    counts[e.sourceType] = (counts[e.sourceType] ?? 0) + 1;
  });
  return counts;
}

export const SOURCE_META: Record<
  SourceType,
  { label: string; shortLabel: string; colorClass: string; bgClass: string }
> = {
  journal: {
    label: "Journal Notes",
    shortLabel: "Journal",
    colorClass: "text-[#1F4E46]",
    bgClass: "bg-[#E9F2F0]",
  },
  calendar: {
    label: "Calendar Exports",
    shortLabel: "Calendar",
    colorClass: "text-[#B45309]",
    bgClass: "bg-[#FEF3E2]",
  },
  expense: {
    label: "Expense CSV",
    shortLabel: "Expenses",
    colorClass: "text-[#B8422A]",
    bgClass: "bg-[#FDECE8]",
  },
  activity: {
    label: "Activity & Habits",
    shortLabel: "Activity",
    colorClass: "text-[#1D4ED8]",
    bgClass: "bg-[#EFF6FF]",
  },
  project_log: {
    label: "Project Logs",
    shortLabel: "Projects",
    colorClass: "text-[#334155]",
    bgClass: "bg-[#EEF2F6]",
  },
  retrospective: {
    label: "Retrospectives",
    shortLabel: "Retro",
    colorClass: "text-[#6D28D9]",
    bgClass: "bg-[#F3E8FF]",
  },
};
