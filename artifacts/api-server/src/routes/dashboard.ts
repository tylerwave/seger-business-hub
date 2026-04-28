import { Router, type IRouter } from "express";
import {
  db,
  emailsTable,
  calendarEventsTable,
  callLogsTable,
  contactsTable,
  notesTable,
  projectFoldersTable,
} from "@workspace/db";
import { and, asc, eq, gte, isNull, lte, sql } from "drizzle-orm";

const router: IRouter = Router();

router.get("/dashboard/summary", async (_req, res, next) => {
  try {
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    const end = new Date();
    end.setHours(23, 59, 59, 999);
    const now = new Date();

    const [
      unreadEmailsRow,
      urgentEmailsRow,
      todaysEvents,
      callsTodayRow,
      missedCallsRow,
      followUpsRow,
      contactsRow,
      notesRow,
      foldersRow,
      nextEvent,
    ] = await Promise.all([
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(emailsTable)
        .where(
          and(
            isNull(emailsTable.deletedAt),
            eq(emailsTable.read, false),
            eq(emailsTable.archived, false),
          ),
        ),
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(emailsTable)
        .where(
          and(
            isNull(emailsTable.deletedAt),
            eq(emailsTable.priority, "urgent"),
            eq(emailsTable.archived, false),
          ),
        ),
      db
        .select()
        .from(calendarEventsTable)
        .where(
          and(
            isNull(calendarEventsTable.deletedAt),
            gte(calendarEventsTable.startsAt, start),
            lte(calendarEventsTable.startsAt, end),
          ),
        )
        .orderBy(asc(calendarEventsTable.startsAt)),
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(callLogsTable)
        .where(
          and(
            isNull(callLogsTable.deletedAt),
            gte(callLogsTable.occurredAt, start),
            lte(callLogsTable.occurredAt, end),
          ),
        ),
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(callLogsTable)
        .where(and(isNull(callLogsTable.deletedAt), eq(callLogsTable.status, "missed"))),
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(callLogsTable)
        .where(
          and(isNull(callLogsTable.deletedAt), eq(callLogsTable.followUpRequired, true)),
        ),
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(contactsTable)
        .where(isNull(contactsTable.deletedAt)),
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(notesTable)
        .where(isNull(notesTable.deletedAt)),
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(projectFoldersTable)
        .where(isNull(projectFoldersTable.deletedAt)),
      db
        .select()
        .from(calendarEventsTable)
        .where(
          and(
            isNull(calendarEventsTable.deletedAt),
            gte(calendarEventsTable.startsAt, now),
          ),
        )
        .orderBy(asc(calendarEventsTable.startsAt))
        .limit(1),
    ]);

    res.json({
      unreadEmails: Number(unreadEmailsRow[0]?.count ?? 0),
      urgentEmails: Number(urgentEmailsRow[0]?.count ?? 0),
      todaysEvents: todaysEvents.length,
      nextEventTitle: nextEvent[0]?.title ?? null,
      nextEventStartsAt: nextEvent[0]?.startsAt
        ? nextEvent[0].startsAt.toISOString()
        : null,
      callsToday: Number(callsTodayRow[0]?.count ?? 0),
      missedCalls: Number(missedCallsRow[0]?.count ?? 0),
      followUpsToday: Number(followUpsRow[0]?.count ?? 0),
      contactCount: Number(contactsRow[0]?.count ?? 0),
      notesCount: Number(notesRow[0]?.count ?? 0),
      projectFolderCount: Number(foldersRow[0]?.count ?? 0),
    });
  } catch (e) {
    next(e);
  }
});

export default router;
