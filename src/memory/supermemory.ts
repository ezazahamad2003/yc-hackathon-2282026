import axios from "axios";
import dotenv from "dotenv";
dotenv.config();

// ─── Supermemory Config ───────────────────────────────────────────────────────
// Fill these in your .env once you have them from the Supermemory dashboard:
//   SUPERMEMORY_API_KEY=<your key>
//   SUPERMEMORY_BASE_URL=https://api.supermemory.ai  (or your custom endpoint)
// ─────────────────────────────────────────────────────────────────────────────

const BASE_URL = process.env.SUPERMEMORY_BASE_URL || "https://api.supermemory.ai";
const API_KEY = process.env.SUPERMEMORY_API_KEY || "";

const client = axios.create({
  baseURL: BASE_URL,
  headers: {
    Authorization: `Bearer ${API_KEY}`,
    "Content-Type": "application/json",
  },
});

export interface MemorySearchResult {
  id: string;
  content: string;
  score: number;
  metadata?: Record<string, unknown>;
}

/**
 * Search Supermemory for context relevant to the user's query.
 * Returns the top results to be injected into the VAPI agent's response.
 */
export async function searchMemory(
  query: string,
  topK = 5
): Promise<MemorySearchResult[]> {
  if (!API_KEY) {
    console.warn("[Supermemory] SUPERMEMORY_API_KEY not set — returning empty results");
    return [];
  }

  try {
    const response = await client.post("/v1/search", {
      query,
      limit: topK,
    });

    // Normalise response shape — adjust field names if Supermemory changes their schema
    const results: MemorySearchResult[] = (response.data?.results ?? response.data ?? []).map(
      (r: any) => ({
        id: r.id ?? r._id ?? "",
        content: r.content ?? r.text ?? r.document ?? "",
        score: r.score ?? r.similarity ?? 0,
        metadata: r.metadata ?? {},
      })
    );

    console.log(`[Supermemory] Search "${query}" → ${results.length} results`);
    return results;
  } catch (err: any) {
    console.error("[Supermemory] Search failed:", err?.response?.data ?? err.message);
    return [];
  }
}

/**
 * Add a memory document to Supermemory (e.g. from onboarding, docs, etc.)
 */
export async function addMemory(
  content: string,
  metadata: Record<string, unknown> = {}
): Promise<string | null> {
  if (!API_KEY) {
    console.warn("[Supermemory] SUPERMEMORY_API_KEY not set — skipping add");
    return null;
  }

  try {
    const response = await client.post("/v1/memories", {
      content,
      metadata,
    });

    const id = response.data?.id ?? response.data?._id ?? null;
    console.log(`[Supermemory] Added memory id=${id}`);
    return id;
  } catch (err: any) {
    console.error("[Supermemory] Add failed:", err?.response?.data ?? err.message);
    return null;
  }
}

/**
 * Format search results into a concise context block for injection into the agent prompt.
 */
export function formatContextBlock(results: MemorySearchResult[]): string {
  if (results.length === 0) return "";

  const lines = results.map((r, i) => `[${i + 1}] ${r.content.trim()}`);
  return `Relevant knowledge:\n${lines.join("\n\n")}`;
}
