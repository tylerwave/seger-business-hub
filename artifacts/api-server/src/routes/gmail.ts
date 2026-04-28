import { Router, type IRouter } from "express";
import { syncGmailInbox } from "../lib/gmail";

const router: IRouter = Router();

router.post("/gmail/sync", async (_req, res, next) => {
  try {
    const result = await syncGmailInbox({ autoTriage: true, maxResults: 25 });
    res.json(result);
  } catch (e) {
    next(e);
  }
});

export default router;
