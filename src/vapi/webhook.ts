import { Request, Response } from "express";
import { searchMemory, formatContextBlock } from "../memory/supermemory";
import { checkAvailability, bookAppointment } from "../calendar/google";

// ─── VAPI Tool Call Webhook ───────────────────────────────────────────────────
// VAPI POSTs here when the assistant decides to call a tool.
// We execute the tool and return the result — VAPI injects it back into the LLM.
// ─────────────────────────────────────────────────────────────────────────────

interface VapiToolCallPayload {
  message: {
    type: string;
    toolCallList?: Array<{
      id: string;
      type: "function";
      function: {
        name: string;
        arguments: string; // JSON string
      };
    }>;
  };
}

interface VapiToolResult {
  toolCallId: string;
  result: string;
}

export async function handleVapiWebhook(req: Request, res: Response) {
  const body = req.body as VapiToolCallPayload;
  const msgType = body?.message?.type;

  // VAPI sends several event types; we only act on tool-calls
  if (msgType !== "tool-calls") {
    return res.status(200).json({ received: true });
  }

  const toolCalls = body.message.toolCallList ?? [];
  const results: VapiToolResult[] = [];

  for (const call of toolCalls) {
    const name = call.function.name;
    let args: Record<string, any> = {};

    try {
      args = JSON.parse(call.function.arguments);
    } catch {
      console.warn(`[VAPI Webhook] Could not parse args for tool ${name}`);
    }

    console.log(`[VAPI Webhook] Tool call: ${name}`, args);

    let result = "";

    try {
      if (name === "search_memory") {
        result = await handleSearchMemory(args as { query: string });
      } else if (name === "check_availability") {
        result = await handleCheckAvailability(args as { start: string; end: string });
      } else if (name === "book_appointment") {
        result = await handleBookAppointment(
          args as {
            title: string;
            start: string;
            end: string;
            description?: string;
            attendeeEmail?: string;
            timeZone?: string;
          }
        );
      } else {
        result = `Unknown tool: ${name}`;
      }
    } catch (err: any) {
      console.error(`[VAPI Webhook] Tool ${name} threw error:`, err.message);
      result = `Error running ${name}: ${err.message}`;
    }

    results.push({ toolCallId: call.id, result });
  }

  return res.status(200).json({ results });
}

// ─── Individual Tool Handlers ─────────────────────────────────────────────────

async function handleSearchMemory(args: { query: string }): Promise<string> {
  if (!args.query) return "No query provided.";

  const memories = await searchMemory(args.query, undefined, 5);
  if (memories.length === 0) {
    return "I don't have specific information about that in my knowledge base.";
  }

  return formatContextBlock(memories);
}

async function handleCheckAvailability(args: {
  start: string;
  end: string;
}): Promise<string> {
  if (!args.start || !args.end) return "Missing start or end time.";

  const isFree = await checkAvailability({ start: args.start, end: args.end });
  return isFree
    ? `That time slot (${args.start} to ${args.end}) is available.`
    : `That time slot (${args.start} to ${args.end}) is already booked.`;
}

async function handleBookAppointment(args: {
  title: string;
  start: string;
  end: string;
  description?: string;
  attendeeEmail?: string;
  timeZone?: string;
}): Promise<string> {
  if (!args.title || !args.start || !args.end) {
    return "Missing required fields: title, start, or end time.";
  }

  const link = await bookAppointment({
    title: args.title,
    description: args.description,
    start: args.start,
    end: args.end,
    attendeeEmail: args.attendeeEmail,
    timeZone: args.timeZone,
  });

  return `Appointment "${args.title}" booked successfully. Calendar link: ${link}`;
}
