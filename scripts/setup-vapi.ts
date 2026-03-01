/**
 * Run once to create the VAPI assistant:
 *   npx ts-node scripts/setup-vapi.ts
 *
 * Set SERVER_URL below (or in .env as VAPI_SERVER_URL) to your public webhook URL.
 * For local dev with ngrok: https://<your-subdomain>.ngrok-free.app
 */

import axios from "axios";
import dotenv from "dotenv";
import { VAPI_TOOLS, ASSISTANT_SYSTEM_PROMPT } from "../src/vapi/assistant";

dotenv.config();

const VAPI_API_KEY = process.env.VAPI_API_KEY!;
const SERVER_URL = process.env.VAPI_SERVER_URL || "https://YOUR_NGROK_URL_HERE/api/vapi/tool-call";

if (!VAPI_API_KEY) {
  console.error("Missing VAPI_API_KEY in .env");
  process.exit(1);
}

const vapiClient = axios.create({
  baseURL: "https://api.vapi.ai",
  headers: {
    Authorization: `Bearer ${VAPI_API_KEY}`,
    "Content-Type": "application/json",
  },
});

async function createAssistant() {
  console.log("[VAPI] Creating Dev Rel assistant...");
  console.log("[VAPI] Server URL:", SERVER_URL);

  const payload = {
    name: "Dev Rel Agent",
    model: {
      provider: "openai",
      model: "gpt-4o",
      temperature: 0.4,
      systemPrompt: ASSISTANT_SYSTEM_PROMPT,
      tools: VAPI_TOOLS,
    },
    voice: {
      provider: "11labs",
      voiceId: "rachel", // friendly, professional female voice
    },
    serverUrl: SERVER_URL,
    serverUrlSecret: process.env.VAPI_SERVER_SECRET ?? undefined,
    firstMessage:
      "Hi! I'm your Dev Rel agent. I can answer questions about our product or help you schedule a call. How can I help?",
    endCallMessage: "Thanks for reaching out! Have a great day.",
    transcriber: {
      provider: "deepgram",
      model: "nova-2",
      language: "en-US",
    },
  };

  try {
    const res = await vapiClient.post("/assistant", payload);
    const assistant = res.data;

    console.log("\n✅ Assistant created successfully!");
    console.log("   ID:   ", assistant.id);
    console.log("   Name: ", assistant.name);
    console.log("\nAdd this to your .env:");
    console.log(`   VAPI_ASSISTANT_ID=${assistant.id}`);
    console.log("\nNext steps:");
    console.log("  1. Buy / assign a phone number in the VAPI dashboard");
    console.log("  2. Attach it to this assistant ID:", assistant.id);
    console.log("  3. Start ngrok: npx ngrok http 3000");
    console.log("  4. Update VAPI_SERVER_URL in .env and re-run this script to update the webhook");
  } catch (err: any) {
    console.error("[VAPI] Failed to create assistant:", err?.response?.data ?? err.message);
    process.exit(1);
  }
}

async function listAssistants() {
  const res = await vapiClient.get("/assistant");
  console.log("[VAPI] Existing assistants:");
  for (const a of res.data ?? []) {
    console.log(`  - ${a.name} (${a.id})`);
  }
}

async function updateAssistantServerUrl(assistantId: string) {
  console.log(`[VAPI] Updating server URL for assistant ${assistantId}...`);
  await vapiClient.patch(`/assistant/${assistantId}`, {
    serverUrl: SERVER_URL,
  });
  console.log("✅ Server URL updated to:", SERVER_URL);
}

// ─── CLI ──────────────────────────────────────────────────────────────────────
const command = process.argv[2] ?? "create";

(async () => {
  if (command === "create") {
    await listAssistants();
    await createAssistant();
  } else if (command === "list") {
    await listAssistants();
  } else if (command === "update") {
    const id = process.argv[3] ?? process.env.VAPI_ASSISTANT_ID;
    if (!id) { console.error("Provide assistant ID: npx ts-node scripts/setup-vapi.ts update <id>"); process.exit(1); }
    await updateAssistantServerUrl(id);
  }
})();
