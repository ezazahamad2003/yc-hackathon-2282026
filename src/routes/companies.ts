import { Router, Request, Response } from "express";
import { Companies, Agents } from "../storage/db";
import { scrapeWebsite } from "../browseruse/client";
import { bulkAddMemory } from "../memory/supermemory";

const router = Router();

// GET /api/companies
router.get("/", (_req: Request, res: Response) => {
  res.json(Companies.all());
});

// GET /api/companies/:id
router.get("/:id", (req: Request, res: Response) => {
  const company = Companies.get(req.params.id as string);
  if (!company) return res.status(404).json({ error: "Not found" });
  res.json(company);
});

// POST /api/companies — onboard a new company
router.post("/", async (req: Request, res: Response) => {
  const { name, website, extraData } = req.body;
  if (!name || !website) return res.status(400).json({ error: "name and website required" });

  // Create the company record
  const memorySpace = `company-${name.toLowerCase().replace(/\s+/g, "-")}-${Date.now()}`;
  const company = Companies.create({ name, website, memorySpace, scraped: false });

  // Respond immediately — scraping happens async
  res.status(201).json({ company, message: "Company created. Scraping started in background." });

  // Background: scrape website + ingest into Supermemory
  (async () => {
    try {
      console.log(`[Onboard] Starting scrape for ${website}`);
      const chunks = await scrapeWebsite(website);

      // If extra data provided, add it too
      if (extraData) chunks.push(extraData);

      await bulkAddMemory(chunks, memorySpace, { companyId: company.id, source: website });
      Companies.update(company.id, { scraped: true });
      console.log(`[Onboard] Done — ${chunks.length} chunks ingested for ${name}`);
    } catch (err: any) {
      console.error(`[Onboard] Scrape failed for ${website}:`, err.message);
    }
  })();
});

// GET /api/companies/:id/agents
router.get("/:id/agents", (req: Request, res: Response) => {
  res.json(Agents.forCompany(req.params.id as string));
});

export default router;
