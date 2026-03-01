import axios from "axios";
import dotenv from "dotenv";
dotenv.config();

// Supermemory v3 API
const BASE_URL = (process.env.SUPERMEMORY_BASE_URL ?? "https://api.supermemory.ai").replace(/\/$/, "");
const API_KEY = process.env.SUPERMEMORY_API_KEY ?? "";

const client = axios.create({
  baseURL: BASE_URL,
  headers: {
    Authorization: `Bearer ${API_KEY}`,
    "Content-Type": "application/json",
  },
  timeout: 15000,
});

export interface MemorySearchResult {
  id: string;
  content: string;
  score: number;
  metadata?: Record<string, unknown>;
}

/**
 * Search Supermemory for context relevant to a query.
 * Optionally scoped to a container (one per company).
 */
export async function searchMemory(
  query: string,
  containerSpace?: string,
  topK = 5
): Promise<MemorySearchResult[]> {
  if (!API_KEY) {
    console.warn("[Supermemory] No API key — returning empty");
    return [];
  }
  try {
    const body: Record<string, unknown> = { query, limit: topK };
    if (containerSpace) body.containerTags = [containerSpace];

    const res = await client.post("/v3/search", body);
    const raw: any[] = res.data?.results ?? res.data ?? [];

    return raw.map((r) => ({
      id: r.id ?? "",
      content: r.content ?? r.text ?? r.document ?? "",
      score: r.score ?? 0,
      metadata: r.metadata ?? {},
    }));
  } catch (err: any) {
    console.error("[Supermemory] Search error:", err?.response?.data ?? err.message);
    return [];
  }
}

/**
 * Add content to Supermemory.
 * Use containerSpace to isolate each company's knowledge.
 */
export async function addMemory(
  content: string,
  containerSpace?: string,
  metadata: Record<string, unknown> = {}
): Promise<string | null> {
  if (!API_KEY) {
    console.warn("[Supermemory] No API key — skipping add");
    return null;
  }
  try {
    const body: Record<string, unknown> = { content, metadata };
    if (containerSpace) body.containerTags = [containerSpace];

    const res = await client.post("/v3/memories", body);
    const id = res.data?.id ?? res.data?._id ?? null;
    console.log(`[Supermemory] Added memory id=${id} space=${containerSpace}`);
    return id;
  } catch (err: any) {
    console.error("[Supermemory] Add error:", err?.response?.data ?? err.message);
    return null;
  }
}

/**
 * Bulk-ingest an array of text chunks (e.g. scraped website content).
 */
export async function bulkAddMemory(
  chunks: string[],
  containerSpace: string,
  metadata: Record<string, unknown> = {}
): Promise<void> {
  console.log(`[Supermemory] Bulk adding ${chunks.length} chunks to space=${containerSpace}`);
  for (const chunk of chunks) {
    await addMemory(chunk, containerSpace, metadata);
  }
}

export function formatContextBlock(results: MemorySearchResult[]): string {
  if (!results.length) return "";
  return "Relevant knowledge:\n" + results.map((r, i) => `[${i + 1}] ${r.content.trim()}`).join("\n\n");
}
