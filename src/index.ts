import express from "express";
import dotenv from "dotenv";
import { handleVapiWebhook } from "./vapi/webhook";
import { getAuthUrl, exchangeCodeForToken } from "./calendar/google";

dotenv.config();

const app = express();
app.use(express.json());

const PORT = process.env.PORT ?? 3000;

// ─── VAPI Webhook ─────────────────────────────────────────────────────────────
// Point your VAPI assistant's "Server URL" to:
//   https://<your-ngrok-url>/api/vapi/tool-call
app.post("/api/vapi/tool-call", handleVapiWebhook);

// ─── Google OAuth (one-time setup) ───────────────────────────────────────────
// Step 1: visit http://localhost:3000/auth/google in your browser
app.get("/auth/google", (_req, res) => {
  const url = getAuthUrl();
  console.log("[Auth] Redirecting to Google consent screen...");
  res.redirect(url);
});

// Step 2: Google redirects back here with a code
app.get("/auth/google/callback", async (req, res) => {
  const code = req.query.code as string;
  if (!code) return res.status(400).send("Missing code param");

  try {
    await exchangeCodeForToken(code);
    res.send("Google Calendar connected! You can close this tab. The token has been saved.");
  } catch (err: any) {
    console.error("[Auth] Token exchange failed:", err.message);
    res.status(500).send("Auth failed: " + err.message);
  }
});

// ─── Health check ─────────────────────────────────────────────────────────────
app.get("/health", (_req, res) => {
  res.json({
    status: "ok",
    supermemory: !!process.env.SUPERMEMORY_API_KEY ? "configured" : "missing API key",
    googleCalendar: require("fs").existsSync(".google-token.json") ? "connected" : "not authed yet",
    vapi: !!process.env.VAPI_API_KEY ? "configured" : "missing API key",
  });
});

app.listen(PORT, () => {
  console.log(`
╔══════════════════════════════════════════════════════╗
║         Dev Rel Agent — VAPI + Supermemory           ║
╠══════════════════════════════════════════════════════╣
║  Server running on http://localhost:${PORT}             ║
║                                                      ║
║  VAPI Webhook:  POST /api/vapi/tool-call             ║
║  Google Auth:   GET  /auth/google                    ║
║  Health:        GET  /health                         ║
╚══════════════════════════════════════════════════════╝
  `);
});
