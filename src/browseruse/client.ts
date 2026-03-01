import axios from "axios";
import dotenv from "dotenv";
dotenv.config();

// Browser-use Cloud API
const BASE_URL = "https://api.browser-use.com/api/v1";
const API_KEY = process.env.BROWSERUSE_API_KEY ?? "";

const client = axios.create({
  baseURL: BASE_URL,
  headers: {
    Authorization: `Bearer ${API_KEY}`,
    "Content-Type": "application/json",
  },
  timeout: 30000,
});

export interface BrowserTask {
  id: string;
  status: "pending" | "running" | "finished" | "failed" | "stopped";
  output?: string;
  liveUrl?: string;  // live preview URL from browser-use
}

/**
 * Start a browser-use task. Returns the task ID immediately (async).
 */
export async function startBrowserTask(task: string): Promise<string> {
  const res = await client.post("/run-task", { task });
  const id = res.data?.id ?? res.data?.task_id;
  if (!id) throw new Error("browser-use did not return a task ID");
  console.log(`[BrowserUse] Started task id=${id}`);
  return id;
}

/**
 * Poll a task's status.
 */
export async function getTaskStatus(taskId: string): Promise<BrowserTask> {
  const res = await client.get(`/task/${taskId}`);
  return {
    id: taskId,
    status: res.data?.status ?? "pending",
    output: res.data?.output ?? res.data?.result,
    liveUrl: res.data?.live_url ?? res.data?.liveUrl,
  };
}

/**
 * Stop a running task.
 */
export async function stopTask(taskId: string): Promise<void> {
  await client.put(`/stop-task/${taskId}`);
}

/**
 * Scrape a company website and return text chunks for ingestion.
 * Instructs browser-use to extract all relevant text content.
 */
export async function scrapeWebsite(url: string): Promise<string[]> {
  const taskPrompt = `
Navigate to ${url}. 
Extract ALL meaningful text content from the website including:
- Homepage copy and value proposition
- Product/service descriptions
- About us, team, mission
- Documentation or FAQ sections if visible
- Blog post titles and summaries if visible
- Any pricing information
Return the content as a comprehensive summary organized by section.
Do NOT include navigation menus, cookie banners, or footer boilerplate.
`;

  const taskId = await startBrowserTask(taskPrompt);

  // Poll until done (max 3 min)
  for (let i = 0; i < 36; i++) {
    await sleep(5000);
    const task = await getTaskStatus(taskId);
    console.log(`[BrowserUse] Scrape status=${task.status} attempt=${i + 1}`);

    if (task.status === "finished" && task.output) {
      // Split into chunks of ~1500 chars for Supermemory
      return chunkText(task.output, 1500);
    }
    if (task.status === "failed" || task.status === "stopped") {
      throw new Error(`Scrape failed: ${task.output ?? "unknown error"}`);
    }
  }
  throw new Error("Scrape timed out after 3 minutes");
}

/**
 * Run an X (Twitter) outreach task. Returns the task ID for live monitoring.
 */
export async function startXOutreach(prompt: string): Promise<string> {
  const taskPrompt = `
You are a developer relations agent doing community outreach on X (Twitter).
Task: ${prompt}

Instructions:
- Navigate to https://x.com
- Complete the task naturally as a human would
- Engage authentically with the community
- Do not spam — be genuine and valuable
- Report what you did when done
`;
  return startBrowserTask(taskPrompt);
}

// ─── Utils ────────────────────────────────────────────────────────────────────

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

function chunkText(text: string, maxLen: number): string[] {
  const chunks: string[] = [];
  let i = 0;
  while (i < text.length) {
    // Try to break at a sentence boundary
    let end = Math.min(i + maxLen, text.length);
    if (end < text.length) {
      const lastPeriod = text.lastIndexOf(".", end);
      if (lastPeriod > i + maxLen / 2) end = lastPeriod + 1;
    }
    chunks.push(text.slice(i, end).trim());
    i = end;
  }
  return chunks.filter((c) => c.length > 50);
}
