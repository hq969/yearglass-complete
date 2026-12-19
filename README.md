# Yearglass

**An honest, GenAI-powered year-in-review and reflection studio for individuals and teams.**

Yearglass turns messy year-end artifacts — journal notes, `.ics` calendar exports, expense or activity CSVs, project logs, and retrospectives — into candid, evidence-linked reflection. Every insight cites specific artifacts, admits plainly when the evidence is thin or missing, lets you challenge or reshape any conclusion, converts findings into a realistic plan for the year ahead, and generates a shareable Year-in-Review story with strict privacy redaction.

## Features

- **Personal & Team modes** — Pre-loaded realistic sample datasets (*Maya Lin’s 2026* and *Northstar Product Team’s 2026*) so you can explore immediately, then upload your own files.
- **Smart Multi-Source Evidence Vault** — Drag-and-drop or paste `.md`/`.txt` journals, `.ics` calendar exports, `.csv` expenses/habits, `.json` project logs, and retrospectives.
- **Honest Synthesis & Thin-Evidence Admissions** — Uncovers patterns, turning points, blind spots, and contradictions, paired with a 12-month coverage heatmap showing gaps rather than guessing through them.
- **Clickable Evidence Citations** — Every claim links to addressable artifacts (`EV-001`, `EV-006`, etc.); click any chip to inspect the raw excerpt and toggle privacy.
- **Ask & Challenge Loop** — Ask anything (e.g., *"Which months drained me most, and why?"*) and push back on any insight. Challenges re-evaluate the conclusion with a visible revision history that flows into your plan and story.
- **Realistic 2027 Plan** — Converts accepted and reshaped reflections into Keep / Stop / Small Experiments / Early Warning Signals / Anti-Goals, exportable as Markdown.
- **Privacy-Verified Shareable Story** — Private artifacts, private insights, and blocked keyword rules are stripped server-side *before* story composition and re-audited afterward. Export as standalone HTML, Markdown, print/PDF, or fullscreen presentation.

## GenAI Engine (Gemini Interactions API)

Powered by the official **`@google/genai`** SDK (`>= 3.8.0`) using **`gemini-4-hydrogen`** by default (switchable to `gemini-4-neon`, `gemini-4-carbon`, or `gemini-3.5-flash-lite` in Settings).

- **Privacy by default**: Every live Gemini Interactions call sets `store: false` so sensitive journals, expenses, and HR notes are not retained server-side.
- **Zero-friction Demo Mode**: If no `GEMINI_API_KEY` is set, Yearglass runs in clearly labeled Demo Mode using local evidence heuristics over your real uploaded data. Connect your Gemini API key via `.env` or the in-app **Settings** panel to upgrade instantly to live generative synthesis.

## Quick Start

```bash
npm install
# Terminal 1: Start API server (port 8787)
npm run server
# Terminal 2: Start Vite dev server (port 5173)
npm run dev
```

Or build once and serve everything from the Express server:

```bash
npm run build
npm start
# Open http://localhost:8787
```

### Environment Variables (optional)

Copy `.env.example` to `.env`:

```env
GEMINI_API_KEY=your_key_here
GEMINI_MODEL=gemini-4-hydrogen
PORT=8787
```
