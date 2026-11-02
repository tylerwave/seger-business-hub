import { Router, type IRouter } from "express";
import {
  db,
  invoicesTable,
  invoiceItemsTable,
  invoiceTemplatesTable,
  contactsTable,
  quoteApprovalsTable,
} from "@workspace/db";
import { and, asc, desc, eq, isNull, isNotNull, like } from "drizzle-orm";
import { z } from "zod";
import { GetQuoteAcceptanceResponse } from "@workspace/api-zod";
import { sendGmailMessage } from "../lib/gmail";
import { isDemoMode } from "../lib/demoMode";
import { logger } from "../lib/logger";
import { consumeInventoryForInvoice, logConsumeResult, type ConsumeResult } from "../lib/inventory";
import { triggerLowStockAlertsNow } from "../jobs/lowStockAlerts";
import { loadInvoiceWithItems, nextInvoiceNumber, lockInvoice, convertLockedQuote, consumeConvertedQuote } from "../lib/quoteConversion";
import { issueApproval, publicOffer } from "../lib/quoteApproval";

const router: IRouter = Router();

const PRODUCTION_STATUSES = [
  "Pending",
  "Designing",
  "Printing",
  "Pressing",
  "Ready",
  "Delivered",
] as const;

const PAYMENT_STATUSES = ["Unpaid", "Deposit", "Paid", "Refunded"] as const;

const itemInputSchema = z.object({
  productType: z.string().min(1),
  description: z.string().nullable().optional(),
  size: z.string().nullable().optional(),
  color: z.string().nullable().optional(),
  quantity: z.number().int().min(1),
  unitPrice: z.number().min(0),
  sortOrder: z.number().int().optional(),
});

const invoiceInputSchema = z.object({
  contactId: z.number().int().nullable().optional(),
  customerName: z.string().min(1),
  customerEmail: z.string().nullable().optional(),
  customerPhone: z.string().nullable().optional(),
  customerAddress: z.string().nullable().optional(),
  issueDate: z.string().datetime().optional(),
  dueDate: z.string().datetime().nullable().optional(),
  taxRate: z.number().min(0).max(1).optional(),
  discount: z.number().min(0).max(100).optional(),
  depositPaid: z.number().min(0).optional(),
  paymentStatus: z.enum(PAYMENT_STATUSES).optional(),
  productionStatus: z.enum(PRODUCTION_STATUSES).optional(),
  notes: z.string().nullable().optional(),
  items: z.array(itemInputSchema).default([]),
});

type InvoiceInput = z.infer<typeof invoiceInputSchema>;

function computeTotals(
  items: Array<{ quantity: number; unitPrice: number }>,
  taxRate: number,
  deposit: number,
  discount: number,
) {
  const subtotal = items.reduce((sum, it) => sum + it.quantity * it.unitPrice, 0);
  const discountPct = Math.min(100, Math.max(0, discount));
  const discountAmt = subtotal * (discountPct / 100);
  const discounted = Math.max(0, subtotal - discountAmt);
  const tax = discounted * taxRate;
  const total = discounted + tax;
  const balanceDue = Math.max(0, total - deposit);
  return { subtotal, tax, total, balanceDue };
}

function derivePaymentStatus(deposit: number, total: number, current?: string | undefined): string {
  if (current) return current;
  if (deposit <= 0) return "Unpaid";
  if (deposit + 0.001 >= total) return "Paid";
  return "Deposit";
}

async function nextQuoteNumber(): Promise<string> {
  const now = new Date();
  const yy = now.getFullYear().toString().slice(2);
  const mm = (now.getMonth() + 1).toString().padStart(2, "0");
  const dd = now.getDate().toString().padStart(2, "0");
  const prefix = `Q${yy}${mm}${dd}`;
  const recent = await db
    .select({ quoteNumber: invoicesTable.quoteNumber })
    .from(invoicesTable)
    .where(like(invoicesTable.quoteNumber, `${prefix}%`));
  let max = 0;
  for (const row of recent) {
    if (
      row.quoteNumber?.startsWith(prefix) &&
      row.quoteNumber.length >= prefix.length + 2
    ) {
      const tail = parseInt(row.quoteNumber.slice(prefix.length), 10);
      if (!Number.isNaN(tail) && tail > max) max = tail;
    }
  }
  return `${prefix}${(max + 1).toString().padStart(2, "0")}`;
}

