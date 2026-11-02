import { Router, type IRouter } from "express";
import { db, quoteApprovalsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { ViewQuoteApprovalBody, AcceptQuoteApprovalBody, AcceptQuoteApprovalResponse } from "@workspace/api-zod";
import { resolveApproval, publicOffer, approvalReceipt, ACCEPTANCE_TEXT } from "../lib/quoteApproval";
import { convertLockedQuote, consumeConvertedQuote } from "../lib/quoteConversion";
import { notifyOwnerOfQuoteAcceptance } from "../lib/quoteAcceptanceNotification";

const router: IRouter = Router();
router.use("/public/quote-approval", (_req, res, next) => {
  res.set({ "Cache-Control": "no-store", "Referrer-Policy": "no-referrer", "X-Robots-Tag": "noindex, nofollow" });
  next();
});

router.post("/public/quote-approval/view", async (req, res, next): Promise<void> => {
  const parsed = ViewQuoteApprovalBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: "Invalid approval link." }); return; }
  try {
    const offer = await db.transaction(async tx => {
      const { approval } = await resolveApproval(tx, parsed.data.token);
      return publicOffer(approval);
    });
    res.json(offer);
  } catch (err) { next(err); }
});

router.post("/public/quote-approval/accept", async (req, res, next): Promise<void> => {
  const parsed = AcceptQuoteApprovalBody.safeParse(req.body);
  if (!parsed.success || !parsed.data.signerName.trim()) {
    res.status(400).json({ error: "Your name and explicit agreement are required." }); return;
  }
  try {
    const result = await db.transaction(async tx => {
      const { approval, quote } = await resolveApproval(tx, parsed.data.token);
      const existingReceipt = approvalReceipt(approval);
      if (existingReceipt) return { receipt: existingReceipt, quote: null, notification: null };
      const { invoiceNumber } = await convertLockedQuote(tx, quote.id);
      const acceptedAt = new Date();
      await tx.update(quoteApprovalsTable).set({
        acceptedAt, signerName: parsed.data.signerName.trim(), acceptanceText: ACCEPTANCE_TEXT,
        // Do not trust caller-supplied forwarding headers as evidence of identity.
        acceptedIp: req.ip ?? req.socket.remoteAddress ?? null,
        acceptedUserAgent: req.get("user-agent")?.slice(0, 1000) ?? null,
        acceptedInvoiceNumber: invoiceNumber,
      }).where(eq(quoteApprovalsTable.id, approval.id));
      return {
        receipt: { invoiceNumber, acceptedAt: acceptedAt.toISOString() },
        quote,
        notification: {
          invoiceId: quote.id,
          quoteNumber: String(approval.snapshot.quoteNumber),
          signerName: parsed.data.signerName.trim(),
          invoiceNumber,
        },
      };
    });
    // Only the transaction that first records acceptance can reach this branch.
    // Retries (including concurrent ones) return the receipt without another email.
    // Start after commit and don't let slow or failed delivery block the receipt.
    if (result.notification) void notifyOwnerOfQuoteAcceptance(result.notification);
    if (result.quote) await consumeConvertedQuote(result.quote);
    res.json(AcceptQuoteApprovalResponse.parse(result.receipt));
  } catch (err) { next(err); }
});

export default router;
