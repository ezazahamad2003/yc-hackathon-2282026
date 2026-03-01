import fs from "fs";
import path from "path";

const DATA_DIR = path.resolve(process.env.DATA_DIR ?? "./data");

function ensureDir() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
}

function filePath(name: string) {
  return path.join(DATA_DIR, `${name}.json`);
}

function read<T>(name: string): T[] {
  ensureDir();
  const fp = filePath(name);
  if (!fs.existsSync(fp)) return [];
  return JSON.parse(fs.readFileSync(fp, "utf8"));
}

function write<T>(name: string, data: T[]) {
  ensureDir();
  fs.writeFileSync(filePath(name), JSON.stringify(data, null, 2));
}

// ─── Generic CRUD ─────────────────────────────────────────────────────────────

export function getAll<T extends { id: string }>(collection: string): T[] {
  return read<T>(collection);
}

export function getById<T extends { id: string }>(collection: string, id: string): T | null {
  return read<T>(collection).find((r) => r.id === id) ?? null;
}

export function insert<T extends { id: string }>(collection: string, item: T): T {
  const all = read<T>(collection);
  all.push(item);
  write(collection, all);
  return item;
}

export function update<T extends { id: string }>(
  collection: string,
  id: string,
  patch: Partial<T>
): T | null {
  const all = read<T>(collection);
  const idx = all.findIndex((r) => r.id === id);
  if (idx === -1) return null;
  all[idx] = { ...all[idx], ...patch };
  write(collection, all);
  return all[idx];
}

export function remove(collection: string, id: string): boolean {
  const all = read<{ id: string }>(collection);
  const next = all.filter((r) => r.id !== id);
  if (next.length === all.length) return false;
  write(collection, next);
  return true;
}

// ─── Typed helpers ────────────────────────────────────────────────────────────

export interface Company {
  id: string;
  name: string;
  website: string;
  createdAt: string;
  memorySpace?: string; // Supermemory space/container ID
  scraped?: boolean;
}

export interface Agent {
  id: string;
  companyId: string;
  name: string;
  vapiAssistantId?: string;
  vapiPhoneNumber?: string;
  agentMailAddress?: string;
  discordGuildId?: string;
  discordChannelId?: string;
  createdAt: string;
}

export interface Task {
  id: string;
  companyId: string;
  type: "x_outreach";
  prompt: string;         // what the agent should do on X
  status: "pending" | "running" | "done" | "failed";
  browserTaskId?: string; // browser-use cloud task ID
  result?: string;
  createdAt: string;
  updatedAt: string;
}

export const Companies = {
  all: () => getAll<Company>("companies"),
  get: (id: string) => getById<Company>("companies", id),
  create: (c: Omit<Company, "id" | "createdAt">) =>
    insert<Company>("companies", { ...c, id: crypto.randomUUID(), createdAt: new Date().toISOString() }),
  update: (id: string, patch: Partial<Company>) => update<Company>("companies", id, patch),
};

export const Agents = {
  all: () => getAll<Agent>("agents"),
  forCompany: (companyId: string) => getAll<Agent>("agents").filter((a) => a.companyId === companyId),
  get: (id: string) => getById<Agent>("agents", id),
  create: (a: Omit<Agent, "id" | "createdAt">) =>
    insert<Agent>("agents", { ...a, id: crypto.randomUUID(), createdAt: new Date().toISOString() }),
  update: (id: string, patch: Partial<Agent>) => update<Agent>("agents", id, patch),
};

export const Tasks = {
  all: () => getAll<Task>("tasks"),
  forCompany: (companyId: string) => getAll<Task>("tasks").filter((t) => t.companyId === companyId),
  get: (id: string) => getById<Task>("tasks", id),
  create: (t: Omit<Task, "id" | "createdAt" | "updatedAt" | "status">) =>
    insert<Task>("tasks", {
      ...t,
      id: crypto.randomUUID(),
      status: "pending",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }),
  update: (id: string, patch: Partial<Task>) =>
    update<Task>("tasks", id, { ...patch, updatedAt: new Date().toISOString() }),
};
