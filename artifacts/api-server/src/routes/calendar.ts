import { Router, type IRouter } from "express";
import { db, calendarEventsTable, insertCalendarEventSchema } from "@workspace/db";
import { and, asc, eq, gte, isNull, lte } from "drizzle-orm";
import { z } from "zod";
import { pushEventToGoogleCalendar } from "../lib/gcal";
import { isConnectorAvailable } from "../lib/connectors";
import { logger } from "../lib/logger";

const router: IRouter = Router();

router.get("/calendar/events", async (req, res, next) => {
  try {
    const fromStr = typeof req.query["from"] === "string" ? req.query["from"] : undefined;
    const toStr = typeof req.query["to"] === "string" ? req.query["to"] : undefined;
    const conditions = [isNull(calendarEventsTable.deletedAt)];
    if (fromStr) conditions.push(gte(calendarEventsTable.startsAt, new Date(fromStr)));
    if (toStr) conditions.push(lte(calendarEventsTable.startsAt, new Date(toStr)));
    const rows = await db
      .select()
      .from(calendarEventsTable)
      .where(and(...conditions))
      .orderBy(asc(calendarEventsTable.startsAt));
    res.json(rows);
  } catch (e) {
    next(e);
  }
});

router.post("/calendar/events", async (req, res, next) => {
  try {
    const body = {
      ...req.body,
      startsAt: req.body?.startsAt ? new Date(req.body.startsAt) : undefined,
      endsAt: req.body?.endsAt ? new Date(req.body.endsAt) : undefined,
    };
    const data = insertCalendarEventSchema.parse(body);
    const [row] = await db.insert(calendarEventsTable).values(data).returning();
    // Best-effort two-way sync: push manually-created events to Google Calendar.
    if (row && (!data.source || data.source === "manual")) {
      isConnectorAvailable("google-calendar")
        .then((ok) => (ok ? pushEventToGoogleCalendar(row.id) : null))
        .catch((err) => logger.warn({ err }, "two-way gcal push failed"));
    }
    res.json(row);
  } catch (e) {
    next(e);
  }
});

router.get("/calendar/events/today", async (_req, res, next) => {
  try {
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    const end = new Date();
    end.setHours(23, 59, 59, 999);
    const rows = await db
      .select()
      .from(calendarEventsTable)
      .where(
        and(
          isNull(calendarEventsTable.deletedAt),
          gte(calendarEventsTable.startsAt, start),
          lte(calendarEventsTable.startsAt, end),
        ),
      )
      .orderBy(asc(calendarEventsTable.startsAt));
    res.json(rows);
  } catch (e) {
    next(e);
  }
});

router.get("/calendar/events/upcoming", async (_req, res, next) => {
  try {
    const now = new Date();
    const horizon = new Date();
    horizon.setDate(horizon.getDate() + 14);
    const rows = await db
      .select()
      .from(calendarEventsTable)
      .where(
        and(
          isNull(calendarEventsTable.deletedAt),
          gte(calendarEventsTable.startsAt, now),
          lte(calendarEventsTable.startsAt, horizon),
        ),
      )
      .orderBy(asc(calendarEventsTable.startsAt))
      .limit(20);
    res.json(rows);
  } catch (e) {
    next(e);
  }
});

router.patch("/calendar/events/:id", async (req, res, next) => {
  try {
    const id = z.coerce.number().parse(req.params["id"]);
    const body = {
      ...req.body,
      startsAt: req.body?.startsAt ? new Date(req.body.startsAt) : undefined,
      endsAt: req.body?.endsAt ? new Date(req.body.endsAt) : undefined,
    };
    const data = insertCalendarEventSchema.partial().parse(body);
    const [row] = await db
      .update(calendarEventsTable)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(calendarEventsTable.id, id))
      .returning();
    if (!row) {
      res.status(404).json({ error: "Not found" });
      return;
    }
    res.json(row);
  } catch (e) {
    next(e);
  }
});

router.delete("/calendar/events/:id", async (req, res, next) => {
  try {
    const id = z.coerce.number().parse(req.params["id"]);
    await db
      .update(calendarEventsTable)
      .set({ deletedAt: new Date(), updatedAt: new Date() })
      .where(eq(calendarEventsTable.id, id));
    res.json({ success: true });
  } catch (e) {
    next(e);
  }
});

export default router;
