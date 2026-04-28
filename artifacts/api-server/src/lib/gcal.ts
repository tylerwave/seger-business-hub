import { connectors, setSyncState } from "./connectors";
import { db, calendarEventsTable } from "@workspace/db";
import { eq } from "drizzle-orm";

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

export interface GcalSyncSummary {
  imported: number;
  updated: number;
  total: number;
}

export async function syncGoogleCalendarEvents(): Promise<GcalSyncSummary> {
  const timeMin = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
  const timeMax = new Date(Date.now() + 60 * 24 * 60 * 60 * 1000).toISOString();
  const url = `/calendar/v3/calendars/primary/events?timeMin=${encodeURIComponent(timeMin)}&timeMax=${encodeURIComponent(timeMax)}&singleEvents=true&orderBy=startTime&maxResults=100`;
  const r = await connectors.proxy("google-calendar", url, { method: "GET" });
  if (!r.ok) throw new Error(`Calendar list failed: ${r.status}`);
  const json = (await r.json()) as { items?: GCalEvent[] };
  const items = json.items ?? [];

  let imported = 0;
  let updated = 0;

  for (const ev of items) {
    if (ev.status === "cancelled") continue;
    const startsAtStr = ev.start?.dateTime || ev.start?.date;
    const endsAtStr = ev.end?.dateTime || ev.end?.date;
    if (!startsAtStr || !endsAtStr) continue;
    const startsAt = new Date(startsAtStr);
    const endsAt = new Date(endsAtStr);
    const allDay = !ev.start?.dateTime;
    const attendees = (ev.attendees || [])
      .map((a) => a.displayName || a.email)
      .filter(Boolean)
      .join(", ") || null;

    const externalId = `gcal:${ev.id}`;
    const values = {
      externalId,
      source: "gcal",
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

  await setSyncState({ provider: "google-calendar", cursor: new Date().toISOString() });
  return { imported, updated, total: items.length };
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
  const externalId = `gcal:${created.id}`;
  await db
    .update(calendarEventsTable)
    .set({ externalId, source: "gcal" })
    .where(eq(calendarEventsTable.id, eventId));
  return externalId;
}
