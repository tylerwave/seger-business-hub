import { Router, type IRouter } from "express";
import { db, emailsTable, insertEmailSchema } from "@workspace/db";
import { and, desc, eq, ilike, isNull, or } from "drizzle-orm";
import { z } from "zod";
import { openai } from "@workspace/integrations-openai-ai-server";

const router: IRouter = Router();

router.get("/emails", async (req, res, next) => {
  try {
    const priority = typeof req.query["priority"] === "string" ? req.query["priority"] : undefined;
    const category = typeof req.query["category"] === "string" ? req.query["category"] : undefined;
    const search = typeof req.query["search"] === "string" ? req.query["search"] : undefined;
    const conditions = [isNull(emailsTable.deletedAt), eq(emailsTable.archived, false)];
    if (priority) conditions.push(eq(emailsTable.priority, priority));
    if (category) conditions.push(eq(emailsTable.category, category));
    if (search) {
      const s = `%${search}%`;
      const searchCond = or(
        ilike(emailsTable.subject, s),
        ilike(emailsTable.fromName, s),
        ilike(emailsTable.fromEmail, s),
        ilike(emailsTable.body, s),
      );
      if (searchCond) conditions.push(searchCond);
    }
    const rows = await db
      .select()
      .from(emailsTable)
      .where(and(...conditions))
      .orderBy(desc(emailsTable.receivedAt));
    res.json(rows);
  } catch (e) {
    next(e);
  }
});

router.post("/emails", async (req, res, next) => {
  try {
    const body = {
      ...req.body,
      receivedAt: req.body?.receivedAt ? new Date(req.body.receivedAt) : new Date(),
    };
    const data = insertEmailSchema.parse(body);
    const [row] = await db.insert(emailsTable).values(data).returning();
    res.json(row);
  } catch (e) {
    next(e);
  }
});

router.get("/emails/grouped", async (_req, res, next) => {
  try {
    const rows = await db
      .select()
      .from(emailsTable)
      .where(and(isNull(emailsTable.deletedAt), eq(emailsTable.archived, false)))
      .orderBy(desc(emailsTable.receivedAt));
    const grouped = {
      urgent: rows.filter((r) => r.priority === "urgent"),
      high: rows.filter((r) => r.priority === "high"),
      normal: rows.filter((r) => r.priority === "normal"),
      low: rows.filter((r) => r.priority === "low"),
    };
    const counts = {
      total: rows.length,
      unread: rows.filter((r) => !r.read).length,
      urgent: grouped.urgent.length,
      high: grouped.high.length,
      normal: grouped.normal.length,
      low: grouped.low.length,
    };
    res.json({ ...grouped, counts });
  } catch (e) {
    next(e);
  }
});

router.patch("/emails/:id", async (req, res, next) => {
  try {
    const id = z.coerce.number().parse(req.params["id"]);
    const data = insertEmailSchema.partial().parse(req.body);
    const [row] = await db
      .update(emailsTable)
      .set(data)
      .where(eq(emailsTable.id, id))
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

router.delete("/emails/:id", async (req, res, next) => {
  try {
    const id = z.coerce.number().parse(req.params["id"]);
    await db
      .update(emailsTable)
      .set({ deletedAt: new Date() })
      .where(eq(emailsTable.id, id));
    res.json({ success: true });
  } catch (e) {
    next(e);
  }
});

router.post("/emails/:id/triage", async (req, res, next) => {
  try {
    const id = z.coerce.number().parse(req.params["id"]);
    const [email] = await db.select().from(emailsTable).where(eq(emailsTable.id, id));
    if (!email) {
      res.status(404).json({ error: "Not found" });
      return;
    }
    const completion = await openai.chat.completions.create({
      model: "gpt-5.4",
      max_completion_tokens: 800,
      messages: [
        {
          role: "system",
          content:
            "You are the executive assistant for Seger L. Tyler at Yellow Rose Swag & Design, LLC. You triage emails for her. Return strict JSON only with keys: priority (one of: urgent, high, normal, low), category (one of: client, prospect, vendor, internal, billing, newsletter, personal, spam), summary (one to two sentence executive summary, no greetings, no fluff). Use 'urgent' only when there is a clear deadline today or the sender is paying client with an active issue.",
        },
        {
          role: "user",
          content: `From: ${email.fromName} <${email.fromEmail}>\nSubject: ${email.subject}\n\n${email.body}`,
        },
      ],
      response_format: { type: "json_object" },
    });
    const raw = completion.choices[0]?.message?.content ?? "{}";
    let parsed: { priority?: string; category?: string; summary?: string } = {};
    try {
      parsed = JSON.parse(raw);
    } catch {
      parsed = { summary: raw };
    }
    const validPriorities = ["urgent", "high", "normal", "low"];
    const priority = validPriorities.includes(parsed.priority ?? "")
      ? (parsed.priority as string)
      : email.priority;
    const category = parsed.category || email.category;
    const summary = parsed.summary || "";
    const [updated] = await db
      .update(emailsTable)
      .set({ priority, category, aiSummary: summary })
      .where(eq(emailsTable.id, id))
      .returning();
    res.json({ priority, category, summary, email: updated });
  } catch (e) {
    next(e);
  }
});

router.post("/emails/:id/draft-reply", async (req, res, next) => {
  try {
    const id = z.coerce.number().parse(req.params["id"]);
    const [email] = await db.select().from(emailsTable).where(eq(emailsTable.id, id));
    if (!email) {
      res.status(404).json({ error: "Not found" });
      return;
    }
    const tone = typeof req.body?.tone === "string" ? req.body.tone : "professional and warm";
    const instructions =
      typeof req.body?.instructions === "string" && req.body.instructions
        ? req.body.instructions
        : "Acknowledge the message and propose a clear next step.";
    const completion = await openai.chat.completions.create({
      model: "gpt-5.4",
      max_completion_tokens: 1200,
      messages: [
        {
          role: "system",
          content:
            "You draft email replies for Seger L. Tyler, owner of Yellow Rose Swag & Design, LLC in Elgin, SC. Sign off as 'Seger L. Tyler — Yellow Rose Swag & Design, LLC'. Return strict JSON: { subject: string, body: string }. Body is plain text with paragraph breaks. Never invent commitments, prices, or dates not in the source email or instructions.",
        },
        {
          role: "user",
          content: `Tone: ${tone}\nInstructions: ${instructions}\n\n--- Original email ---\nFrom: ${email.fromName} <${email.fromEmail}>\nSubject: ${email.subject}\n\n${email.body}`,
        },
      ],
      response_format: { type: "json_object" },
    });
    const raw = completion.choices[0]?.message?.content ?? "{}";
    let parsed: { subject?: string; body?: string } = {};
    try {
      parsed = JSON.parse(raw);
    } catch {
      parsed = { body: raw };
    }
    const subject = parsed.subject || `Re: ${email.subject}`;
    const body = parsed.body || "";
    res.json({ subject, body, toEmail: email.fromEmail });
  } catch (e) {
    next(e);
  }
});

export default router;
