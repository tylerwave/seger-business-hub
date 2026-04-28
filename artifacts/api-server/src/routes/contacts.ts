import { Router, type IRouter } from "express";
import { db, contactsTable, insertContactSchema } from "@workspace/db";
import { and, desc, eq, ilike, isNull, or } from "drizzle-orm";
import { z } from "zod";

const router: IRouter = Router();

router.get("/contacts", async (req, res, next) => {
  try {
    const search = typeof req.query["search"] === "string" ? req.query["search"] : undefined;
    const conditions = [isNull(contactsTable.deletedAt)];
    if (search) {
      const sc = or(
        ilike(contactsTable.name, `%${search}%`),
        ilike(contactsTable.email, `%${search}%`),
        ilike(contactsTable.phone, `%${search}%`),
        ilike(contactsTable.company, `%${search}%`),
      );
      if (sc) conditions.push(sc);
    }
    const rows = await db
      .select()
      .from(contactsTable)
      .where(and(...conditions))
      .orderBy(contactsTable.name);
    res.json(rows);
  } catch (e) {
    next(e);
  }
});

router.post("/contacts", async (req, res, next) => {
  try {
    const data = insertContactSchema.parse(req.body);
    const [row] = await db.insert(contactsTable).values(data).returning();
    res.json(row);
  } catch (e) {
    next(e);
  }
});

router.get("/contacts/:id", async (req, res, next) => {
  try {
    const id = z.coerce.number().parse(req.params["id"]);
    const [row] = await db
      .select()
      .from(contactsTable)
      .where(and(eq(contactsTable.id, id), isNull(contactsTable.deletedAt)));
    if (!row) {
      res.status(404).json({ error: "Not found" });
      return;
    }
    res.json(row);
  } catch (e) {
    next(e);
  }
});

router.patch("/contacts/:id", async (req, res, next) => {
  try {
    const id = z.coerce.number().parse(req.params["id"]);
    const data = insertContactSchema.partial().parse(req.body);
    const [row] = await db
      .update(contactsTable)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(contactsTable.id, id))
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

router.delete("/contacts/:id", async (req, res, next) => {
  try {
    const id = z.coerce.number().parse(req.params["id"]);
    await db
      .update(contactsTable)
      .set({ deletedAt: new Date() })
      .where(eq(contactsTable.id, id));
    res.json({ success: true });
  } catch (e) {
    next(e);
  }
});

export default router;
