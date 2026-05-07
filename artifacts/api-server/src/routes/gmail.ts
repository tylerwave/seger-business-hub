import { Router, type IRouter } from "express";
import { z } from "zod";
import { sendGmailMessage, syncGmailInbox } from "../lib/gmail";
import { reEnableGmailPoll } from "../jobs/autoTriage";
import { logger } from "../lib/logger";
import { isDemoMode } from "../lib/demoMode";

const router: IRouter = Router();

router.post("/gmail/sync", async (_req, res, next) => {
  try {
    const result = await syncGmailInbox({ autoTriage: true, maxResults: 25 });
    // Manual sync proved the connection works — wake the background poll back
    // up in case it self-disabled earlier from a 401/403.
    reEnableGmailPoll();
    res.json(result);
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    logger.warn({ err: e }, "gmail sync failed");
    // 403 from Gmail means the connection doesn't have the read scope. Surface
    // a clear payload the UI can show instead of a raw 500.
    if (/Gmail list failed: 40[13]/.test(msg)) {
      res.status(200).json({
        imported: 0,
        skipped: 0,
        total: 0,
        triaged: 0,
        note: "Gmail inbox read isn't authorized on the current connection. Re-authorize Gmail with read access in Settings to enable.",
      });
      return;
    }
    next(e);
  }
});

const sendSchema = z.object({
  to: z.string().email(),
  subject: z.string().min(1).max(998),
  body: z.string().min(1),
  fromName: z.string().optional(),
});

router.post("/gmail/send", async (req, res, next) => {
  try {
    const parsed = sendSchema.parse(req.body);
    if (isDemoMode()) {
      logger.info({ to: parsed.to }, "demo mode: Gmail send suppressed");
      res.json({
        id: `demo-${Date.now()}`,
        threadId: null,
        note: "Demo mode: email was not actually sent.",
      });
      return;
    }
    const result = await sendGmailMessage(parsed);
    res.json({ id: result.id, threadId: result.threadId ?? null });
  } catch (e) {
    logger.warn({ err: e }, "gmail send failed");
    if (e instanceof z.ZodError) {
      res.status(400).json({ error: "Invalid request", issues: e.issues });
      return;
    }
    next(e);
  }
});

export default router;
