import { connectors, setSyncState } from "./connectors";
import { db, calendarEventsTable } from "@workspace/db";
import { and, eq, isNull, like, notLike, sql } from "drizzle-orm";

interface GCalEvent {
  id: string;
  summary?: string;
  description?: string;
  location?: string;
  start?: { dateTime?: string; date?: string };
  end?: { dateTime?: string; date?: string };
  attendees?: { email?: string; displayName?: string }[];
  status?: string;
}

interface GCalListEntry {
  id: string;
  summary?: string;
  primary?: boolean;
  accessRole?: string;
  selected?: boolean;
  hidden?: boolean;
}

export interface GcalSyncSummary {
  imported: number;
  updated: number;
  total: number;
  calendars: number;
}

async function listRelevantCalendars(): Promise<GCalListEntry[]> {
  const r = await connectors.proxy(
    "google-calendar",
    "/calendar/v3/users/me/calendarList?showHidden=false&minAccessRole=reader",
    { method: "GET" },
  );
  if (!r.ok) {
    const body = await r.text().catch(() => "");
    throw new Error(`calendarList failed: ${r.status} ${body.slice(0, 300)}`);
  }
  const json = (await r.json()) as { items?: GCalListEntry[] };
  const items = json.items ?? [];
  return items.filter((c) => {
    if (c.hidden) return false;
    // Skip Google's auto-generated holiday and birthday calendars to avoid noise.
    if (c.id?.endsWith("@group.v.calendar.google.com")) return false;
    if (c.id === "addressbook#contacts@group.v.calendar.google.com") return false;
    return true;
  });
}

async function getPrimaryCalendarId(): Promise<string | null> {
  try {
    const r = await connectors.proxy("google-calendar", "/calendar/v3/calendars/primary", {
      method: "GET",
    });
    if (!r.ok) return null;
    const j = (await r.json()) as { id?: string };
    return j.id ?? null;
  } catch {
    return null;
  }
}

/**
 * Rewrite any pre-multi-calendar rows (`external_id LIKE 'gcal:<eventid>'` with no embedded
 * calendar id) so they match the new `gcal:<calendarId>:<eventId>` format used by the sync
 * upsert. Without this, the next sync would treat every legacy row as new and duplicate it.
 *
 * Idempotent: only updates rows where calendar_id is NULL and external_id is in the legacy
 * shape. Re-runs are no-ops once migrated.
 */
async function migrateLegacyExternalIds(primaryCalendarId: string): Promise<void> {
  await db
    .update(calendarEventsTable)
    .set({
      calendarId: primaryCalendarId,
      externalId: sql`'gcal:' || ${primaryCalendarId} || ':' || substring(${calendarEventsTable.externalId} from 6)`,
    })
    .where(
      and(
        eq(calendarEventsTable.source, "gcal"),
        isNull(calendarEventsTable.calendarId),
        like(calendarEventsTable.externalId, "gcal:%"),
        // Legacy rows have no second colon after the `gcal:` prefix.
        notLike(calendarEventsTable.externalId, "gcal:%:%"),
      ),
    );
}

export async function syncGoogleCalendarEvents(): Promise<GcalSyncSummary> {
  const timeMin = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
  const timeMax = new Date(Date.now() + 60 * 24 * 60 * 60 * 1000).toISOString();

  // Self-migration: bring any pre-multi-calendar rows up to the new externalId format
  // before we run the upsert loop, otherwise the loop would re-insert them as duplicates.
  const primaryCalendarId = await getPrimaryCalendarId();
  if (primaryCalendarId) {
    await migrateLegacyExternalIds(primaryCalendarId);
  }

  const calendars = await listRelevantCalendars();

  let imported = 0;
  let updated = 0;
  let total = 0;

  for (const cal of calendars) {
    const url = `/calendar/v3/calendars/${encodeURIComponent(cal.id)}/events?timeMin=${encodeURIComponent(
      timeMin,
    )}&timeMax=${encodeURIComponent(timeMax)}&singleEvents=true&orderBy=startTime&maxResults=100`;
    const r = await connectors.proxy("google-calendar", url, { method: "GET" });
    if (!r.ok) {
      // Don't abort the whole sync if one calendar fails; just skip it.
      continue;
    }
    const json = (await r.json()) as { items?: GCalEvent[] };
    const items = json.items ?? [];
    total += items.length;

    for (const ev of items) {
      if (ev.status === "cancelled") continue;
      const startsAtStr = ev.start?.dateTime || ev.start?.date;
      const endsAtStr = ev.end?.dateTime || ev.end?.date;
      if (!startsAtStr || !endsAtStr) continue;
      const startsAt = new Date(startsAtStr);
      const endsAt = new Date(endsAtStr);
      const allDay = !ev.start?.dateTime;
      const attendees =
        (ev.attendees || [])
          .map((a) => a.displayName || a.email)
          .filter(Boolean)
          .join(", ") || null;

      const externalId = `gcal:${cal.id}:${ev.id}`;
      const values = {
        externalId,
        source: "gcal",
        calendarId: cal.id,
        title: ev.summary || "(no title)",
        description: ev.description || null,
        location: ev.location || null,
        attendees,
        category: "meeting",
        startsAt,
        endsAt,
        allDay,
      };

      const existing = await db
        .select({ id: calendarEventsTable.id })
        .from(calendarEventsTable)
        .where(eq(calendarEventsTable.externalId, externalId));

      if (existing.length === 0) {
        await db.insert(calendarEventsTable).values(values);
        imported++;
      } else {
        await db
          .update(calendarEventsTable)
          .set({ ...values, updatedAt: new Date() })
          .where(eq(calendarEventsTable.externalId, externalId));
        updated++;
      }
    }
  }

  await setSyncState({ provider: "google-calendar", cursor: new Date().toISOString() });
  return { imported, updated, total, calendars: calendars.length };
}

export async function pushEventToGoogleCalendar(eventId: number): Promise<string | null> {
  const [ev] = await db
    .select()
    .from(calendarEventsTable)
    .where(eq(calendarEventsTable.id, eventId));
  if (!ev) return null;
  if (ev.externalId) return ev.externalId;

  const payload = {
    summary: ev.title,
    description: ev.description ?? undefined,
    location: ev.location ?? undefined,
    start: ev.allDay
      ? { date: ev.startsAt.toISOString().slice(0, 10) }
      : { dateTime: ev.startsAt.toISOString() },
    end: ev.allDay
      ? { date: ev.endsAt.toISOString().slice(0, 10) }
      : { dateTime: ev.endsAt.toISOString() },
  };
  const r = await connectors.proxy("google-calendar", "/calendar/v3/calendars/primary/events", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!r.ok) return null;
  const created = (await r.json()) as { id?: string };
  if (!created.id) return null;
  // Locally created events always land in the primary calendar. We require the primary id
  // so the externalId carries the canonical `gcal:<calendarId>:<eventId>` shape — never
  // persist a legacy id, since the next sync would treat it as a different event and
  // create a duplicate row.
  const primaryId = await getPrimaryCalendarId();
  if (!primaryId) {
    // The event is on Google's side, but we cannot safely persist its id locally yet.
    // The next sync will pick it up via the regular fan-out and store it correctly.
    return null;
  }
  const externalId = `gcal:${primaryId}:${created.id}`;
  await db
    .update(calendarEventsTable)
    .set({ externalId, source: "gcal", calendarId: primaryId })
    .where(eq(calendarEventsTable.id, eventId));
  return externalId;
}