// ---------- Invoices ----------

router.get("/invoices", async (_req, res, next) => {
  try {
    const rows = await db
      .select()
      .from(invoicesTable)
      .where(isNull(invoicesTable.deletedAt))
      .orderBy(desc(invoicesTable.issueDate), desc(invoicesTable.id));
    res.json(rows);
  } catch (e) {
    next(e);
  }
});

router.get("/invoices/:id", async (req, res, next) => {
  try {
    const id = z.coerce.number().parse(req.params["id"]);
    const inv = await loadInvoiceWithItems(id);
    if (!inv) {
      res.status(404).json({ error: "Not found" });
      return;
    }
    res.json(inv);
  } catch (e) {
    next(e);
  }
});

router.get("/invoices/:id/quote-acceptance", async (req, res, next) => {
  try {
    const id = z.coerce.number().int().positive().parse(req.params["id"]);
    const [evidence] = await db.select().from(quoteApprovalsTable)
      .where(and(eq(quoteApprovalsTable.invoiceId, id), isNotNull(quoteApprovalsTable.acceptedAt)));
    res.json(GetQuoteAcceptanceResponse.parse(evidence ? {
      signerName: evidence.signerName, recipient: evidence.recipient,
      acceptanceText: evidence.acceptanceText, offer: publicOffer(evidence),
    } : null));
  } catch (err) { next(err); }
});

async function fillCustomerFromContact(input: InvoiceInput) {
  if (input.contactId == null) return input;
  const [c] = await db
    .select()
    .from(contactsTable)
    .where(and(eq(contactsTable.id, input.contactId), isNull(contactsTable.deletedAt)));
  if (!c) return input;
  return {
    ...input,
    customerName: input.customerName || c.name,
    customerEmail: input.customerEmail ?? c.email,
    customerPhone: input.customerPhone ?? c.phone ?? c.cell,
    customerAddress: input.customerAddress ?? c.address,
  };
}

router.post("/invoices", async (req, res, next) => {
  try {
    const parsed = await fillCustomerFromContact(invoiceInputSchema.parse(req.body));
    const taxRate = parsed.taxRate ?? 0.08;
    let deposit = parsed.depositPaid ?? 0;
    const discount = parsed.discount ?? 0;
    const totals = computeTotals(parsed.items, taxRate, deposit, discount);
    const paymentStatus = derivePaymentStatus(deposit, totals.total, parsed.paymentStatus);
    if (paymentStatus === "Paid" || paymentStatus === "Refunded") {
      deposit = totals.total;
      totals.balanceDue = 0;
    }
    const issueDate = parsed.issueDate ? new Date(parsed.issueDate) : new Date();
    const dueDate = parsed.dueDate ? new Date(parsed.dueDate) : null;

    const inv = await db.transaction(async tx => {
      const invoiceNumber = await nextInvoiceNumber(tx);
      const [created] = await tx
      .insert(invoicesTable)
      .values({
        documentType: "invoice",
        invoiceNumber,
        quoteNumber: null,
        contactId: parsed.contactId ?? null,
        customerName: parsed.customerName,
        customerEmail: parsed.customerEmail ?? null,
        customerPhone: parsed.customerPhone ?? null,
        customerAddress: parsed.customerAddress ?? null,
        issueDate,
        dueDate,
        taxRate,
        discount,
        subtotal: totals.subtotal,
        tax: totals.tax,
        total: totals.total,
        depositPaid: deposit,
        balanceDue: totals.balanceDue,
        paymentStatus,
        productionStatus: parsed.productionStatus ?? "Pending",
        notes: parsed.notes ?? null,
      })
      .returning();
      return created;
    });
    if (!inv) throw new Error("Insert failed");

    if (parsed.items.length > 0) {
      await db.insert(invoiceItemsTable).values(
        parsed.items.map((it, idx) => ({
          invoiceId: inv.id,
          productType: it.productType,
          description: it.description ?? null,
          size: it.size ?? null,
          color: it.color ?? null,
          quantity: it.quantity,
          unitPrice: it.unitPrice,
          lineTotal: it.quantity * it.unitPrice,
          sortOrder: it.sortOrder ?? idx,
        })),
      );
    }
    const full = await loadInvoiceWithItems(inv.id);
    let inventoryResult: ConsumeResult | null = null;
    try {
      inventoryResult = await consumeInventoryForInvoice(inv.id, parsed.items);
      logConsumeResult(inv.id, inventoryResult);
      if (inventoryResult.lowStockTriggered.length > 0) {
        // Fire-and-forget: send the low-stock alert immediately.
        triggerLowStockAlertsNow().catch((err) =>
          logger.warn({ err }, "low-stock alert (post-invoice) failed"),
        );
      }
    } catch (err) {
      logger.warn({ err, invoiceId: inv.id }, "inventory consume failed");
    }
    res.json({ ...full, inventory: inventoryResult });
  } catch (e) {
    next(e);
  }
});

