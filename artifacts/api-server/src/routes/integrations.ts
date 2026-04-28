import { Router, type IRouter } from "express";
import { db, integrationSyncTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { isConnectorAvailable } from "../lib/connectors";

const router: IRouter = Router();

async function getLastSync(provider: string): Promise<Date | null> {
  const [row] = await db
    .select()
    .from(integrationSyncTable)
    .where(eq(integrationSyncTable.provider, provider));
  return row?.lastSyncedAt ?? null;
}

router.get("/integrations/status", async (_req, res, next) => {
  try {
    const [gmail, googleCalendar, twilio] = await Promise.all([
      isConnectorAvailable("google-mail"),
      isConnectorAvailable("google-calendar"),
      isConnectorAvailable("twilio"),
    ]);
    const [lastEmailSync, lastCalendarSync, lastTwilioSync] = await Promise.all([
      getLastSync("gmail"),
      getLastSync("google-calendar"),
      getLastSync("twilio"),
    ]);
    res.json({
      gmail,
      googleCalendar,
      twilio,
      gmailAccount: null,
      lastEmailSync: lastEmailSync ? lastEmailSync.toISOString() : null,
      lastCalendarSync: lastCalendarSync ? lastCalendarSync.toISOString() : null,
      lastTwilioSync: lastTwilioSync ? lastTwilioSync.toISOString() : null,
    });
  } catch (e) {
    next(e);
  }
});

export default router;
