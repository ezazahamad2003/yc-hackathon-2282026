import { Router, Request, Response } from "express";
import { getDiscordOAuthUrl, answerDiscordMessage } from "../discord/bot";
import { Agents } from "../storage/db";
import axios from "axios";

const router = Router();

// GET /api/discord/connect?companyId=xxx — redirect user to Discord OAuth
router.get("/connect", (req: Request, res: Response) => {
  const { companyId } = req.query;
  if (!companyId) return res.status(400).json({ error: "companyId required" });
  res.redirect(getDiscordOAuthUrl(companyId as string));
});

// GET /api/discord/callback — Discord redirects here after user authorizes
router.get("/callback", async (req: Request, res: Response) => {
  const { code, guild_id, state } = req.query;
  if (!code || !guild_id) return res.status(400).send("Missing code or guild_id");

  let companyId: string;
  try {
    companyId = JSON.parse(Buffer.from(state as string, "base64url").toString()).companyId;
  } catch {
    return res.status(400).send("Invalid state");
  }

  // Exchange code for access token (optional for bot-only flows)
  // For bot installs, guild_id is enough — bot is now in the server
  // Find agent for this company and update discordGuildId
  const agents = Agents.forCompany(companyId);
  if (agents.length > 0) {
    Agents.update(agents[0].id, { discordGuildId: guild_id as string });
    console.log(`[Discord] Guild ${guild_id} connected to agent ${agents[0].id}`);
  }

  // Redirect back to frontend dashboard
  const frontendUrl = process.env.FRONTEND_URL ?? "http://localhost:3001";
  res.redirect(`${frontendUrl}/dashboard?discord=connected&companyId=${companyId}`);
});

// POST /api/discord/channel — set which channel to watch for Q&A
router.post("/channel", (req: Request, res: Response) => {
  const { agentId, channelId } = req.body;
  if (!agentId || !channelId) return res.status(400).json({ error: "agentId and channelId required" });
  const agent = Agents.update(agentId, { discordChannelId: channelId });
  if (!agent) return res.status(404).json({ error: "Agent not found" });
  res.json(agent);
});

// POST /api/discord/interaction — Discord sends message events here (set in Discord Developer Portal)
router.post("/interaction", async (req: Request, res: Response) => {
  const body = req.body;

  // Discord ping verification
  if (body.type === 1) return res.json({ type: 1 });

  // Message event (type 0 = MESSAGE_CREATE via interactions or webhook)
  if (body.type === 0 || body.content) {
    const { channel_id, guild_id, content, author } = body;
    if (author?.bot) return res.json({ received: true }); // ignore bots

    const agent = Agents.all().find(
      (a) => a.discordGuildId === guild_id && a.discordChannelId === channel_id
    );

    if (agent && content) {
      // Fire-and-forget answer
      answerDiscordMessage(channel_id, content, guild_id).catch(console.error);
    }
  }

  res.json({ received: true });
});

// GET /api/discord/channels?guildId=xxx — list channels in a guild (for channel picker)
router.get("/channels", async (req: Request, res: Response) => {
  const { guildId } = req.query;
  if (!guildId) return res.status(400).json({ error: "guildId required" });

  if (!process.env.DISCORD_BOT_TOKEN) {
    return res.json([]);
  }

  try {
    const channelsRes = await axios.get(
      `https://discord.com/api/v10/guilds/${guildId}/channels`,
      { headers: { Authorization: `Bot ${process.env.DISCORD_BOT_TOKEN}` } }
    );
    const textChannels = channelsRes.data.filter((c: any) => c.type === 0);
    res.json(textChannels.map((c: any) => ({ id: c.id, name: c.name })));
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
