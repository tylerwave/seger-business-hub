import { Router, type IRouter } from "express";
import { db, callLogsTable, insertCallLogSchema } from "@workspace/db";
import { and, desc, eq, gte, isNull, lte } from "drizzle-orm";
import { z } from "zod";

const router: IRouter = Router();

router.get("/call-logs", async (req, res, next) => {
  try {
    const limit = req.query["limit"] ? z.coerce.number().parse(req.query["limit"]) : 100;
    const contactId = req.query["contactId"]
      ? z.coerce.number().parse(req.query["contactId"])
      : undefined;
    const conditions = [isNull(callLogsTable.deletedAt)];
    if (contactId) conditions.push(eq(callLogsTable.contactId, contactId));
    const rows = await db
      .select()
      .from(callLogsTable)
      .where(and(...conditions))
      .orderBy(desc(callLogsTable.occurredAt))
      .limit(limit);
    res.json(rows);
  } catch (e) {
    next(e);
  }
});

router.post("/call-logs", async (req, res, next) => {
  try {
    const body = {
      ...req.body,
      occurredAt: req.body?.occurredAt ? new Date(req.body.occurredAt) : new Date(),
      followUpAt: req.body?.followUpAt ? new Date(req.body.followUpAt) : null,
    };
    const data = insertCallLogSchema.parse(body);
    const [row] = await db.insert(callLogsTable).values(data).returning();
    res.json(row);
  } catch (e) {
    next(e);
  }
});

router.get("/call-logs/today", async (_req, res, next) => {
  try {
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    const end = new Date();
    end.setHours(23, 59, 59, 999);
    const rows = await db
      .select()
      .from(callLogsTable)
      .where(
        and(
          isNull(callLogsTable.deletedAt),
          gte(callLogsTable.occurredAt, start),
          lte(callLogsTable.occurredAt, end),
        ),
      )
      .orderBy(desc(callLogsTable.occurredAt));
    res.json(rows);
  } catch (e) {
    next(e);
  }
});

router.patch("/call-logs/:id", async (req, res, next) => {
  try {
    const id = z.coerce.number().parse(req.params["id"]);
    const body = {
      ...req.body,
      occurredAt: req.body?.occurredAt ? new Date(req.body.occurredAt) : undefined,
      followUpAt: req.body?.followUpAt ? new Date(req.body.followUpAt) : undefined,
    };
    const data = insertCallLogSchema.partial().parse(body);
    const [row] = await db
      .update(callLogsTable)
      .set(data)
      .where(eq(callLogsTable.id, id))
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

router.delete("/call-logs/:id", async (req, res, next) => {
  try {
    const id = z.coerce.number().parse(req.params["id"]);
    await db
      .update(callLogsTable)
      .set({ deletedAt: new Date() })
      .where(eq(callLogsTable.id, id));
    res.json({ success: true });
  } catch (e) {
    next(e);
  }
});

export default router;
