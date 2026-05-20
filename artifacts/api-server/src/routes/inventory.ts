import { Router, type IRouter } from "express";
import { db, inventoryItemsTable, inventoryMovementsTable } from "@workspace/db";
import { and, asc, desc, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import {
  consumeInventoryForInvoice,
  getPullListForInvoice,
  listLowStock,
} from "../lib/inventory";

const router: IRouter = Router();

const customFieldsSchema = z.record(z.string(), z.union([z.string(), z.number(), z.null()])).optional();

const inventoryInputSchema = z.object({
  productType: z.string().min(1),
  size: z.string().nullable().optional(),
  color: z.string().nullable().optional(),
  quantity: z.number().int().min(0),
  reorderThreshold: z.number().int().min(0).optional(),
  unitCost: z.number().min(0).nullable().optional(),
  supplier: z.string().nullable().optional(),
  sku: z.string().nullable().optional(),
  notes: z.string().nullable().optional(),
  customFields: customFieldsSchema,
});

router.get("/inventory", async (_req, res, next) => {
  try {
    const rows = await db
      .select()
      .from(inventoryItemsTable)
      .where(isNull(inventoryItemsTable.deletedAt))
      .orderBy(asc(inventoryItemsTable.productType), asc(inventoryItemsTable.size), asc(inventoryItemsTable.color));
    res.json(rows);
  } catch (e) {
    next(e);
  }
});

// One-shot owner action: set every live inventory row's reorder threshold to a
// single global value (default 1). Used from the Inventory page "Reset all
// thresholds" button.
router.post("/inventory/reset-thresholds", async (req, res, next) => {
  try {
    const body = z
      .object({ threshold: z.number().int().min(0).optional() })
      .parse(req.body ?? {});
    const threshold = body.threshold ?? 1;
    const rows = await db
      .update(inventoryItemsTable)
      .set({ reorderThreshold: threshold, updatedAt: new Date() })
      .where(isNull(inventoryItemsTable.deletedAt))
      .returning({ id: inventoryItemsTable.id });
    res.json({ updated: rows.length, threshold });
  } catch (e) {
    next(e);
  }
});

router.get("/inventory/low-stock", async (_req, res, next) => {
  try {
    const rows = await listLowStock();
    res.json(rows);
  } catch (e) {
    next(e);
  }
});

router.get("/inventory/invoice/:invoiceId/pull-list", async (req, res, next) => {
  try {
    const invoiceId = z.coerce.number().parse(req.params["invoiceId"]);
    const list = await getPullListForInvoice(invoiceId);
    res.json(list);
  } catch (e) {
    next(e);
  }
});

router.post("/inventory", async (req, res, next) => {
  try {
    const data = inventoryInputSchema.parse(req.body);
    const [row] = await db
      .insert(inventoryItemsTable)
      .values({
        productType: data.productType,
        size: data.size ?? null,
        color: data.color ?? null,
        quantity: data.quantity,
        reorderThreshold: data.reorderThreshold ?? 1,
        unitCost: data.unitCost ?? null,
        supplier: data.supplier ?? null,
        sku: data.sku ?? null,
        notes: data.notes ?? null,
        customFields: data.customFields ?? {},
      })
      .returning();
    res.json(row);
  } catch (e) {
    next(e);
  }
});

router.get("/inventory/:id", async (req, res, next) => {
  try {
    const id = z.coerce.number().parse(req.params["id"]);
    const [row] = await db
      .select()
      .from(inventoryItemsTable)
      .where(and(eq(inventoryItemsTable.id, id), isNull(inventoryItemsTable.deletedAt)));
    if (!row) {
      res.status(404).json({ error: "Not found" });
      return;
    }
    const movements = await db
      .select()
      .from(inventoryMovementsTable)
      .where(eq(inventoryMovementsTable.inventoryItemId, id))
      .orderBy(desc(inventoryMovementsTable.createdAt))
      .limit(50);
    res.json({ ...row, movements });
  } catch (e) {
    next(e);
  }
});

router.patch("/inventory/:id", async (req, res, next) => {
  try {
    const id = z.coerce.number().parse(req.params["id"]);
    const data = inventoryInputSchema.partial().parse(req.body);
    const update: Record<string, unknown> = { updatedAt: new Date() };
    if (data.productType !== undefined) update["productType"] = data.productType;
    if (data.size !== undefined) update["size"] = data.size;
    if (data.color !== undefined) update["color"] = data.color;
    if (data.quantity !== undefined) update["quantity"] = data.quantity;
    if (data.reorderThreshold !== undefined) update["reorderThreshold"] = data.reorderThreshold;
    if (data.unitCost !== undefined) update["unitCost"] = data.unitCost;
    if (data.supplier !== undefined) update["supplier"] = data.supplier;
    if (data.sku !== undefined) update["sku"] = data.sku;
    if (data.notes !== undefined) update["notes"] = data.notes;
    if (data.customFields !== undefined) update["customFields"] = data.customFields;
    const [row] = await db
      .update(inventoryItemsTable)
      .set(update)
      .where(eq(inventoryItemsTable.id, id))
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

router.delete("/inventory/:id", async (req, res, next) => {
  try {
    const id = z.coerce.number().parse(req.params["id"]);
    await db
      .update(inventoryItemsTable)
      .set({ deletedAt: new Date() })
      .where(eq(inventoryItemsTable.id, id));
    res.json({ success: true });
  } catch (e) {
    next(e);
  }
});

const consumeBodySchema = z.object({
  items: z.array(
    z.object({
      productType: z.string().min(1),
      size: z.string().nullable().optional(),
      color: z.string().nullable().optional(),
      quantity: z.number().int().min(1),
    }),
  ),
});

router.post("/inventory/invoice/:invoiceId/consume", async (req, res, next) => {
  try {
    const invoiceId = z.coerce.number().parse(req.params["invoiceId"]);
    const { items } = consumeBodySchema.parse(req.body);
    const result = await consumeInventoryForInvoice(invoiceId, items);
    res.json(result);
  } catch (e) {
    next(e);
  }
});

export default router;
