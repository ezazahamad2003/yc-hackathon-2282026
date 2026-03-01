import { Router, Request, Response } from "express";
import { Agents, Companies } from "../storage/db";
import axios from "axios";
import { VAPI_TOOLS, ASSISTANT_SYSTEM_PROMPT } from "../vapi/assistant";

const router = Router();

// GET /api/agents
router.get("/", (_req: Request, res: Response) => {
  res.json(Agents.all());
});

// GET /api/agents/:id
router.get("/:id", (req: Request, res: Response) => {
  const agent = Agents.get(req.params.id as string);
  if (!agent) return res.status(404).json({ error: "Not found" });
  res.json(agent);
});

// POST /api/agents — create a named agent for a company
router.post("/", async (req: Request, res: Response) => {
  const { companyId, name } = req.body;
  if (!companyId || !name) return res.status(400).json({ error: "companyId and name required" });

  const company = Companies.get(companyId);
  if (!company) return res.status(404).json({ error: "Company not found" });

  // Create VAPI assistant
  let vapiAssistantId: string | undefined;
  try {
    const serverUrl = `${process.env.VAPI_SERVER_URL ?? "http://localhost:3000"}/api/vapi/tool-call`;
    const vapiRes = await axios.post(
      "https://api.vapi.ai/assistant",
      {
        name: `${name} (${company.name})`,
        model: {
          provider: "openai",
          model: "gpt-4o",
          temperature: 0.4,
          systemPrompt: ASSISTANT_SYSTEM_PROMPT,
          tools: VAPI_TOOLS,
        },
        voice: { provider: "11labs", voiceId: "rachel" },
        serverUrl,
        firstMessage: `Hi! I'm ${name}, the Dev Rel agent for ${company.name}. How can I help you today?`,
        endCallMessage: "Thanks for reaching out! Have a great day.",
        transcriber: { provider: "deepgram", model: "nova-2", language: "en-US" },
      },
      { headers: { Authorization: `Bearer ${process.env.VAPI_API_KEY}` } }
    );
    vapiAssistantId = vapiRes.data?.id;
    console.log(`[Agents] VAPI assistant created: ${vapiAssistantId}`);
  } catch (err: any) {
    console.error("[Agents] VAPI create failed:", err?.response?.data ?? err.message);
  }

  const agent = Agents.create({ companyId, name, vapiAssistantId });
  res.status(201).json(agent);
});

// PATCH /api/agents/:id — update agent settings (Discord channel, phone number, etc.)
router.patch("/:id", (req: Request, res: Response) => {
  const agent = Agents.update(req.params.id as string, req.body);
  if (!agent) return res.status(404).json({ error: "Not found" });
  res.json(agent);
});

export default router;