router.post("/quotes", async (req, res, next) => {
  try {
    const parsed = await fillCustomerFromContact(invoiceInputSchema.parse(req.body));
    const taxRate = parsed.taxRate ?? 0.08;
    const discount = parsed.discount ?? 0;
    const totals = computeTotals(parsed.items, taxRate, 0, discount);
    const quoteNumber = await nextQuoteNumber();
    const issueDate = parsed.issueDate ? new Date(parsed.issueDate) : new Date();
    const dueDate = parsed.dueDate ? new Date(parsed.dueDate) : null;

    const [quote] = await db
      .insert(invoicesTable)
      .values({
        documentType: "quote",
        invoiceNumber: null,
        quoteNumber,
        contactId: parsed.contactId ?? null,
        customerName: parsed.customerName,
        customerEmail: parsed.customerEmail ?? null,
        customerPhone: parsed.customerPhone ?? null,
        customerAddress: parsed.customerAddress ?? null,
        issueDate,
        dueDate,
        taxRate,
        discount,
        subtotal: totals.subtotal,
        tax: totals.tax,
        total: totals.total,
        depositPaid: 0,
        balanceDue: totals.total,
        paymentStatus: "Unpaid",
        productionStatus: "Pending",
        notes: parsed.notes ?? null,
      })
      .returning();
    if (!quote) throw new Error("Quote insert failed");

    if (parsed.items.length > 0) {
      await db.insert(invoiceItemsTable).values(
        parsed.items.map((item, idx) => ({
          invoiceId: quote.id,
          productType: item.productType,
          description: item.description ?? null,
          size: item.size ?? null,
          color: item.color ?? null,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          lineTotal: item.quantity * item.unitPrice,
          sortOrder: item.sortOrder ?? idx,
        })),
      );
    }

    res.json(await loadInvoiceWithItems(quote.id));
  } catch (e) {
    next(e);
  }
});

