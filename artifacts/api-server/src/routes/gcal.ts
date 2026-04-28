import { Router, type IRouter } from "express";
import { syncGoogleCalendarEvents } from "../lib/gcal";

const router: IRouter = Router();

router.post("/gcal/sync", async (_req, res, next) => {
  try {
    const result = await syncGoogleCalendarEvents();
    res.json(result);
  } catch (e) {
    next(e);
  }
});

export default router;
