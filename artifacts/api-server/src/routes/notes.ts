import { Router, type IRouter } from "express";
import { db, notesTable, insertNoteSchema } from "@workspace/db";
import { and, desc, eq, ilike, isNull, or } from "drizzle-orm";
import { z } from "zod";

const router: IRouter = Router();

router.get("/notes", async (req, res, next) => {
  try {
    const folderIdRaw = req.query["folderId"];
    const search = typeof req.query["search"] === "string" ? req.query["search"] : undefined;
    const conditions = [isNull(notesTable.deletedAt)];
    if (folderIdRaw === "null" || folderIdRaw === "") {
      conditions.push(isNull(notesTable.folderId));
    } else if (folderIdRaw !== undefined) {
      conditions.push(eq(notesTable.folderId, z.coerce.number().parse(folderIdRaw)));
    }
    if (search) {
      const s = `%${search}%`;
      const sc = or(ilike(notesTable.title, s), ilike(notesTable.content, s));
      if (sc) conditions.push(sc);
    }
    const rows = await db
      .select()
      .from(notesTable)
      .where(and(...conditions))
      .orderBy(desc(notesTable.updatedAt));
    res.json(rows);
  } catch (e) {
    next(e);
  }
});

router.post("/notes", async (req, res, next) => {
  try {
    const data = insertNoteSchema.parse(req.body);
    const [row] = await db.insert(notesTable).values(data).returning();
    res.json(row);
  } catch (e) {
    next(e);
  }
});

router.get("/notes/recent", async (_req, res, next) => {
  try {
    const rows = await db
      .select()
      .from(notesTable)
      .where(isNull(notesTable.deletedAt))
      .orderBy(desc(notesTable.updatedAt))
      .limit(8);
    res.json(rows);
  } catch (e) {
    next(e);
  }
});

router.get("/notes/:id", async (req, res, next) => {
  try {
    const id = z.coerce.number().parse(req.params["id"]);
    const [row] = await db
      .select()
      .from(notesTable)
      .where(and(eq(notesTable.id, id), isNull(notesTable.deletedAt)));
    if (!row) {
      res.status(404).json({ error: "Not found" });
      return;
    }
    res.json(row);
  } catch (e) {
    next(e);
  }
});

router.patch("/notes/:id", async (req, res, next) => {
  try {
    const id = z.coerce.number().parse(req.params["id"]);
    const data = insertNoteSchema.partial().parse(req.body);
    const [row] = await db
      .update(notesTable)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(notesTable.id, id))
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

router.delete("/notes/:id", async (req, res, next) => {
  try {
    const id = z.coerce.number().parse(req.params["id"]);
    await db
      .update(notesTable)
      .set({ deletedAt: new Date(), updatedAt: new Date() })
      .where(eq(notesTable.id, id));
    res.json({ success: true });
  } catch (e) {
    next(e);
  }
});

export default router;
