# YC Hackathon - Dev Rel Agent (VAPI + Supermemory + Calendar)

## Background and Motivation

The user is building a comprehensive Dev Rel Agent platform. The full product includes:
- Company onboarding (name, website, data) → memory creation via Supermemory RAG
- Browser-use agent for data extraction
- A named Dev Rel agent with its own phone number (VAPI) and email (AgentMail)
- Integrations: Discord, Slack, Email
- Q&A channel answering (multimodal AI)
- Website plugin (Cursor-like tab that navigates the site)
- Distribution tasks (X/Twitter outreach via browser-use agents with live preview)
- Calendar booking (Google Calendar OAuth)

**Scope for this session:** The full product is being built in Vibeflow. The piece that can't be done there is the **VAPI voice agent**. The task is:
1. Connect the VAPI agent to Supermemory for RAG-powered answers
2. Connect the VAPI agent to Google Calendar for appointment booking

## Key Challenges and Analysis

1. **VAPI Tool Call Architecture**: VAPI agents can call external tools via a server webhook URL. When the agent decides to use a tool, it POSTs to our server, we execute the logic, and return the result. This is how we bridge VAPI ↔ Supermemory and VAPI ↔ Google Calendar.

2. **Supermemory RAG**: Supermemory stores and retrieves memory chunks. The VAPI agent will have a `search_memory` tool that queries Supermemory and injects relevant context into its response. **Requires a Supermemory API key - NOT in .env yet.**

3. **Google Calendar OAuth**: We have `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`. We need to complete the OAuth flow (one-time) to get a refresh token, then use it to create calendar events on demand.

4. **VAPI Assistant Config**: We need to create (or update) a VAPI assistant via the VAPI API with:
   - A well-crafted system prompt (Dev Rel persona)
   - Two tools: `search_memory` and `book_appointment`
   - Server URL pointing to our Express backend

5. **Server Hosting**: For VAPI to call our webhook, the server needs to be publicly accessible. Options: ngrok (dev), Railway/Render (prod). We'll use ngrok for now with easy swap-out.

## High-level Task Breakdown

### Task 1: Project Setup
- Initialize Node.js/Express project with TypeScript
- Install dependencies: `@vapi-ai/server-sdk`, `supermemory`, `googleapis`, `express`, `dotenv`
- Set up folder structure
- **Success criteria**: `npm run dev` starts without errors

### Task 2: Supermemory Integration
- Implement `searchMemory(query: string)` function using Supermemory SDK
- Implement `addMemory(content: string, metadata: object)` function
- Test with a sample query
- **Success criteria**: Can search and retrieve memories from Supermemory

### Task 3: Google Calendar Integration
- Implement OAuth token exchange (one-time setup route `/auth/google`)
- Store refresh token (in .env or a local file)
- Implement `bookAppointment(title, startTime, endTime, description)` function
- **Success criteria**: Can create a calendar event via API call

### Task 4: VAPI Tool Call Webhook Handler
- Create POST `/api/vapi/tool-call` endpoint
- Handle `search_memory` tool call → query Supermemory → return results
- Handle `book_appointment` tool call → create Google Calendar event → return confirmation
- **Success criteria**: Endpoint correctly routes tool calls and returns proper VAPI-formatted responses

### Task 5: VAPI Assistant Setup Script
- Write a script that creates/updates the VAPI assistant via VAPI REST API
- Configure: name, voice, system prompt, tools (with JSON schemas), server URL
- **Success criteria**: VAPI assistant exists and is callable with the right phone number

### Task 6: End-to-End Test
- Call the VAPI number
- Ask a question → verify Supermemory is queried
- Request a calendar booking → verify event is created
- **Success criteria**: Full flow works voice → memory → response / voice → calendar → confirmation

## Project Status Board

- [ ] Task 1: Project Setup
- [ ] Task 2: Supermemory Integration
- [ ] Task 3: Google Calendar Integration
- [ ] Task 4: VAPI Tool Call Webhook Handler
- [ ] Task 5: VAPI Assistant Setup Script
- [ ] Task 6: End-to-end Test

## Executor's Feedback or Assistance Requests

**BLOCKER - Supermemory API Key Missing**: The `.env` file does not contain a Supermemory API key. Before execution can begin, the user must provide:
- `SUPERMEMORY_API_KEY` - from https://supermemory.ai dashboard

**QUESTION - Server URL for VAPI Webhooks**: VAPI needs to call our server publicly. For development, we'll use ngrok. Should we set this up for local dev first, or do you have a deployment URL in mind (Railway, Render, etc.)?

**QUESTION - Existing VAPI Assistant**: Do you already have a VAPI assistant/phone number created in the VAPI dashboard, or should the setup script create a new one from scratch?

## Lessons

- Always check .env for all required API keys before starting implementation
- VAPI tool calls require a publicly accessible webhook URL (use ngrok for dev)
