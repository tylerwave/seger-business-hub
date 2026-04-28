import { Router, type IRouter } from "express";
import { syncTwilioCalls } from "../lib/twilio";

const router: IRouter = Router();

router.post("/twilio/sync", async (_req, res, next) => {
  try {
    const result = await syncTwilioCalls();
    res.json(result);
  } catch (e) {
    next(e);
  }
});

export default router;
