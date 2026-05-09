import { Router, type IRouter } from "express";
import {
  db,
  emailsTable,
  calendarEventsTable,
  callLogsTable,
  contactsTable,
  documentsTable,
  profileTable,
} from "@workspace/db";
import { and, asc, desc, eq, gte, isNull, lte } from "drizzle-orm";
import { openai } from "@workspace/integrations-openai-ai-server";

const router: IRouter = Router();

async function buildContext() {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const end = new Date();
  end.setHours(23, 59, 59, 999);
  const upcoming = new Date();
  upcoming.setDate(upcoming.getDate() + 7);

  const [emails, todaysEvents, upcomingEvents, todaysCalls, followUps, recentContacts, recentDocs] =
    await Promise.all([
      db
        .select()
        .from(emailsTable)
        .where(and(isNull(emailsTable.deletedAt), eq(emailsTable.archived, false)))
        .orderBy(desc(emailsTable.receivedAt))
        .limit(20),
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
        .select()
        .from(calendarEventsTable)
        .where(
          and(
            isNull(calendarEventsTable.deletedAt),
            gte(calendarEventsTable.startsAt, end),
            lte(calendarEventsTable.startsAt, upcoming),
          ),
        )
        .orderBy(asc(calendarEventsTable.startsAt))
        .limit(15),
      db
        .select()
        .from(callLogsTable)
        .where(
          and(
            isNull(callLogsTable.deletedAt),
            gte(callLogsTable.occurredAt, start),
            lte(callLogsTable.occurredAt, end),
          ),
        )
        .orderBy(desc(callLogsTable.occurredAt)),
      db
        .select()
        .from(callLogsTable)
        .where(
          and(isNull(callLogsTable.deletedAt), eq(callLogsTable.followUpRequired, true)),
        )
        .orderBy(asc(callLogsTable.followUpAt))
        .limit(10),
      db
        .select()
        .from(contactsTable)
        .where(isNull(contactsTable.deletedAt))
        .orderBy(desc(contactsTable.updatedAt))
        .limit(15),
      db
        .select()
        .from(documentsTable)
        .where(isNull(documentsTable.deletedAt))
        .orderBy(desc(documentsTable.createdAt))
        .limit(20),
    ]);

  const fmt = (d: Date | null | undefined) => (d ? new Date(d).toISOString() : "");
  return [
    `Today's date: ${new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" })}`,
    "",
    "## Inbox (top 20, newest first)",
    ...emails.map(
      (e) =>
        `- [${e.priority}] ${e.read ? "" : "(unread) "}${e.fromName} <${e.fromEmail}> — ${e.subject}${e.aiSummary ? ` :: ${e.aiSummary}` : ""}`,
    ),
    "",
    "## Today's calendar",
    todaysEvents.length === 0
      ? "- (no events today)"
      : todaysEvents.map((ev) => `- ${fmt(ev.startsAt)} — ${ev.title}${ev.location ? ` @ ${ev.location}` : ""}`).join("\n"),
    "",
    "## Upcoming (next 7 days)",
    upcomingEvents.length === 0
      ? "- (none)"
      : upcomingEvents.map((ev) => `- ${fmt(ev.startsAt)} — ${ev.title}`).join("\n"),
    "",
    "## Today's calls",
    todaysCalls.length === 0
      ? "- (none)"
      : todaysCalls
          .map(
            (c) =>
              `- ${c.direction} ${c.status} — ${c.contactName} (${c.phoneNumber})${c.notes ? ` — ${c.notes}` : ""}`,
          )
          .join("\n"),
    "",
    "## Outstanding follow-ups",
    followUps.length === 0
      ? "- (none)"
      : followUps
          .map((c) => `- ${c.contactName} (${c.phoneNumber}) due ${fmt(c.followUpAt)}`)
          .join("\n"),
    "",
    "## Recent contacts",
    recentContacts
      .map((c) => `- ${c.name}${c.company ? ` (${c.company})` : ""} ${c.phone ?? ""} ${c.email ?? ""}`)
      .join("\n"),
    "",
    "## Recent documents (top 20, newest first)",
    recentDocs.length === 0
      ? "- (none)"
      : recentDocs
          .map(
            (d) =>
              `- ${d.filename}${d.aiDocType ? ` [${d.aiDocType}]` : ""}${d.aiParties ? ` — ${d.aiParties}` : ""}${d.aiAmount ? ` ${d.aiAmount}` : ""}${d.aiSummary ? ` :: ${d.aiSummary}` : ""}`,
          )
          .join("\n"),
  ].join("\n");
}

