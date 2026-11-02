import { Router, type IRouter, type Request, type Response, type NextFunction } from "express";
import healthRouter from "./health";
import authRouter from "./auth";
import contactsRouter from "./contacts";
import callLogsRouter from "./callLogs";
import calendarRouter from "./calendar";
import emailsRouter from "./emails";
import projectsRouter from "./projects";
import buildsRouter from "./builds";
import documentsRouter from "./documents";
import invoicesRouter from "./invoices";
import quoteApprovalRouter from "./quoteApproval";
import inventoryRouter from "./inventory";
import notesRouter from "./notes";
import trashRouter from "./trash";
import dashboardRouter from "./dashboard";
import secretaryRouter from "./secretary";
import settingsRouter from "./settings";
import gmailRouter from "./gmail";
import gcalRouter from "./gcal";
import twilioRouter from "./twilio";
import integrationsRouter from "./integrations";
import storageRouter from "./storage";
import { requireOwner } from "../middlewares/requireOwner";
import { logger } from "../lib/logger";

const router: IRouter = Router();

router.use(healthRouter);
router.use(authRouter);
router.use(quoteApprovalRouter);

router.use(requireOwner);

router.use(contactsRouter);
router.use(callLogsRouter);
router.use(calendarRouter);
router.use(emailsRouter);
router.use(projectsRouter);
router.use(buildsRouter);
router.use(documentsRouter);
router.use(invoicesRouter);
router.use(inventoryRouter);
router.use(notesRouter);
router.use(trashRouter);
router.use(dashboardRouter);
router.use(secretaryRouter);
router.use(settingsRouter);
router.use(gmailRouter);
router.use(gcalRouter);
router.use(twilioRouter);
router.use(integrationsRouter);
router.use(storageRouter);

router.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  logger.error({ err }, "Request failed");
  const status = (err as { status?: number }).status ?? 500;
  res.status(status).json({ error: err.message ?? "Internal server error" });
});

export default router;
