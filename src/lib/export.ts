import type { PlanBucket, YearPlan, YearStory } from "../types";

const BUCKET_TITLES: Record<PlanBucket, string> = {
  keep: "Keep Doing",
  stop: "Stop & Trim",
  experiment: "Small Experiments",
  warning_signal: "Early Warning Signals",
  anti_goal: "Anti-Goals",
};

export function planToMarkdown(owner: string, yearAhead: number, plan: YearPlan): string {
  const lines: string[] = [
    `# ${owner} — ${yearAhead} Grounded Plan`,
    "",
    `> ${plan.theme}`,
    "",
    `_${plan.realismNote}_`,
    "",
  ];

  const order: PlanBucket[] = ["keep", "stop", "experiment", "warning_signal", "anti_goal"];
  for (const bucket of order) {
    const items = plan.items.filter((i) => i.bucket === bucket);
    if (items.length === 0) continue;
    lines.push(`## ${BUCKET_TITLES[bucket]}`);
    lines.push("");
    for (const item of items) {
      lines.push(`- **${item.title}** (${item.quarter || "Ongoing"} · Effort: ${item.effort})`);
      lines.push(`  - Why: ${item.rationale}`);
      lines.push(`  - Success signal: ${item.successSignal}`);
      if (item.linkedInsightIds.length > 0) {
        lines.push(`  - Linked insights: ${item.linkedInsightIds.join(", ")}`);
      }
    }
    lines.push("");
  }
  return lines.join("\n");
}

export function storyToMarkdown(story: YearStory): string {
  const lines: string[] = [
    `# ${story.title}`,
    "",
    `*${story.subtitle}*`,
    "",
    `> Privacy Note: ${story.openingNote}`,
    "",
  ];

  for (const ch of story.chapters) {
    lines.push(`## ${ch.label}: ${ch.heading}`);
    lines.push("");
    lines.push(ch.body);
    if (ch.statLabel && ch.statValue) {
      lines.push("");
      lines.push(`**${ch.statLabel}:** ${ch.statValue}`);
    }
    if (ch.pullQuote) {
      lines.push("");
      lines.push(`> “${ch.pullQuote}”`);
    }
    lines.push("");
  }

  lines.push("---");
  lines.push("");
  lines.push(`**${story.closingReflection}**`);
  lines.push("");
  lines.push(
    `_Privacy Audit: ${story.privacyAudit.excludedPrivateEvidenceIds.length} private artifact(s) and ${story.privacyAudit.excludedPrivateInsightIds.length} private insight(s) excluded._`
  );
  return lines.join("\n");
}

function esc(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function storyToStandaloneHTML(story: YearStory): string {
  const chaptersHTML = story.chapters
    .map(
      (ch) => `
      <section class="chapter">
        <div class="label">${esc(ch.label)}</div>
        <h2>${esc(ch.heading)}</h2>
        ${
          ch.statLabel && ch.statValue
            ? `<div class="stat"><span>${esc(ch.statLabel)}</span><strong>${esc(ch.statValue)}</strong></div>`
            : ""
        }
        <p>${esc(ch.body)}</p>
        ${ch.pullQuote ? `<blockquote>“${esc(ch.pullQuote)}”</blockquote>` : ""}
      </section>`
    )
    .join("\n");

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>${esc(story.title)}</title>
  <style>
    body { margin: 0; background: #FAF8F4; color: #1C1917; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; line-height: 1.65; }
    .wrap { max-width: 720px; margin: 0 auto; padding: 64px 24px 88px; }
    .eyebrow { font-family: ui-monospace, monospace; font-size: 11px; letter-spacing: 0.14em; text-transform: uppercase; color: #1F4E46; }
    h1 { font-family: Georgia, "Times New Roman", serif; font-size: 46px; font-weight: 400; line-height: 1.1; margin: 14px 0 12px; }
    .subtitle { font-size: 18px; color: #57534E; margin: 0 0 24px; }
    .privacy { font-size: 13px; color: #1F4E46; background: #E9F2F0; border: 1px solid #C8DDD8; padding: 12px 16px; border-radius: 10px; margin-bottom: 48px; }
    .chapter { padding: 32px 0; border-top: 1px solid #E6DFD3; }
    .label { font-family: ui-monospace, monospace; font-size: 11px; letter-spacing: 0.1em; text-transform: uppercase; color: #8C857B; margin-bottom: 8px; }
    h2 { font-family: Georgia, "Times New Roman", serif; font-size: 30px; font-weight: 400; margin: 0 0 14px; }
    p { font-size: 16px; color: #292524; margin: 0 0 16px; }
    .stat { display: inline-flex; flex-direction: column; padding: 10px 14px; background: #fff; border: 1px solid #E6DFD3; border-radius: 10px; margin-bottom: 16px; }
    .stat span { font-size: 11px; text-transform: uppercase; letter-spacing: 0.08em; color: #8C857B; }
    .stat strong { font-size: 18px; color: #1F4E46; }
    blockquote { margin: 20px 0 0; padding-left: 18px; border-left: 3px solid #1F4E46; font-family: Georgia, serif; font-style: italic; font-size: 21px; color: #1C1917; }
    .closing { margin-top: 40px; padding: 28px; background: #1C1917; color: #FAF8F4; border-radius: 16px; font-family: Georgia, serif; font-size: 24px; line-height: 1.35; }
    footer { margin-top: 28px; font-size: 12px; color: #8C857B; }
  </style>
</head>
<body>
  <main class="wrap">
    <div class="eyebrow">Yearglass · Shared Year-in-Review</div>
    <h1>${esc(story.title)}</h1>
    <p class="subtitle">${esc(story.subtitle)}</p>
    <div class="privacy">Privacy verified · ${story.privacyAudit.excludedPrivateEvidenceIds.length} private artifact(s) and ${story.privacyAudit.excludedPrivateInsightIds.length} private insight(s) omitted before generation.</div>
    ${chaptersHTML}
    <div class="closing">${esc(story.closingReflection)}</div>
    <footer>Generated by Yearglass · Safe to share · ${esc(story.privacyAudit.checkedAt.slice(0, 10))}</footer>
  </main>
</body>
</html>`;
}

export function triggerDownload(filename: string, content: string, mime = "text/plain;charset=utf-8") {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