router.post("/secretary/chat", async (req, res, next) => {
  try {
    const message = String(req.body?.message ?? "").slice(0, 4000);
    const history = Array.isArray(req.body?.history) ? req.body.history.slice(-10) : [];
    if (!message.trim()) {
      res.status(400).json({ error: "message required" });
      return;
    }
    const ctx = await buildContext();
    const completion = await openai.chat.completions.create({
      model: "gpt-5.4",
      max_completion_tokens: 1200,
      messages: [
        {
          role: "system",
          content:
            "You are the executive secretary for Seger L. Tyler, owner of Yellow Rose Swag & Design, LLC in Elgin, SC. You help her triage email, manage her calendar, track calls, and keep her contact book and notes tidy. Be concise, calm, and decisive. Use plain prose with short bulleted lists when helpful. Never invent commitments, prices, or dates that are not in the provided context. If the user asks you to take an action you cannot perform yourself, give her the exact next click to make in the dashboard. Address her as 'Seger' or 'Ms. Tyler'.\n\nLIVE CONTEXT (truncated):\n\n" +
            ctx,
        },
        ...history.map((h: { role: string; content: string }) => ({
          role: h.role === "assistant" ? "assistant" : "user",
          content: String(h.content ?? ""),
        })),
        { role: "user", content: message },
      ],
    });
    const reply = completion.choices[0]?.message?.content ?? "";
    res.json({ reply });
  } catch (e) {
    next(e);
  }
});

function safeTimezone(tz: string | null | undefined): string {
  const candidate = tz || "America/New_York";
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: candidate });
    return candidate;
  } catch {
    return "America/New_York";
  }
}

function hourInZone(tz: string): number {
  return Number(
    new Intl.DateTimeFormat("en-US", {
      timeZone: tz,
      hour: "numeric",
      hour12: false,
    }).format(new Date()),
  );
}

async function loadOwnerTimezone(): Promise<string> {
  try {
    const [row] = await db.select().from(profileTable).limit(1);
    return safeTimezone(row?.timezone);
  } catch {
    return "America/New_York";
  }
}

function localBriefingFallback(tz: string): {
  greeting: string;
  summary: string;
  priorities: string[];
} {
  const hour = hourInZone(tz);
  const greeting =
    hour < 12
      ? "Good morning, Seger."
      : hour < 17
        ? "Good afternoon, Seger."
        : "Good evening, Seger.";
  return {
    greeting,
    summary:
      "Your AI briefing is taking a moment longer than usual. The dashboard below is fully up to date — everything you need is one glance away.",
    priorities: [
      "Scan the Priority Inbox for anything marked urgent.",
      "Confirm today's calendar matches your expectations.",
      "Clear any overdue follow-ups from the call log.",
    ],
  };
}

router.get("/secretary/briefing", async (_req, res) => {
  const tz = await loadOwnerTimezone();
  try {
    const ctx = await buildContext();
    const completion = await openai.chat.completions.create({
      model: "gpt-5.4",
      max_completion_tokens: 700,
      messages: [
        {
          role: "system",
          content: `You are Seger L. Tyler's executive secretary at Yellow Rose Swag & Design, LLC. Write a calm, professional morning briefing. Return strict JSON with keys: greeting (one short line addressing her by name based on the time of day in her timezone "${tz}"), summary (two to four sentence narrative of what today looks like), priorities (an array of 3 to 5 short imperative sentences, ordered by importance, each under 90 characters). No markdown, no emojis. Base everything ONLY on the live context.`,
        },
        { role: "user", content: ctx },
      ],
      response_format: { type: "json_object" },
    });
    const raw = completion.choices[0]?.message?.content ?? "{}";
    let parsed: { greeting?: string; summary?: string; priorities?: string[] } = {};
    try {
      parsed = JSON.parse(raw);
    } catch {
      parsed = {};
    }
    const fb = localBriefingFallback(tz);
    res.json({
      greeting: parsed.greeting || fb.greeting,
      summary: parsed.summary || fb.summary,
      priorities: Array.isArray(parsed.priorities) && parsed.priorities.length
        ? parsed.priorities.slice(0, 5)
        : fb.priorities,
      generatedAt: new Date().toISOString(),
    });
  } catch (err) {
    const fb = localBriefingFallback(tz);
    res.json({ ...fb, generatedAt: new Date().toISOString() });
  }
});

export default router;
