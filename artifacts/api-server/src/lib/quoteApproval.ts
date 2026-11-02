import { createHash, randomBytes } from "node:crypto";
import { db, invoicesTable, quoteApprovalsTable } from "@workspace/db";
import { eq, and, isNull } from "drizzle-orm";
import { ViewQuoteApprovalResponse } from "@workspace/api-zod";
import { loadInvoiceWithItems, lockInvoice, quoteError, type InvoiceTx } from "./quoteConversion";

export const ACCEPTANCE_TEXT = "I have reviewed and accept this exact quote, including its items, prices, total and terms. I understand acceptance creates an unpaid invoice and does not make a payment.";
export const hash = (value: string) => createHash("sha256").update(value).digest("hex");

export function offerSnapshot(quote: NonNullable<Awaited<ReturnType<typeof loadInvoiceWithItems>>>) {
  return {
    quoteNumber: quote.quoteNumber!, customerName: quote.customerName,
    issueDate: quote.issueDate.toISOString(), dueDate: quote.dueDate?.toISOString() ?? null,
    subtotal: quote.subtotal, discount: quote.discount, taxRate: quote.taxRate,
    tax: quote.tax, total: quote.total, notes: quote.notes,
    items: quote.items.map(({ productType, description, size, color, quantity, unitPrice, lineTotal }) =>
      ({ productType, description, size, color, quantity, unitPrice, lineTotal })),
  };
}

export async function issueApproval(id: number, recipient: string) {
  return db.transaction(async tx => {
    await lockInvoice(tx, id);
    const quote = await loadInvoiceWithItems(id, tx);
    if (!quote || quote.documentType !== "quote") throw quoteError(409, "Only open quotes can be sent for approval.");
    const token = randomBytes(32).toString("hex");
    const snapshot = offerSnapshot(quote);
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    // Every successful issuance replaces prior links; accepted evidence is never overwritten.
    await tx.update(quoteApprovalsTable).set({ revokedAt: new Date() })
      .where(and(eq(quoteApprovalsTable.invoiceId, id), isNull(quoteApprovalsTable.acceptedAt), isNull(quoteApprovalsTable.revokedAt)));
    const [approval] = await tx.insert(quoteApprovalsTable).values({
      invoiceId: id, tokenHash: hash(token), recipient, snapshot,
      offerHash: hash(JSON.stringify(snapshot)), expiresAt,
    }).returning();
    return { token, approval: approval! };
  });
}

// Lock the parent before inspecting approval state; issuance, edits, owner acceptance and
// public acceptance serialize on the same row, even for different tokens.
export async function resolveApproval(tx: InvoiceTx, token: string) {
  const [found] = await tx.select().from(quoteApprovalsTable).where(eq(quoteApprovalsTable.tokenHash, hash(token)));
  if (!found) throw quoteError(404, "This approval link is invalid.");
  await lockInvoice(tx, found.invoiceId);
  const [approval] = await tx.select().from(quoteApprovalsTable).where(eq(quoteApprovalsTable.id, found.id));
  if (!approval || approval.revokedAt || approval.expiresAt <= new Date()) {
    throw quoteError(410, "This approval link has expired or was replaced. Please request a new quote.");
  }
  const quote = await loadInvoiceWithItems(approval.invoiceId, tx);
  if (!quote) throw quoteError(410, "This quote is no longer available.");
  if (!approval.acceptedAt) {
    if (quote.documentType !== "quote") throw quoteError(409, "This quote has already been converted.");
    if (hash(JSON.stringify(offerSnapshot(quote))) !== approval.offerHash) {
      throw quoteError(410, "This offer has changed. Please request a new approval link.");
    }
  }
  return { approval, quote };
}

export function approvalReceipt(approval: typeof quoteApprovalsTable.$inferSelect) {
  return approval.acceptedAt && approval.acceptedInvoiceNumber
    ? { invoiceNumber: approval.acceptedInvoiceNumber, acceptedAt: approval.acceptedAt.toISOString() }
    : null;
}

export function publicOffer(approval: typeof quoteApprovalsTable.$inferSelect) {
  return ViewQuoteApprovalResponse.parse({
    ...approval.snapshot, expiresAt: approval.expiresAt.toISOString(), receipt: approvalReceipt(approval),
  });
}
