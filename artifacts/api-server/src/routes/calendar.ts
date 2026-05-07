import { Router, type IRouter } from "express";
import { db, calendarEventsTable, insertCalendarEventSchema, type CalendarEvent } from "@workspace/db";
import { and, asc, eq, gte, isNull, lte } from "drizzle-orm";
import { z } from "zod";
import { pushEventToGoogleCalendar } from "../lib/gcal";
import { isConnectorAvailable } from "../lib/connectors";
import { logger } from "../lib/logger";
import { isDemoMode } from "../lib/demoMode";

const router: IRouter = Router();

/**
 * When the same Google event lives on multiple subscribed calendars (e.g. you and a
 * shared calendar are both invited as attendees), Google returns the event on each
 * calendar's events feed — so it ends up stored as N separate rows with N different
 * externalIds but an identical underlying Google event id.
 *
 * For display, collapse those down to a single row. We pick the row whose calendar_id
 * matches the user's primary calendar when present, otherwise the first one. The
 * dropped rows are still preserved in the database (so calendar-specific operations
 * keep working) — this is purely a presentation layer dedupe.
 */
function dedupeSharedEvents(rows: CalendarEvent[]): CalendarEvent[] {
  const groups = new Map<string, CalendarEvent[]>();
  const ungrouped: CalendarEvent[] = [];
  for (const r of rows) {
    if (r.source === "gcal" && r.externalId && r.externalId.startsWith("gcal:")) {
      // externalId is `gcal:<calendarId>:<eventId>`. Group by the trailing eventId.
      const lastColon = r.externalId.lastIndexOf(":");
      if (lastColon > 4) {
        const eventId = r.externalId.slice(lastColon + 1);
        const list = groups.get(eventId) ?? [];
        list.push(r);
        groups.set(eventId, list);
        continue;
      }
    }
    ungrouped.push(r);
  }
  const picked: CalendarEvent[] = [];
  for (const list of groups.values()) {
    if (list.length === 1) {
      picked.push(list[0]!);
      continue;
    }
    // Prefer rows whose calendar_id looks like a real user account (contains @gmail
    // or doesn't end in a Google group suffix), then anything else.
    const sorted = [...list].sort((a, b) => {
      const aPersonal = a.calendarId?.endsWith("@gmail.com") ? 0 : 1;
      const bPersonal = b.calendarId?.endsWith("@gmail.com") ? 0 : 1;
      return aPersonal - bPersonal;
    });
    picked.push(sorted[0]!);
  }
  return [...ungrouped, ...picked].sort(
    (a, b) => a.startsAt.getTime() - b.startsAt.getTime(),
  );
}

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
    res.json(dedupeSharedEvents(rows));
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
    // Suppressed in demo mode so guest testers can't write to anyone's real calendar.
    if (row && (!data.source || data.source === "manual") && !isDemoMode()) {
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
    res.json(dedupeSharedEvents(rows));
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
    res.json(dedupeSharedEvents(rows));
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
