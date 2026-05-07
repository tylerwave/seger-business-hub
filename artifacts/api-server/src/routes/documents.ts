import { Router, type IRouter } from "express";
import { db, documentsTable, insertDocumentSchema } from "@workspace/db";
import { and, desc, eq, isNull, sql } from "drizzle-orm";
import { z } from "zod";
import { analyzeDocument } from "../lib/documentAnalyzer";

const router: IRouter = Router();

router.get("/documents", async (req, res, next) => {
  try {
    const filters = [isNull(documentsTable.deletedAt)];
    const contactId = req.query["contactId"];
    const buildId = req.query["buildId"];
    const projectFolderId = req.query["projectFolderId"];
    const callId = req.query["callId"];
    if (contactId) filters.push(eq(documentsTable.contactId, Number(contactId)));
    if (buildId) filters.push(eq(documentsTable.buildId, Number(buildId)));
    if (projectFolderId) filters.push(eq(documentsTable.projectFolderId, Number(projectFolderId)));
    if (callId) filters.push(eq(documentsTable.callId, Number(callId)));
    const rows = await db
      .select()
      .from(documentsTable)
      .where(and(...filters))
      .orderBy(desc(documentsTable.createdAt));
    res.json(rows);
  } catch (e) {
    next(e);
  }
});

router.post("/documents", async (req, res, next) => {
  try {
    const data = insertDocumentSchema.parse(req.body);
    const [row] = await db.insert(documentsTable).values(data).returning();
    res.json(row);

    // Fire-and-forget AI analysis so the upload feels instant.
    void (async () => {
      try {
        const result = await analyzeDocument(row.objectPath, row.contentType, row.filename);
        const mergedTags = Array.from(new Set([...(row.tags ?? []), ...result.tags]));
        await db
          .update(documentsTable)
          .set({
            aiSummary: result.summary,
            aiDocType: result.docType,
            aiParties: result.parties,
            aiAmount: result.amount,
            aiDate: result.date,
            aiAnalyzedAt: new Date(),
            tags: mergedTags,
            updatedAt: new Date(),
          })
          .where(eq(documentsTable.id, row.id));
      } catch (err) {
        req.log.warn({ err, id: row.id }, "Background document analysis failed");
      }
    })();
  } catch (e) {
    next(e);
  }
});

router.get("/documents/:id", async (req, res, next) => {
  try {
    const id = z.coerce.number().parse(req.params["id"]);
    const [row] = await db
      .select()
      .from(documentsTable)
      .where(and(eq(documentsTable.id, id), isNull(documentsTable.deletedAt)));
    if (!row) {
      res.status(404).json({ error: "Not found" });
      return;
    }
    res.json(row);
  } catch (e) {
    next(e);
  }
});

router.patch("/documents/:id", async (req, res, next) => {
  try {
    const id = z.coerce.number().parse(req.params["id"]);
    const data = insertDocumentSchema.partial().parse(req.body);
    const [row] = await db
      .update(documentsTable)
      .set({ ...data, updatedAt: new Date() })
      .where(and(eq(documentsTable.id, id), isNull(documentsTable.deletedAt)))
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

router.delete("/documents/:id", async (req, res, next) => {
  try {
    const id = z.coerce.number().parse(req.params["id"]);
    const [row] = await db
      .update(documentsTable)
      .set({ deletedAt: new Date() })
      .where(and(eq(documentsTable.id, id), isNull(documentsTable.deletedAt)))
      .returning({ id: documentsTable.id });
    if (!row) {
      res.status(404).json({ error: "Not found" });
      return;
    }
    res.json({ success: true });
  } catch (e) {
    next(e);
  }
});

router.post("/documents/:id/analyze", async (req, res, next) => {
  try {
    const id = z.coerce.number().parse(req.params["id"]);
    const [row] = await db
      .select()
      .from(documentsTable)
      .where(and(eq(documentsTable.id, id), isNull(documentsTable.deletedAt)));
    if (!row) {
      res.status(404).json({ error: "Not found" });
      return;
    }
    const result = await analyzeDocument(row.objectPath, row.contentType, row.filename);
    const mergedTags = Array.from(new Set([...(row.tags ?? []), ...result.tags]));
    const [updated] = await db
      .update(documentsTable)
      .set({
        aiSummary: result.summary,
        aiDocType: result.docType,
        aiParties: result.parties,
        aiAmount: result.amount,
        aiDate: result.date,
        aiAnalyzedAt: new Date(),
        tags: mergedTags,
        updatedAt: new Date(),
      })
      .where(eq(documentsTable.id, id))
      .returning();
    res.json(updated);
  } catch (e) {
    next(e);
  }
});

router.get("/storage/quota", async (_req, res, next) => {
  try {
    const [row] = await db
      .select({
        documentCount: sql<number>`count(*)::int`,
        totalBytes: sql<number>`coalesce(sum(${documentsTable.sizeBytes}), 0)::bigint`,
      })
      .from(documentsTable)
      .where(isNull(documentsTable.deletedAt));
    res.json({
      documentCount: Number(row?.documentCount ?? 0),
      totalBytes: Number(row?.totalBytes ?? 0),
    });
  } catch (e) {
    next(e);
  }
});

export default router;
