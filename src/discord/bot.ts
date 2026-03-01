import axios from "axios";
import { searchMemory, formatContextBlock } from "../memory/supermemory";
import { Agents, Companies } from "../storage/db";

const DISCORD_API = "https://discord.com/api/v10";
const BOT_TOKEN = process.env.DISCORD_BOT_TOKEN ?? "";

const discordApi = axios.create({
  baseURL: DISCORD_API,
  headers: { Authorization: `Bot ${BOT_TOKEN}` },
});

// ─── OAuth helpers (for "Connect Discord" button in UI) ───────────────────────

export function getDiscordOAuthUrl(companyId: string): string {
  const clientId = process.env.DISCORD_CLIENT_ID ?? "";
  const redirectUri = encodeURIComponent(
    `${process.env.VAPI_SERVER_URL ?? "http://localhost:3000"}/api/discord/callback`
  );
  const permissions = "277025508352"; // Read messages, send messages, view channels
  const scope = encodeURIComponent("bot applications.commands");
  const state = Buffer.from(JSON.stringify({ companyId })).toString("base64url");

  return `https://discord.com/api/oauth2/authorize?client_id=${clientId}&permissions=${permissions}&scope=${scope}&redirect_uri=${redirectUri}&response_type=code&state=${state}`;
}

// ─── Message answering (called by interaction webhook) ────────────────────────

export async function answerDiscordMessage(
  channelId: string,
  messageContent: string,
  guildId: string
): Promise<void> {
  if (!BOT_TOKEN) {
    console.warn("[Discord] No BOT_TOKEN — skipping answer");
    return;
  }

  // Find which company owns this guild
  const agent = Agents.all().find((a) => a.discordGuildId === guildId);
  const company = agent ? Companies.get(agent.companyId) : null;
  const containerSpace = company?.memorySpace;

  const results = await searchMemory(messageContent, containerSpace, 4);
  const context = formatContextBlock(results);

  let reply: string;
  if (context) {
    reply = await generateAnswer(messageContent, context);
  } else {
    reply = "I don't have specific information about that in my knowledge base. Feel free to reach out to the team directly!";
  }

  await discordApi.post(`/channels/${channelId}/messages`, { content: reply });
}

async function generateAnswer(question: string, context: string): Promise<string> {
  const openaiRes = await axios.post(
    "https://api.openai.com/v1/chat/completions",
    {
      model: "gpt-4o",
      messages: [
        {
          role: "system",
          content: `You are a helpful Dev Rel agent answering questions in a Discord community. 
Use the provided knowledge base context to answer accurately and concisely.
Be friendly and developer-friendly in tone. Keep answers under 300 words.
If the context doesn't fully answer the question, say so and offer to help find more info.

${context}`,
        },
        { role: "user", content: question },
      ],
      temperature: 0.4,
      max_tokens: 400,
    },
    {
      headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY}` },
    }
  );
  return openaiRes.data.choices[0].message.content;
}

// ─── Webhook interaction handler (Discord sends events here) ──────────────────

export function verifyDiscordSignature(
  body: string,
  signature: string,
  timestamp: string
): boolean {
  // For production, verify with discord-interactions or nacl
  // For hackathon, we trust requests from Discord directly
  return true;
}
