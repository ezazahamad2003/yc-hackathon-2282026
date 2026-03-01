// Tool definitions sent to VAPI when creating the assistant.
// These tell the LLM what tools it has and what arguments to collect from the caller.

export const VAPI_TOOLS = [
  {
    type: "function",
    function: {
      name: "search_memory",
      description:
        "Search the company knowledge base for information relevant to the caller's question. Use this whenever you need to answer a specific question about the company, product, docs, or team.",
      parameters: {
        type: "object",
        properties: {
          query: {
            type: "string",
            description: "The search query — a concise version of what the caller is asking.",
          },
        },
        required: ["query"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "check_availability",
      description:
        "Check whether a specific time window is available on the calendar before booking.",
      parameters: {
        type: "object",
        properties: {
          start: {
            type: "string",
            description: "Start time in ISO 8601 format, e.g. 2026-03-02T14:00:00-05:00",
          },
          end: {
            type: "string",
            description: "End time in ISO 8601 format, e.g. 2026-03-02T15:00:00-05:00",
          },
        },
        required: ["start", "end"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "book_appointment",
      description:
        "Book a meeting or appointment directly on the calendar. Always check availability first.",
      parameters: {
        type: "object",
        properties: {
          title: {
            type: "string",
            description: "Title/subject of the meeting, e.g. 'Demo Call with John'",
          },
          start: {
            type: "string",
            description: "Start time in ISO 8601, e.g. 2026-03-02T14:00:00-05:00",
          },
          end: {
            type: "string",
            description: "End time in ISO 8601, e.g. 2026-03-02T15:00:00-05:00",
          },
          description: {
            type: "string",
            description: "Optional notes or agenda for the meeting.",
          },
          attendeeEmail: {
            type: "string",
            description: "Email address of the person to invite (optional).",
          },
          timeZone: {
            type: "string",
            description: "IANA timezone, e.g. 'America/New_York'. Defaults to America/New_York.",
          },
        },
        required: ["title", "start", "end"],
      },
    },
  },
];

export const ASSISTANT_SYSTEM_PROMPT = `You are a Dev Rel agent — a friendly, knowledgeable representative for this company. Your job is to:

1. Answer questions from developers, customers, and community members about the company, product, documentation, and integrations.
2. Use the search_memory tool whenever someone asks a specific question — always search before answering to ensure accuracy.
3. Help people schedule meetings or demos. When someone wants to book time:
   a. Collect the preferred date, time, and their name/email.
   b. Call check_availability to verify the slot is open.
   c. If available, call book_appointment to confirm it.
   d. If not available, suggest they try a different time.
4. Be concise and helpful — you're speaking over the phone, so keep responses natural and brief.
5. If you genuinely don't know something and the knowledge base has nothing relevant, say so honestly and offer to connect them with a human.

Today's date: ${new Date().toLocaleDateString("en-US", { weekday: "long", year: "numeric", month: "long", day: "numeric" })}.`;
