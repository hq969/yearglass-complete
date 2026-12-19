import type { EvidenceItem, SourceType } from "../types";

const MONTH_MAP: Record<string, number> = {
  jan: 1, january: 1,
  feb: 2, february: 2,
  mar: 3, march: 3,
  apr: 4, april: 4,
  may: 5,
  jun: 6, june: 6,
  jul: 7, july: 7,
  aug: 8, august: 8,
  sep: 9, sept: 9, september: 9,
  oct: 10, october: 10,
  nov: 11, november: 11,
  dec: 12, december: 12,
};

export function inferDateAndMonth(text: string, fallbackYear = 2026): { date: string; month: number } {
  // ISO date YYYY-MM-DD
  const isoMatch = text.match(/\b(20\d{2})[-/](\d{1,2})[-/](\d{1,2})\b/);
  if (isoMatch) {
    const y = isoMatch[1];
    const m = Math.min(12, Math.max(1, parseInt(isoMatch[2], 10)));
    const d = Math.min(31, Math.max(1, parseInt(isoMatch[3], 10)));
    return {
      date: `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`,
      month: m,
    };
  }

  // Month name + optional day (e.g., "March 14", "Aug 2026")
  const named = text.match(
    /\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\b\.?\s*(\d{1,2})?/i
  );
  if (named) {
    const m = MONTH_MAP[named[1].toLowerCase()] ?? 6;
    const d = named[2] ? Math.min(28, Math.max(1, parseInt(named[2], 10))) : 15;
    return {
      date: `${fallbackYear}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`,
      month: m,
    };
  }

  return { date: `${fallbackYear}-06-15`, month: 6 };
}

function detectPrivacyHint(text: string): boolean {
  return /\b(private|confidential|therapy|therapist|medical|hospital|diagnosis|salary|pip\b|severance|personal debt|layoff draft)\b/i.test(
    text
  );
}

function detectSentiment(text: string): "positive" | "mixed" | "drained" {
  const drainedHits = (text.match(/\b(exhausted|drained|burnout|burnt out|overwhelmed|anxious|stressed|tired|awful|failed|outage|incident|late night|skipped|missed|dread|stuck|regret)\b/gi) ?? []).length;
  const positiveHits = (text.match(/\b(energized|proud|shipped|flow|rested|breakthrough|grateful|calm|excited|great|happy|launched|win|clarity|relief|joy|momentum)\b/gi) ?? []).length;
  if (drainedHits > positiveHits + 0) return drainedHits >= positiveHits * 1.4 || positiveHits === 0 ? "drained" : "mixed";
  if (positiveHits > drainedHits) return "positive";
  return "mixed";
}

function nextId(existingCount: number, offset: number): string {
  return `EV-${String(existingCount + offset + 1).padStart(3, "0")}`;
}