router.patch("/invoices/:id", async (req, res, next) => {
  try {
    const id = z.coerce.number().parse(req.params["id"]);
    const existing = await db.transaction(async tx => {
    await lockInvoice(tx, id);
    const existing = await loadInvoiceWithItems(id, tx);
    if (!existing) {
      throw Object.assign(new Error("Not found"), { status: 404 });
    }
    const parsed = await fillCustomerFromContact(invoiceInputSchema.parse(req.body));
    const isQuote = existing.documentType === "quote";
    const taxRate = parsed.taxRate ?? existing.taxRate;
    let deposit = isQuote ? 0 : parsed.depositPaid ?? existing.depositPaid;
    const discount = parsed.discount ?? existing.discount;
    const totals = computeTotals(parsed.items, taxRate, deposit, discount);
    const paymentStatus = isQuote
      ? "Unpaid"
      : derivePaymentStatus(deposit, totals.total, parsed.paymentStatus);
    if (paymentStatus === "Paid" || paymentStatus === "Refunded") {
      deposit = totals.total;
      totals.balanceDue = 0;
    }
    const issueDate = parsed.issueDate ? new Date(parsed.issueDate) : existing.issueDate;
    const dueDate = parsed.dueDate === undefined ? existing.dueDate : parsed.dueDate ? new Date(parsed.dueDate) : null;

    await tx
      .update(invoicesTable)
      .set({
        contactId: parsed.contactId ?? null,
        customerName: parsed.customerName,
        customerEmail: parsed.customerEmail ?? null,
        customerPhone: parsed.customerPhone ?? null,
        customerAddress: parsed.customerAddress ?? null,
        issueDate,
        dueDate,
        taxRate,
        discount,
        subtotal: totals.subtotal,
        tax: totals.tax,
        total: totals.total,
        depositPaid: deposit,
        balanceDue: totals.balanceDue,
        paymentStatus,
        productionStatus: isQuote
          ? "Pending"
          : parsed.productionStatus ?? existing.productionStatus,
        notes: parsed.notes ?? null,
        updatedAt: new Date(),
      })
      .where(eq(invoicesTable.id, id));

    await tx.delete(invoiceItemsTable).where(eq(invoiceItemsTable.invoiceId, id));
    if (parsed.items.length > 0) {
      await tx.insert(invoiceItemsTable).values(
        parsed.items.map((it, idx) => ({
          invoiceId: id,
          productType: it.productType,
          description: it.description ?? null,
          size: it.size ?? null,
          color: it.color ?? null,
          quantity: it.quantity,
          unitPrice: it.unitPrice,
          lineTotal: it.quantity * it.unitPrice,
          sortOrder: it.sortOrder ?? idx,
        })),
      );
    }
    // Any saved edit invalidates outstanding links, even if the owner later reverts it.
    await tx.update(quoteApprovalsTable).set({ revokedAt: new Date() })
      .where(and(eq(quoteApprovalsTable.invoiceId, id), isNull(quoteApprovalsTable.acceptedAt)));
    return existing;
    });
    const parsed = invoiceInputSchema.parse(req.body);
    const full = await loadInvoiceWithItems(id);
    let inventoryResult: ConsumeResult | null = null;
    if (existing.documentType === "invoice") {
      try {
        inventoryResult = await consumeInventoryForInvoice(id, parsed.items);
        logConsumeResult(id, inventoryResult);
        if (inventoryResult.lowStockTriggered.length > 0) {
          triggerLowStockAlertsNow().catch((err) =>
            logger.warn({ err }, "low-stock alert (post-invoice-update) failed"),
          );
        }
      } catch (err) {
        logger.warn({ err, invoiceId: id }, "inventory consume (update) failed");
      }
    }
    res.json({ ...full, inventory: inventoryResult });
  } catch (e) {
    next(e);
  }
});

router.delete("/invoices/:id", async (req, res, next) => {
  try {
    const id = z.coerce.number().parse(req.params["id"]);
    await db.transaction(async tx => {
    await lockInvoice(tx, id);
    await tx
      .update(invoicesTable)
      .set({ deletedAt: new Date() })
      .where(eq(invoicesTable.id, id));
    await tx.update(quoteApprovalsTable).set({ revokedAt: new Date() })
      .where(and(eq(quoteApprovalsTable.invoiceId, id), isNull(quoteApprovalsTable.acceptedAt)));
    });
    res.json({ success: true });
  } catch (e) {
    next(e);
  }
});

const statusPatchSchema = z.object({
  productionStatus: z.enum(PRODUCTION_STATUSES).optional(),
  paymentStatus: z.enum(PAYMENT_STATUSES).optional(),
  depositPaid: z.number().min(0).optional(),
});

