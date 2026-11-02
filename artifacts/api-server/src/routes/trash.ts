import { Router, type IRouter } from "express";
import {
  db,
  emailsTable,
  contactsTable,
  callLogsTable,
  projectFoldersTable,
  calendarEventsTable,
  notesTable,
  buildsTable,
  documentsTable,
  invoicesTable,
} from "@workspace/db";
import { and, desc, eq, isNotNull, sql } from "drizzle-orm";
import { z } from "zod";

const router: IRouter = Router();

const TYPES = ["email", "contact", "call", "project", "event", "note", "build", "document", "invoice"] as const;
type EntityType = (typeof TYPES)[number];

const typeSchema = z.enum(TYPES);

function tableFor(type: EntityType) {
  switch (type) {
    case "email":
      return emailsTable;
    case "contact":
      return contactsTable;
    case "call":
      return callLogsTable;
    case "project":
      return projectFoldersTable;
    case "event":
      return calendarEventsTable;
    case "note":
      return notesTable;
    case "build":
      return buildsTable;
    case "document":
      return documentsTable;
    case "invoice":
      return invoicesTable;
  }
}

router.get("/trash", async (_req, res, next) => {
  try {
    const [emails, contacts, calls, projects, events, notes, builds, documents, invoices] = await Promise.all([
      db
        .select({
          id: emailsTable.id,
          title: emailsTable.subject,
          subtitle: emailsTable.fromName,
          deletedAt: emailsTable.deletedAt,
        })
        .from(emailsTable)
        .where(isNotNull(emailsTable.deletedAt))
        .orderBy(desc(emailsTable.deletedAt)),
      db
        .select({
          id: contactsTable.id,
          title: contactsTable.name,
          subtitle: contactsTable.company,
          deletedAt: contactsTable.deletedAt,
        })
        .from(contactsTable)
        .where(isNotNull(contactsTable.deletedAt))
        .orderBy(desc(contactsTable.deletedAt)),
      db
        .select({
          id: callLogsTable.id,
          title: callLogsTable.contactName,
          subtitle: callLogsTable.phoneNumber,
          deletedAt: callLogsTable.deletedAt,
        })
        .from(callLogsTable)
        .where(isNotNull(callLogsTable.deletedAt))
        .orderBy(desc(callLogsTable.deletedAt)),
      db
        .select({
          id: projectFoldersTable.id,
          title: projectFoldersTable.name,
          subtitle: projectFoldersTable.color,
          deletedAt: projectFoldersTable.deletedAt,
        })
        .from(projectFoldersTable)
        .where(isNotNull(projectFoldersTable.deletedAt))
        .orderBy(desc(projectFoldersTable.deletedAt)),
      db
        .select({
          id: calendarEventsTable.id,
          title: calendarEventsTable.title,
          subtitle: calendarEventsTable.location,
          deletedAt: calendarEventsTable.deletedAt,
        })
        .from(calendarEventsTable)
        .where(isNotNull(calendarEventsTable.deletedAt))
        .orderBy(desc(calendarEventsTable.deletedAt)),
      db
        .select({
          id: notesTable.id,
          title: notesTable.title,
          subtitle: notesTable.tags,
          deletedAt: notesTable.deletedAt,
        })
        .from(notesTable)
        .where(isNotNull(notesTable.deletedAt))
        .orderBy(desc(notesTable.deletedAt)),
      db
        .select({
          id: buildsTable.id,
          title: buildsTable.name,
          subtitle: buildsTable.status,
          deletedAt: buildsTable.deletedAt,
        })
        .from(buildsTable)
        .where(isNotNull(buildsTable.deletedAt))
        .orderBy(desc(buildsTable.deletedAt)),
      db
        .select({
          id: documentsTable.id,
          title: documentsTable.filename,
          subtitle: documentsTable.aiDocType,
          deletedAt: documentsTable.deletedAt,
        })
        .from(documentsTable)
        .where(isNotNull(documentsTable.deletedAt))
        .orderBy(desc(documentsTable.deletedAt)),
      db
        .select({
          id: invoicesTable.id,
          title: sql<string>`case when ${invoicesTable.documentType} = 'quote' then ${invoicesTable.quoteNumber} else ${invoicesTable.invoiceNumber} end`,
          subtitle: invoicesTable.customerName,
          deletedAt: invoicesTable.deletedAt,
        })
        .from(invoicesTable)
        .where(isNotNull(invoicesTable.deletedAt))
        .orderBy(desc(invoicesTable.deletedAt)),
    ]);

    const total =
      emails.length +
      contacts.length +
      calls.length +
      projects.length +
      events.length +
      notes.length +
      builds.length +
      documents.length +
      invoices.length;

    res.json({
      total,
      emails,
      contacts,
      calls,
      projects,
      events,
      notes,
      builds,
      documents,
      invoices,
    });
  } catch (e) {
    next(e);
  }
});

router.post("/trash/restore/:type/:id", async (req, res, next) => {
  try {
    const type = typeSchema.parse(req.params["type"]);
    const id = z.coerce.number().parse(req.params["id"]);
    const table = tableFor(type);
    // Only act on rows that are actually in the trash, so we never silently
    // mutate a live row via a stale id.
    const result = await db
      .update(table)
      .set({ deletedAt: null })
      .where(and(eq(table.id, id), isNotNull(table.deletedAt)))
      .returning({ id: table.id });
    if (result.length === 0) {
      res.status(404).json({ error: "Item not found in trash" });
      return;
    }
    res.json({ success: true });
  } catch (e) {
    next(e);
  }
});

router.delete("/trash/forever/:type/:id", async (req, res, next) => {
  try {
    const type = typeSchema.parse(req.params["type"]);
    const id = z.coerce.number().parse(req.params["id"]);
    const table = tableFor(type);
    // Permanent delete is only allowed on rows already in the trash. Never
    // hard-delete a live record from this endpoint.
    const result = await db
      .delete(table)
      .where(and(eq(table.id, id), isNotNull(table.deletedAt)))
      .returning({ id: table.id });
    if (result.length === 0) {
      res.status(404).json({ error: "Item not found in trash" });
      return;
    }
    res.json({ success: true });
  } catch (e) {
    next(e);
  }
});

router.post("/trash/empty", async (_req, res, next) => {
  try {
    const counts = await Promise.all(
      TYPES.map(async (t) => {
        const table = tableFor(t);
        const result = await db.delete(table).where(isNotNull(table.deletedAt));
        return { type: t, count: result.rowCount ?? 0 };
      }),
    );
    const total = counts.reduce((sum, c) => sum + c.count, 0);
    res.json({ success: true, total, counts });
  } catch (e) {
    next(e);
  }
});

export default router;