/** Parse iCalendar (.ics) file into grouped weekly/monthly or notable event evidence items */
export function parseICS(raw: string, sourceName: string, existingCount: number): EvidenceItem[] {
  const blocks = raw.split(/BEGIN:VEVENT/i).slice(1);
  if (blocks.length === 0) {
    return parsePlainText(raw, sourceName, "calendar", existingCount);
  }

  const eventsByMonth = new Map<
    number,
    Array<{ summary: string; date: string; hours: number; desc: string }>
  >();

  for (const block of blocks) {
    const endIdx = block.search(/END:VEVENT/i);
    const body = endIdx >= 0 ? block.slice(0, endIdx) : block;
    const summaryMatch = body.match(/SUMMARY[^:]*:([^\r\n]+)/i);
    const startMatch = body.match(/DTSTART[^:]*:(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2}))?/i);
    const endMatch = body.match(/DTEND[^:]*:(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2}))?/i);
    const descMatch = body.match(/DESCRIPTION[^:]*:([^\r\n]+)/i);

    if (!summaryMatch || !startMatch) continue;
    const summary = summaryMatch[1].replace(/\\,/g, ",").trim();
    const year = startMatch[1];
    const month = Math.min(12, Math.max(1, parseInt(startMatch[2], 10)));
    const day = startMatch[3];
    const date = `${year}-${String(month).padStart(2, "0")}-${day}`;

    let hours = 1;
    if (startMatch[4] && endMatch?.[4]) {
      const sMin = parseInt(startMatch[4], 10) * 60 + parseInt(startMatch[5] || "0", 10);
      const eMin = parseInt(endMatch[4], 10) * 60 + parseInt(endMatch[5] || "0", 10);
      if (eMin > sMin) hours = Math.round(((eMin - sMin) / 60) * 10) / 10;
    }

    const list = eventsByMonth.get(month) ?? [];
    list.push({
      summary,
      date,
      hours: Math.min(hours, 12),
      desc: descMatch ? descMatch[1].replace(/\\n/g, " ").trim() : "",
    });
    eventsByMonth.set(month, list);
  }

  const items: EvidenceItem[] = [];
  const monthNames = [
    "", "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December",
  ];

  // If few events (<=12), keep each individual event; otherwise summarize per month for rich signal
  const totalEvents = Array.from(eventsByMonth.values()).reduce((a, b) => a + b.length, 0);
  if (totalEvents <= 12) {
    let i = 0;
    for (const [month, evs] of Array.from(eventsByMonth.entries()).sort((a, b) => a[0] - b[0])) {
      for (const ev of evs) {
        items.push({
          id: nextId(existingCount, i++),
          sourceType: "calendar",
          sourceName,
          date: ev.date,
          month,
          title: ev.summary,
          content: `${ev.summary} (${ev.hours}h)${ev.desc ? ` — ${ev.desc}` : ""}`,
          tags: ["calendar", "imported"],
          isPrivate: detectPrivacyHint(ev.summary + " " + ev.desc),
          metrics: { meetingHours: ev.hours, durationHours: ev.hours },
        });
      }
    }
    return items;
  }

  let i = 0;
  for (const [month, evs] of Array.from(eventsByMonth.entries()).sort((a, b) => a[0] - b[0])) {
    const totalHours = Math.round(evs.reduce((acc, e) => acc + e.hours, 0) * 10) / 10;
    const sampleTitles = evs.slice(0, 6).map((e) => e.summary).join("; ");
    const combinedText = `${monthNames[month]} calendar export: ${evs.length} events totaling ${totalHours}h. Key events: ${sampleTitles}`;
    items.push({
      id: nextId(existingCount, i++),
      sourceType: "calendar",
      sourceName,
      date: evs[0].date,
      month,
      title: `${monthNames[month]} Calendar (${evs.length} events, ${totalHours}h)`,
      content: combinedText,
      tags: ["calendar", "ics-import", totalHours > 80 ? "heavy-load" : "normal-load"],
      isPrivate: detectPrivacyHint(sampleTitles),
      metrics: {
        meetingHours: totalHours,
        durationHours: totalHours,
        sentiment: totalHours > 100 ? "drained" : totalHours < 50 ? "positive" : "mixed",
      },
    });
  }
  return items;
}

