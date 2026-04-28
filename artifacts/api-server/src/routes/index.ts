import { Router, type IRouter, type Request, type Response, type NextFunction } from "express";
import healthRouter from "./health";
import contactsRouter from "./contacts";
import callLogsRouter from "./callLogs";
import calendarRouter from "./calendar";
import emailsRouter from "./emails";
import projectsRouter from "./projects";
import notesRouter from "./notes";
import dashboardRouter from "./dashboard";
import secretaryRouter from "./secretary";
import settingsRouter from "./settings";
import { logger } from "../lib/logger";

const router: IRouter = Router();

router.use(healthRouter);
router.use(contactsRouter);
router.use(callLogsRouter);
router.use(calendarRouter);
router.use(emailsRouter);
router.use(projectsRouter);
router.use(notesRouter);
router.use(dashboardRouter);
router.use(secretaryRouter);
router.use(settingsRouter);

router.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  logger.error({ err }, "Request failed");
  const status = (err as { status?: number }).status ?? 500;
  res.status(status).json({ error: err.message ?? "Internal server error" });
});

export default router;