router.patch("/invoices/:id/status", async (req, res, next) => {
  try {
    const id = z.coerce.number().parse(req.params["id"]);
    const existing = await loadInvoiceWithItems(id);
    if (!existing) {
      res.status(404).json({ error: "Not found" });
      return;
    }
    if (existing.documentType !== "invoice") {
      res.status(409).json({ error: "Quotes do not have invoice payment or production status." });
      return;
    }
    const patch = statusPatchSchema.parse(req.body);
    let deposit = patch.depositPaid ?? existing.depositPaid;
    let balanceDue = Math.max(0, existing.total - deposit);
    const paymentStatus = patch.paymentStatus ?? derivePaymentStatus(deposit, existing.total);
    if (paymentStatus === "Paid" || paymentStatus === "Refunded") {
      deposit = existing.total;
      balanceDue = 0;
    }
    await db
      .update(invoicesTable)
      .set({
        productionStatus: patch.productionStatus ?? existing.productionStatus,
        paymentStatus,
        depositPaid: deposit,
        balanceDue,
        updatedAt: new Date(),
      })
      .where(eq(invoicesTable.id, id));
    const full = await loadInvoiceWithItems(id);
    res.json(full);
  } catch (e) {
    next(e);
  }
});

router.post("/invoices/:id/accept-quote", async (req, res, next) => {
  try {
    const id = z.coerce.number().parse(req.params["id"]);
    const { quote } = await db.transaction(async tx => {
      await lockInvoice(tx, id);
      return convertLockedQuote(tx, id);
    });
    const inventoryResult = await consumeConvertedQuote(quote);
    res.json({ ...(await loadInvoiceWithItems(id)), inventory: inventoryResult });
  } catch (e) {
    next(e);
  }
});

router.post("/invoices/:id/duplicate", async (req, res, next) => {
  try {
    const id = z.coerce.number().parse(req.params["id"]);
    const src = await loadInvoiceWithItems(id);
    if (!src) {
      res.status(404).json({ error: "Not found" });
      return;
    }
    const isQuote = src.documentType === "quote";
    const quoteNumber = isQuote ? await nextQuoteNumber() : null;
    const inv = await db.transaction(async tx => {
    const invoiceNumber = isQuote ? null : await nextInvoiceNumber(tx);
    const [created] = await tx
      .insert(invoicesTable)
      .values({
        documentType: src.documentType,
        invoiceNumber,
        quoteNumber,
        contactId: src.contactId,
        customerName: src.customerName,
        customerEmail: src.customerEmail,
        customerPhone: src.customerPhone,
        customerAddress: src.customerAddress,
        issueDate: new Date(),
        dueDate: null,
        taxRate: src.taxRate,
        discount: src.discount,
        subtotal: src.subtotal,
        tax: src.tax,
        total: src.total,
        depositPaid: 0,
        balanceDue: src.total,
        paymentStatus: "Unpaid",
        productionStatus: "Pending",
        notes: src.notes,
      })
      .returning();
    return created;
    });
    if (!inv) throw new Error("Insert failed");
    if (src.items.length > 0) {
      await db.insert(invoiceItemsTable).values(
        src.items.map((it, idx) => ({
          invoiceId: inv.id,
          productType: it.productType,
          description: it.description,
          size: it.size,
          color: it.color,
          quantity: it.quantity,
          unitPrice: it.unitPrice,
          lineTotal: it.lineTotal,
          sortOrder: it.sortOrder ?? idx,
        })),
      );
    }
    const full = await loadInvoiceWithItems(inv.id);
    res.json(full);
  } catch (e) {
    next(e);
  }
});

const emailInvoiceSchema = z.object({
  to: z.string().email(),
  subject: z.string().min(1),
  body: z.string().min(1),
  pdfBase64: z.string().min(1),
  pdfFilename: z.string().min(1),
  approvalPageUrl: z.string().url().optional(),
});