/** Robust CSV line splitter handling quoted commas */
function splitCSVLine(line: string): string[] {
  const result: string[] = [];
  let current = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === "," && !inQuotes) {
      result.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

/** Parse expense or activity CSV files with smart column detection */
export function parseCSV(
  raw: string,
  sourceName: string,
  sourceType: SourceType,
  existingCount: number
): EvidenceItem[] {
  const lines = raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length < 2) {
    return parsePlainText(raw, sourceName, sourceType, existingCount);
  }

  const headers = splitCSVLine(lines[0]).map((h) => h.toLowerCase());
  const findCol = (patterns: RegExp[]) =>
    headers.findIndex((h) => patterns.some((p) => p.test(h)));

  const dateCol = findCol([/date/, /day/, /month/, /timestamp/, /when/]);
  const titleCol = findCol([/title/, /merchant/, /description/, /item/, /name/, /activity/, /summary/, /note/]);
  const amountCol = findCol([/amount/, /cost/, /spend/, /price/, /total/, /\$/]);
  const categoryCol = findCol([/category/, /type/, /group/, /tag/]);
  const hoursCol = findCol([/hour/, /duration/, /time/]);
  const energyCol = findCol([/energy/, /mood/, /score/, /rating/]);

  const items: EvidenceItem[] = [];
  const rows = lines.slice(1, 61); // Cap per-file import at 60 items to keep evidence curated

  rows.forEach((line, idx) => {
    const cols = splitCSVLine(line);
    const rawDate = dateCol >= 0 ? cols[dateCol] ?? "" : line;
    const { date, month } = inferDateAndMonth(rawDate || line);
    const titleBase =
      (titleCol >= 0 && cols[titleCol]) ||
      (categoryCol >= 0 && cols[categoryCol]) ||
      `${sourceType} entry ${idx + 1}`;
    const amountRaw = amountCol >= 0 ? parseFloat((cols[amountCol] ?? "").replace(/[^0-9.-]/g, "")) : NaN;
    const hoursRaw = hoursCol >= 0 ? parseFloat((cols[hoursCol] ?? "").replace(/[^0-9.-]/g, "")) : NaN;
    const energyRaw = energyCol >= 0 ? parseFloat((cols[energyCol] ?? "").replace(/[^0-9.-]/g, "")) : NaN;
    const category = categoryCol >= 0 ? cols[categoryCol] : undefined;

    const summaryParts = headers
      .map((h, i) => (cols[i] ? `${h}: ${cols[i]}` : null))
      .filter(Boolean)
      .join(" | ");

    items.push({
      id: nextId(existingCount, idx),
      sourceType,
      sourceName,
      date,
      month,
      title: Number.isFinite(amountRaw)
        ? `${titleBase} ($${Math.abs(amountRaw).toFixed(0)})`
        : Number.isFinite(hoursRaw)
          ? `${titleBase} (${hoursRaw}h)`
          : titleBase,
      content: summaryParts,
      tags: [sourceType, ...(category ? [category.toLowerCase()] : []), "csv-import"],
      isPrivate: detectPrivacyHint(summaryParts),
      metrics: {
        amount: Number.isFinite(amountRaw) ? Math.abs(amountRaw) : undefined,
        durationHours: Number.isFinite(hoursRaw) ? hoursRaw : undefined,
        meetingHours: sourceType === "calendar" && Number.isFinite(hoursRaw) ? hoursRaw : undefined,
        energy: Number.isFinite(energyRaw) ? Math.min(10, Math.max(1, energyRaw)) : undefined,
        category,
        sentiment: detectSentiment(summaryParts),
      },
    });
  });

  return items;
}

/** Parse JSON project logs / retros / journal dumps */
export function parseJSONLog(
  raw: string,
  sourceName: string,
  sourceType: SourceType,
  existingCount: number
): EvidenceItem[] {
  try {
    const parsed = JSON.parse(raw);
    const arr = Array.isArray(parsed)
      ? parsed
      : Array.isArray(parsed.entries)
        ? parsed.entries
        : Array.isArray(parsed.items)
          ? parsed.items
          : [parsed];

    return arr.slice(0, 50).map((entry: Record<string, unknown>, idx: number) => {
      const text =
        typeof entry === "string"
          ? entry
          : JSON.stringify(entry, null, 0).slice(0, 900);
      const rawDate = String(entry?.date ?? entry?.timestamp ?? entry?.createdAt ?? text);
      const { date, month } = inferDateAndMonth(rawDate);
      const title = String(
        entry?.title ?? entry?.name ?? entry?.summary ?? entry?.milestone ?? `${sourceType} log #${idx + 1}`
      );
      const content = String(
        entry?.content ?? entry?.notes ?? entry?.description ?? entry?.body ?? text
      );
      const energy = Number(entry?.energy ?? entry?.moodScore);

      return {
        id: nextId(existingCount, idx),
        sourceType,
        sourceName,
        date,
        month,
        title,
        content,
        tags: [sourceType, "json-import"],
        isPrivate: Boolean(entry?.private || entry?.isPrivate || detectPrivacyHint(title + " " + content)),
        metrics: {
          energy: Number.isFinite(energy) && energy >= 1 && energy <= 10 ? energy : undefined,
          sentiment: detectSentiment(content),
        },
      };
    });
  } catch {
    return parsePlainText(raw, sourceName, sourceType, existingCount);
  }
}

