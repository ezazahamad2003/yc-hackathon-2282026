import express from "express";
import dotenv from "dotenv";
import fs from "fs";
import cors from "cors";

dotenv.config();

import { handleVapiWebhook } from "./vapi/webhook";
import { getAuthUrl, exchangeCodeForToken } from "./calendar/google";
import companiesRouter from "./routes/companies";
import agentsRouter from "./routes/agents";
import tasksRouter from "./routes/tasks";
import discordRouter from "./routes/discord";

const app = express();
const PORT = process.env.PORT ?? 3000;

app.use(cors({ origin: "*" }));
app.use(express.json());

// ─── API routes ───────────────────────────────────────────────────────────────
app.use("/api/companies", companiesRouter);
app.use("/api/agents", agentsRouter);
app.use("/api/tasks", tasksRouter);
app.use("/api/discord", discordRouter);

// ─── VAPI webhook ─────────────────────────────────────────────────────────────
app.post("/api/vapi/tool-call", handleVapiWebhook);

// ─── Google Calendar OAuth ────────────────────────────────────────────────────
app.get("/auth/google", (_req, res) => res.redirect(getAuthUrl()));
app.get("/auth/google/callback", async (req, res) => {
  const code = req.query.code as string;
  if (!code) return res.status(400).send("Missing code");
  try {
    await exchangeCodeForToken(code);
    const frontendUrl = process.env.FRONTEND_URL ?? "http://localhost:3001";
    res.redirect(`${frontendUrl}/dashboard?calendar=connected`);
  } catch (err: any) {
    res.status(500).send("Auth failed: " + err.message);
  }
});

// ─── Health ───────────────────────────────────────────────────────────────────
app.get("/health", (_req, res) => {
  res.json({
    status: "ok",
    supermemory: !!process.env.SUPERMEMORY_API_KEY,
    googleCalendar: fs.existsSync(".google-token.json"),
    vapi: !!process.env.VAPI_API_KEY,
    browseruse: !!process.env.BROWSERUSE_API_KEY,
    discord: !!process.env.DISCORD_BOT_TOKEN,
  });
});

app.listen(PORT, () => {
  console.log(`
╔══════════════════════════════════════════════════════╗
║              Dev Rel Agent Platform                  ║
╠══════════════════════════════════════════════════════╣
║  API running on http://localhost:${PORT}                ║
║                                                      ║
║  POST /api/companies        — onboard company        ║
║  POST /api/agents           — create agent           ║
║  POST /api/tasks            — start X outreach       ║
║  GET  /api/tasks/:id/stream — live preview (SSE)     ║
║  POST /api/vapi/tool-call   — VAPI webhook           ║
║  GET  /auth/google          — calendar auth          ║
║  GET  /api/discord/connect  — Discord OAuth          ║
╚══════════════════════════════════════════════════════╝
  `);
});