router.post("/invoices/:id/email", async (req, res, next) => {
  try {
    const id = z.coerce.number().parse(req.params["id"]);
    const inv = await loadInvoiceWithItems(id);
    if (!inv) {
      res.status(404).json({ error: "Not found" });
      return;
    }
    const parsed = emailInvoiceSchema.parse(req.body);
    if (isDemoMode()) {
      logger.info({ to: parsed.to, invoiceId: id }, "demo mode: invoice email suppressed");
      res.json({ id: `demo-${Date.now()}`, note: "Demo mode: email was not actually sent." });
      return;
    }
    let issued: Awaited<ReturnType<typeof issueApproval>> | undefined;
    let body = parsed.body;
    if (inv.documentType === "quote") {
      if (!parsed.approvalPageUrl) {
        res.status(400).json({ error: "A customer review page URL is required for quote emails." });
        return;
      }
      const page = new URL(parsed.approvalPageUrl);
      if (page.protocol !== "https:" && !(page.protocol === "http:" && ["localhost", "127.0.0.1"].includes(page.hostname))) {
        res.status(400).json({ error: "The quote review page must use HTTPS." });
        return;
      }
      page.search = "";
      issued = await issueApproval(id, parsed.to);
      page.hash = `token=${issued.token}`;
      body += `\n\nReview and accept your saved quote securely:\n${page.href}\n\nThis link expires ${issued.approval.expiresAt.toISOString()}. Acceptance creates an unpaid invoice; no payment is taken.`;
    }
    let result;
    try {
    result = await sendGmailMessage({
      to: parsed.to,
      subject: parsed.subject,
      body,
      // Quote approval is always the saved server offer, never a possibly unsaved browser PDF.
      attachments: inv.documentType === "quote" ? [] : [
        {
          filename: parsed.pdfFilename,
          contentType: "application/pdf",
          base64: parsed.pdfBase64,
        },
      ],
    });
    } catch (err) {
      if (issued) await db.update(quoteApprovalsTable).set({ revokedAt: new Date() })
        .where(eq(quoteApprovalsTable.id, issued.approval.id));
      throw err;
    }
    res.json({ id: result.id, threadId: result.threadId ?? null });
  } catch (e) {
    next(e);
  }
});

// ---------- Templates ----------

const templateInputSchema = z.object({
  name: z.string().min(1),
  description: z.string().nullable().optional(),
  defaultNotes: z.string().nullable().optional(),
  items: z.array(itemInputSchema).default([]),
});

router.get("/invoice-templates", async (_req, res, next) => {
  try {
    const rows = await db
      .select()
      .from(invoiceTemplatesTable)
      .where(isNull(invoiceTemplatesTable.deletedAt))
      .orderBy(asc(invoiceTemplatesTable.name));
    res.json(rows);
  } catch (e) {
    next(e);
  }
});

router.post("/invoice-templates", async (req, res, next) => {
  try {
    const parsed = templateInputSchema.parse(req.body);
    const [row] = await db
      .insert(invoiceTemplatesTable)
      .values({
        name: parsed.name,
        description: parsed.description ?? null,
        defaultNotes: parsed.defaultNotes ?? null,
        items: parsed.items.map((it) => ({
          productType: it.productType,
          description: it.description ?? null,
          size: it.size ?? null,
          color: it.color ?? null,
          quantity: it.quantity,
          unitPrice: it.unitPrice,
        })),
      })
      .returning();
    res.json(row);
  } catch (e) {
    next(e);
  }
});

router.patch("/invoice-templates/:id", async (req, res, next) => {
  try {
    const id = z.coerce.number().parse(req.params["id"]);
    const parsed = templateInputSchema.partial().parse(req.body);
    const update: Record<string, unknown> = { updatedAt: new Date() };
    if (parsed.name !== undefined) update["name"] = parsed.name;
    if (parsed.description !== undefined) update["description"] = parsed.description;
    if (parsed.defaultNotes !== undefined) update["defaultNotes"] = parsed.defaultNotes;
    if (parsed.items !== undefined) {
      update["items"] = parsed.items.map((it) => ({
        productType: it.productType,
        description: it.description ?? null,
        size: it.size ?? null,
        color: it.color ?? null,
        quantity: it.quantity,
        unitPrice: it.unitPrice,
      }));
    }
    const [row] = await db
      .update(invoiceTemplatesTable)
      .set(update)
      .where(eq(invoiceTemplatesTable.id, id))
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

router.delete("/invoice-templates/:id", async (req, res, next) => {
  try {
    const id = z.coerce.number().parse(req.params["id"]);
    await db
      .update(invoiceTemplatesTable)
      .set({ deletedAt: new Date() })
      .where(eq(invoiceTemplatesTable.id, id));
    res.json({ success: true });
  } catch (e) {
    next(e);
  }
});

export default router;
