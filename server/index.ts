import express from "express";
import path from "node:path";
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import {
  geminiAnalyzeYear,
  geminiAskYear,
  geminiChallengeInsight,
  geminiGeneratePlan,
  geminiGenerateStory,
} from "./gemini.js";
import {
  fallbackAnalyzeYear,
  fallbackAskYear,
  fallbackChallengeInsight,
  fallbackGeneratePlan,
  fallbackGenerateStory,
} from "./fallback.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Load local .env if present (zero-dependency, does not override existing process.env)
const envFilePath = path.resolve(__dirname, "../.env");
if (fs.existsSync(envFilePath)) {
  const envContent = fs.readFileSync(envFilePath, "utf8");
  for (const rawLine of envContent.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eqIdx = line.indexOf("=");
    if (eqIdx <= 0) continue;
    const key = line.slice(0, eqIdx).trim();
    const val = line.slice(eqIdx + 1).trim().replace(/^["']|["']$/g, "");
    if (key && !(key in process.env)) {
      process.env[key] = val;
    }
  }
}

const app = express();
app.use(express.json({ limit: "8mb" }));

const DEFAULT_MODEL = process.env.GEMINI_MODEL || "gemini-4-hydrogen";

function resolveApiKey(req: express.Request): string | null {
  const headerKey = req.header("x-gemini-api-key")?.trim();
  if (headerKey && headerKey.length > 10) return headerKey;
  const envKey = process.env.GEMINI_API_KEY?.trim();
  if (envKey && envKey.length > 10) return envKey;
  return null;
}

function resolveModel(req: express.Request): string {
  const bodyModel = typeof req.body?.model === "string" ? req.body.model.trim() : "";
  const allowed = new Set([
    "gemini-4-hydrogen",
    "gemini-4-neon",
    "gemini-4-carbon",
    "gemini-3.5-flash-lite",
    "gemini-3.1-flash-lite",
  ]);
  return allowed.has(bodyModel) ? bodyModel : DEFAULT_MODEL;
}

app.get("/api/status", (_req, res) => {
  res.json({
    hasServerKey: Boolean(process.env.GEMINI_API_KEY?.trim()),
    defaultModel: DEFAULT_MODEL,
    privacyGuarantee:
      "All live Gemini Interactions calls set store: false. Private items and blocked keywords are stripped server-side before story generation.",
  });
});

app.post("/api/analyze", async (req, res) => {
  try {
    const { mode = "personal", owner = "You", year = 2026, statedGoals = [], evidence = [] } = req.body || {};
    const apiKey = resolveApiKey(req);
    const model = resolveModel(req);

    if (!apiKey) {
      return res.json(fallbackAnalyzeYear({ mode, owner, year, evidence }));
    }
    const result = await geminiAnalyzeYear({
      apiKey,
      model,
      mode,
      owner,
      year,
      statedGoals,
      evidence,
    });
    return res.json(result);
  } catch (err) {
    console.error("/api/analyze error:", err);
    return res.status(502).json({
      error: err instanceof Error ? err.message : "Failed to analyze year with Gemini.",
    });
  }
});

app.post("/api/ask", async (req, res) => {
  try {
    const {
      mode = "personal",
      owner = "You",
      question = "",
      evidence = [],
      insights = [],
      history = [],
    } = req.body || {};
    const apiKey = resolveApiKey(req);
    const model = resolveModel(req);

    if (!question.trim()) {
      return res.status(400).json({ error: "Question is required." });
    }

    if (!apiKey) {
      return res.json(fallbackAskYear({ question, evidence, insights }));
    }
    const result = await geminiAskYear({
      apiKey,
      model,
      mode,
      owner,
      question,
      evidence,
      insights,
      history,
    });
    return res.json(result);
  } catch (err) {
    console.error("/api/ask error:", err);
    return res.status(502).json({
      error: err instanceof Error ? err.message : "Failed to answer question with Gemini.",
    });
  }
});

app.post("/api/challenge", async (req, res) => {
  try {
    const { mode = "personal", insight, userChallenge = "", evidence = [] } = req.body || {};
    const apiKey = resolveApiKey(req);
    const model = resolveModel(req);

    if (!insight || !userChallenge.trim()) {
      return res.status(400).json({ error: "Insight and challenge text are required." });
    }

    if (!apiKey) {
      return res.json(fallbackChallengeInsight({ insight, userChallenge }));
    }
    const result = await geminiChallengeInsight({
      apiKey,
      model,
      mode,
      insight,
      userChallenge,
      evidence,
    });
    return res.json(result);
  } catch (err) {
    console.error("/api/challenge error:", err);
    return res.status(502).json({
      error: err instanceof Error ? err.message : "Failed to reshape insight with Gemini.",
    });
  }
});

app.post("/api/plan", async (req, res) => {
  try {
    const { mode = "personal", owner = "You", yearAhead = 2027, insights = [] } = req.body || {};
    const apiKey = resolveApiKey(req);
    const model = resolveModel(req);

    if (!apiKey) {
      return res.json(fallbackGeneratePlan({ yearAhead, insights }));
    }
    const result = await geminiGeneratePlan({
      apiKey,
      model,
      mode,
      owner,
      yearAhead,
      insights,
    });
    return res.json(result);
  } catch (err) {
    console.error("/api/plan error:", err);
    return res.status(502).json({
      error: err instanceof Error ? err.message : "Failed to generate plan with Gemini.",
    });
  }
});

app.post("/api/story", async (req, res) => {
  try {
    const {
      mode = "personal",
      owner = "You",
      year = 2026,
      tone = "candid",
      evidence = [],
      insights = [],
      privacyRules = { blockedKeywords: [], privateDateRanges: [] },
    } = req.body || {};
    const apiKey = resolveApiKey(req);
    const model = resolveModel(req);

    if (!apiKey) {
      return res.json(
        fallbackGenerateStory({ owner, year, tone, evidence, insights, privacyRules })
      );
    }
    const result = await geminiGenerateStory({
      apiKey,
      model,
      mode,
      owner,
      year,
      tone,
      evidence,
      insights,
      privacyRules,
    });
    return res.json(result);
  } catch (err) {
    console.error("/api/story error:", err);
    return res.status(502).json({
      error: err instanceof Error ? err.message : "Failed to generate story with Gemini.",
    });
  }
});

// Serve production build locally when not running as a Vercel serverless function
if (!process.env.VERCEL) {
  const distPath = path.resolve(__dirname, "../dist");
  if (fs.existsSync(distPath)) {
    app.use(express.static(distPath));
    app.get("/{*splat}", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  const PORT = Number(process.env.PORT) || 8787;
  app.listen(PORT, () => {
    console.log(`Yearglass API server running at http://localhost:${PORT}`);
  });
}

export default app;
