import { Router, type IRouter } from "express";
import { db, contactsTable, insertContactSchema } from "@workspace/db";
import { and, desc, eq, ilike, or } from "drizzle-orm";
import { z } from "zod";

const router: IRouter = Router();

router.get("/contacts", async (req, res, next) => {
  try {
    const search = typeof req.query["search"] === "string" ? req.query["search"] : undefined;
    const where = search
      ? or(
          ilike(contactsTable.name, `%${search}%`),
          ilike(contactsTable.email, `%${search}%`),
          ilike(contactsTable.phone, `%${search}%`),
          ilike(contactsTable.company, `%${search}%`),
        )
      : undefined;
    const rows = await db
      .select()
      .from(contactsTable)
      .where(where)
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
    const [row] = await db.select().from(contactsTable).where(eq(contactsTable.id, id));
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
    await db.delete(contactsTable).where(eq(contactsTable.id, id));
    res.json({ success: true });
  } catch (e) {
    next(e);
  }
});

export default router;
