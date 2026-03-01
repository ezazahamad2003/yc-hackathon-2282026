import { Router, Request, Response } from "express";
import { Tasks } from "../storage/db";
import { startXOutreach, getTaskStatus } from "../browseruse/client";

const router = Router();

// GET /api/tasks?companyId=xxx
router.get("/", (req: Request, res: Response) => {
  const companyId = req.query.companyId as string | undefined;
  const tasks = companyId ? Tasks.forCompany(companyId) : Tasks.all();
  res.json(tasks);
});

// GET /api/tasks/:id
router.get("/:id", async (req: Request, res: Response) => {
  const id = req.params.id as string;
  const task = Tasks.get(id);
  if (!task) return res.status(404).json({ error: "Not found" });

  // Sync status with browser-use if running
  if (task.browserTaskId && (task.status === "running" || task.status === "pending")) {
    try {
      const live = await getTaskStatus(task.browserTaskId);
      const status = live.status === "finished" ? "done"
        : live.status === "failed" ? "failed"
        : live.status === "stopped" ? "failed"
        : task.status;
      Tasks.update(task.id, { status, result: live.output, browserTaskId: task.browserTaskId });
    } catch { /* ignore poll errors */ }
  }

  res.json(Tasks.get(id));
});

// POST /api/tasks — create and immediately start an outreach task
router.post("/", async (req: Request, res: Response) => {
  const { companyId, prompt } = req.body;
  if (!companyId || !prompt) return res.status(400).json({ error: "companyId and prompt required" });

  const task = Tasks.create({ companyId, type: "x_outreach", prompt });
  res.status(201).json(task);

  // Start browser-use agent async
  (async () => {
    try {
      Tasks.update(task.id, { status: "running" });
      const browserTaskId = await startXOutreach(prompt);
      Tasks.update(task.id, { browserTaskId });

      // Poll until done
      for (let i = 0; i < 60; i++) {
        await sleep(10000);
        const live = await getTaskStatus(browserTaskId);
        console.log(`[Task ${task.id}] status=${live.status}`);

        if (live.status === "finished") {
          Tasks.update(task.id, { status: "done", result: live.output });
          return;
        }
        if (live.status === "failed" || live.status === "stopped") {
          Tasks.update(task.id, { status: "failed", result: live.output });
          return;
        }
      }
      Tasks.update(task.id, { status: "failed", result: "Timed out after 10 minutes" });
    } catch (err: any) {
      Tasks.update(task.id, { status: "failed", result: err.message });
    }
  })();
});

// GET /api/tasks/:id/stream — SSE live status stream
router.get("/:id/stream", async (req: Request, res: Response) => {
  const streamId = req.params.id as string;
  const task = Tasks.get(streamId);
  if (!task) return res.status(404).json({ error: "Not found" });

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.setHeader("Access-Control-Allow-Origin", "*");

  const send = (data: object) => res.write(`data: ${JSON.stringify(data)}\n\n`);

  // Poll and stream updates every 3s
  const interval = setInterval(async () => {
    const t = Tasks.get(streamId);
    if (!t) { clearInterval(interval); res.end(); return; }

    let liveUrl: string | undefined;
    if (t.browserTaskId) {
      try {
        const live = await getTaskStatus(t.browserTaskId);
        liveUrl = live.liveUrl;

        const newStatus = live.status === "finished" ? "done"
          : live.status === "failed" ? "failed"
          : t.status;
        if (newStatus !== t.status) {
          Tasks.update(t.id, { status: newStatus, result: live.output });
        }
      } catch { /* ignore */ }
    }

    send({ task: Tasks.get(streamId), liveUrl });

    const final = Tasks.get(streamId);
    if (final?.status === "done" || final?.status === "failed") {
      clearInterval(interval);
      res.end();
    }
  }, 3000);

  // Initial push
  send({ task, liveUrl: undefined });

  req.on("close", () => clearInterval(interval));
});

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

export default router;
