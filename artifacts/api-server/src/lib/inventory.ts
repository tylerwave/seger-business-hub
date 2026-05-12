import { db, inventoryItemsTable, inventoryMovementsTable, type InventoryItem } from "@workspace/db";
import { and, desc, eq, isNull, lte, sql } from "drizzle-orm";
import { logger } from "./logger";

export interface InvoiceLikeItem {
  productType: string;
  size?: string | null;
  color?: string | null;
  quantity: number;
}

export interface PullListEntry {
  inventoryItemId: number;
  productType: string;
  size: string | null;
  color: string | null;
  quantityPulled: number;
}

export interface NeedToOrderEntry {
  productType: string;
  size: string | null;
  quantityShort: number;
}

export interface ConsumeResult {
  pullList: PullListEntry[];
  needToOrder: NeedToOrderEntry[];
  lowStockTriggered: InventoryItem[];
}

function norm(v: string | null | undefined): string {
  return (v ?? "").trim().toLowerCase();
}

/**
 * Auto-consume inventory for an invoice. Matches by productType + size; picks
 * the highest-stock color first, then spills into the next color if needed.
 * Returns the pull list (which exact rows were drained, by color) and a
 * need-to-order list for any unmet demand.
 *
 * The whole reverse-prior + read-stock + decrement + movement-insert flow runs
 * inside a single SERIALIZABLE-style transaction with `SELECT ... FOR UPDATE`
 * row locks so two parallel invoice saves can never oversell or interleave.
 */
export async function consumeInventoryForInvoice(
  invoiceId: number,
  items: InvoiceLikeItem[],
): Promise<ConsumeResult> {
  return db.transaction(async (tx) => {
    // 1. Reverse any prior movements for this invoice so re-consume is idempotent.
    const prior = await tx
      .select()
      .from(inventoryMovementsTable)
      .where(eq(inventoryMovementsTable.invoiceId, invoiceId));
    for (const m of prior) {
      await tx
        .update(inventoryItemsTable)
        .set({
          quantity: sql`${inventoryItemsTable.quantity} - ${m.change}`,
          updatedAt: new Date(),
        })
        .where(eq(inventoryItemsTable.id, m.inventoryItemId));
    }
    if (prior.length > 0) {
      await tx
        .delete(inventoryMovementsTable)
        .where(eq(inventoryMovementsTable.invoiceId, invoiceId));
    }

    // 2. Lock all live inventory rows for this transaction (SELECT FOR UPDATE).
    //    Locking the whole live set avoids deadlocks from per-item locking in
    //    different orders, and keeps the highest-stock spillover decision
    //    consistent across concurrent invoice saves.
    const allRows = await tx
      .select()
      .from(inventoryItemsTable)
      .where(isNull(inventoryItemsTable.deletedAt))
      .for("update");

    const pullList: PullListEntry[] = [];
    const needToOrder: NeedToOrderEntry[] = [];
    const touched = new Map<number, InventoryItem>();

    for (const item of items) {
      let remaining = item.quantity;
      if (remaining <= 0) continue;

      // Match by productType (case-insensitive). Size is a SOFT match: an exact
      // size match is preferred, but if the invoice line OR the inventory row
      // has no size set, treat it as a wildcard so one-size products (Hat,
      // Tote) and "I forgot to pick a size" still deduct correctly. Within the
      // candidate pool we still prefer exact-size hits before wildcard ones,
      // and within each tier we pull from the highest-stock color first.
      const wantSize = norm(item.size);
      const wantProduct = norm(item.productType);
      const candidates = allRows
        .filter((r) => norm(r.productType) === wantProduct)
        .filter((r) => {
          const haveSize = norm(r.size);
          // exact match, or either side blank → eligible
          return haveSize === wantSize || haveSize === "" || wantSize === "";
        })
        .map((r) => touched.get(r.id) ?? r)
        .sort((a, b) => {
          // Exact-size matches first, then wildcard matches.
          const aExact = norm(a.size) === wantSize ? 0 : 1;
          const bExact = norm(b.size) === wantSize ? 0 : 1;
          if (aExact !== bExact) return aExact - bExact;
          return b.quantity - a.quantity;
        });

      for (const cand of candidates) {
        if (remaining <= 0) break;
        if (cand.quantity <= 0) continue;
        const pull = Math.min(cand.quantity, remaining);
        const newQty = cand.quantity - pull;

        const [updated] = await tx
          .update(inventoryItemsTable)
          .set({ quantity: newQty, updatedAt: new Date() })
          .where(eq(inventoryItemsTable.id, cand.id))
          .returning();
        if (updated) touched.set(cand.id, updated);

        await tx.insert(inventoryMovementsTable).values({
          inventoryItemId: cand.id,
          invoiceId,
          change: -pull,
          reason: "invoice",
          notes: `Pulled for invoice #${invoiceId}`,
        });

        pullList.push({
          inventoryItemId: cand.id,
          productType: cand.productType,
          size: cand.size,
          color: cand.color,
          quantityPulled: pull,
        });
        remaining -= pull;
      }

      if (remaining > 0) {
        needToOrder.push({
          productType: item.productType,
          size: item.size ?? null,
          quantityShort: remaining,
        });
      }
    }

    const lowStockTriggered: InventoryItem[] = [];
    for (const item of touched.values()) {
      if (item.quantity <= item.reorderThreshold) lowStockTriggered.push(item);
    }

    return { pullList, needToOrder, lowStockTriggered };
  });
}

export async function listLowStock(): Promise<InventoryItem[]> {
  return db
    .select()
    .from(inventoryItemsTable)
    .where(
      and(
        isNull(inventoryItemsTable.deletedAt),
        lte(inventoryItemsTable.quantity, inventoryItemsTable.reorderThreshold),
      ),
    )
    .orderBy(inventoryItemsTable.quantity);
}

export async function getPullListForInvoice(invoiceId: number): Promise<PullListEntry[]> {
  const rows = await db
    .select({
      inventoryItemId: inventoryMovementsTable.inventoryItemId,
      change: inventoryMovementsTable.change,
      productType: inventoryItemsTable.productType,
      size: inventoryItemsTable.size,
      color: inventoryItemsTable.color,
    })
    .from(inventoryMovementsTable)
    .leftJoin(
      inventoryItemsTable,
      eq(inventoryItemsTable.id, inventoryMovementsTable.inventoryItemId),
    )
    .where(eq(inventoryMovementsTable.invoiceId, invoiceId))
    .orderBy(desc(inventoryMovementsTable.createdAt));
  return rows.map((r) => ({
    inventoryItemId: r.inventoryItemId,
    productType: r.productType ?? "",
    size: r.size ?? null,
    color: r.color ?? null,
    quantityPulled: -r.change,
  }));
}

export function logConsumeResult(invoiceId: number, result: ConsumeResult): void {
  logger.info(
    {
      invoiceId,
      pulled: result.pullList.length,
      shortLines: result.needToOrder.length,
      lowStock: result.lowStockTriggered.length,
      shorts: result.needToOrder.map((n) => `${n.productType}/${n.size ?? "—"}×${n.quantityShort}`),
    },
    "inventory: consumed for invoice",
  );
}
