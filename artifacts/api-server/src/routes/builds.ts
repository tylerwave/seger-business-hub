import { Router, type IRouter } from "express";
import { db, buildsTable, insertBuildSchema } from "@workspace/db";
import { and, asc, desc, eq, isNull } from "drizzle-orm";
import { z } from "zod";

const router: IRouter = Router();

router.get("/builds", async (_req, res, next) => {
  try {
    const rows = await db
      .select()
      .from(buildsTable)
      .where(isNull(buildsTable.deletedAt))
      .orderBy(asc(buildsTable.sortOrder), desc(buildsTable.lastTouchedAt));
    res.json(rows);
  } catch (e) {
    next(e);
  }
});

router.post("/builds", async (req, res, next) => {
  try {
    const data = insertBuildSchema.parse(req.body);
    const [row] = await db
      .insert(buildsTable)
      .values({ ...data, lastTouchedAt: new Date() })
      .returning();
    res.json(row);
  } catch (e) {
    next(e);
  }
});

router.get("/builds/:id", async (req, res, next) => {
  try {
    const id = z.coerce.number().parse(req.params["id"]);
    const [row] = await db
      .select()
      .from(buildsTable)
      .where(and(eq(buildsTable.id, id), isNull(buildsTable.deletedAt)));
    if (!row) {
      res.status(404).json({ error: "Not found" });
      return;
    }
    res.json(row);
  } catch (e) {
    next(e);
  }
});

router.patch("/builds/:id", async (req, res, next) => {
  try {
    const id = z.coerce.number().parse(req.params["id"]);
    const data = insertBuildSchema.partial().parse(req.body);
    const [row] = await db
      .update(buildsTable)
      .set({ ...data, updatedAt: new Date(), lastTouchedAt: new Date() })
      .where(eq(buildsTable.id, id))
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

router.delete("/builds/:id", async (req, res, next) => {
  try {
    const id = z.coerce.number().parse(req.params["id"]);
    await db
      .update(buildsTable)
      .set({ deletedAt: new Date() })
      .where(eq(buildsTable.id, id));
    res.json({ success: true });
  } catch (e) {
    next(e);
  }
});

export default router;
