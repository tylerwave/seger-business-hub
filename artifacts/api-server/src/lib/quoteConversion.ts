import { db, invoicesTable, invoiceItemsTable } from "@workspace/db";
import { and, asc, eq, isNull, like, sql } from "drizzle-orm";
import { consumeInventoryForInvoice, logConsumeResult, type ConsumeResult } from "./inventory";
import { triggerLowStockAlertsNow } from "../jobs/lowStockAlerts";
import { logger } from "./logger";

export type InvoiceTx = Parameters<Parameters<typeof db.transaction>[0]>[0];
export function quoteError(status: number, message: string) {
  return Object.assign(new Error(message), { status });
}

export async function loadInvoiceWithItems(id: number, client: InvoiceTx | typeof db = db) {
  const [invoice] = await client.select().from(invoicesTable)
    .where(and(eq(invoicesTable.id, id), isNull(invoicesTable.deletedAt)));
  if (!invoice) return null;
  const items = await client.select().from(invoiceItemsTable)
    .where(eq(invoiceItemsTable.invoiceId, id))
    .orderBy(asc(invoiceItemsTable.sortOrder), asc(invoiceItemsTable.id));
  return { ...invoice, items };
}

// All invoice number allocators use this transaction lock, including owner creates.
export async function nextInvoiceNumber(tx: InvoiceTx): Promise<string> {
  await tx.execute(sql`select pg_advisory_xact_lock(72649102)`);
  const now = new Date();
  const prefix = `${String(now.getFullYear()).slice(2)}${String(now.getMonth() + 1).padStart(2, "0")}${String(now.getDate()).padStart(2, "0")}`;
  const rows = await tx.select({ number: invoicesTable.invoiceNumber }).from(invoicesTable)
    .where(like(invoicesTable.invoiceNumber, `${prefix}%`));
  const max = rows.reduce((value, row) => Math.max(value, Number(row.number?.slice(6)) || 0), 0);
  return `${prefix}${String(max + 1).padStart(2, "0")}`;
}

export async function lockInvoice(tx: InvoiceTx, id: number) {
  await tx.select({ id: invoicesTable.id }).from(invoicesTable)
    .where(eq(invoicesTable.id, id)).for("update");
}

export async function convertLockedQuote(tx: InvoiceTx, id: number) {
  const quote = await loadInvoiceWithItems(id, tx);
  if (!quote) throw quoteError(404, "Quote not found.");
  if (quote.documentType !== "quote" || quote.invoiceNumber != null) {
    throw quoteError(409, "This quote has already been converted.");
  }
  const invoiceNumber = await nextInvoiceNumber(tx);
  await tx.update(invoicesTable).set({
    documentType: "invoice", invoiceNumber, issueDate: new Date(), dueDate: null,
    depositPaid: 0, balanceDue: quote.total, paymentStatus: "Unpaid",
    productionStatus: "Pending", updatedAt: new Date(),
  }).where(and(eq(invoicesTable.id, id), eq(invoicesTable.documentType, "quote"),
    isNull(invoicesTable.invoiceNumber), isNull(invoicesTable.deletedAt)));
  return { quote, invoiceNumber };
}

export async function consumeConvertedQuote(quote: NonNullable<Awaited<ReturnType<typeof loadInvoiceWithItems>>>) {
  let inventory: ConsumeResult | null = null;
  try {
    inventory = await consumeInventoryForInvoice(quote.id, quote.items);
    logConsumeResult(quote.id, inventory);
    if (inventory.lowStockTriggered.length) {
      triggerLowStockAlertsNow().catch(err => logger.warn({ err }, "low-stock alert (quote conversion) failed"));
    }
  } catch (err) {
    logger.warn({ err, invoiceId: quote.id }, "inventory consume (quote conversion) failed");
  }
  return inventory;
}