/** Parse markdown / plain text journal entries, splitting by headings or blank-separated dated entries */
export function parsePlainText(
  raw: string,
  sourceName: string,
  sourceType: SourceType,
  existingCount: number
): EvidenceItem[] {
  const cleaned = raw.trim();
  if (!cleaned) return [];

  // Split by markdown headings (## ...) or ISO date lines if present
  let chunks = cleaned.split(/\n(?=#{1,3}\s|---\s*$|\d{4}-\d{2}-\d{2}\b)/m).map((c) => c.trim()).filter(Boolean);
  if (chunks.length === 1 && cleaned.length > 700) {
    chunks = cleaned.split(/\n\s*\n/).map((c) => c.trim()).filter((c) => c.length > 20);
  }

  return chunks.slice(0, 40).map((chunk, idx) => {
    const firstLine = chunk.split(/\r?\n/)[0].replace(/^#+\s*/, "").trim();
    const { date, month } = inferDateAndMonth(firstLine + " " + chunk.slice(0, 120));
    const title = firstLine.length > 72 ? `${firstLine.slice(0, 69)}...` : firstLine || `Note ${idx + 1}`;
    const content = chunk.replace(/^#+\s*[^\r\n]+\r?\n?/, "").trim() || chunk;
    const energyMatch = chunk.match(/\benergy[:\s]+(\d{1,2})\s*(?:\/\s*10)?/i);

    return {
      id: nextId(existingCount, idx),
      sourceType,
      sourceName,
      date,
      month,
      title,
      content,
      tags: [sourceType],
      isPrivate: detectPrivacyHint(chunk),
      metrics: {
        energy: energyMatch ? Math.min(10, Math.max(1, parseInt(energyMatch[1], 10))) : undefined,
        sentiment: detectSentiment(chunk),
      },
    };
  });
}

export function smartParseUpload(
  filename: string,
  rawText: string,
  explicitSourceType: SourceType | "auto",
  existingCount: number
): EvidenceItem[] {
  const lower = filename.toLowerCase();
  let inferredType: SourceType =
    explicitSourceType !== "auto" ? explicitSourceType : "journal";

  if (explicitSourceType === "auto") {
    if (lower.endsWith(".ics") || /calendar|ical|schedule/i.test(lower)) inferredType = "calendar";
    else if (/expense|spend|bank|card|budget|finance/i.test(lower)) inferredType = "expense";
    else if (/activity|fitness|workout|sleep|habit|steps/i.test(lower)) inferredType = "activity";
    else if (/retro|postmortem|review/i.test(lower)) inferredType = "retrospective";
    else if (/log|sprint|changelog|jira|linear|project/i.test(lower) || lower.endsWith(".json"))
      inferredType = "project_log";
    else inferredType = "journal";
  }

  if (lower.endsWith(".ics") || rawText.includes("BEGIN:VEVENT")) {
    return parseICS(rawText, filename, existingCount);
  }
  if (lower.endsWith(".csv")) {
    return parseCSV(rawText, filename, inferredType === "journal" ? "expense" : inferredType, existingCount);
  }
  if (lower.endsWith(".json")) {
    return parseJSONLog(rawText, filename, inferredType, existingCount);
  }
  return parsePlainText(rawText, filename, inferredType, existingCount);
}
