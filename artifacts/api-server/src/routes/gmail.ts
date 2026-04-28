import { Router, type IRouter } from "express";
import { z } from "zod";
import { sendGmailMessage } from "../lib/gmail";
import { logger } from "../lib/logger";

const router: IRouter = Router();

/**
 * /gmail/sync intentionally returns a clear "not supported" payload.
 * The Replit Gmail blueprint does NOT grant inbox-read scope, so listing
 * messages will always return 403. The frontend uses the response to show
 * a friendly note instead of a generic error.
 */
router.post("/gmail/sync", (_req, res) => {
  res.json({
    imported: 0,
    skipped: 0,
    total: 0,
    triaged: 0,
    note: "Live inbox read isn't available with the current Gmail connection — only sending replies is supported.",
  });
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
