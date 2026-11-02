import { sendGmailMessage } from "./gmail";
import { isDemoMode } from "./demoMode";
import { logger } from "./logger";
import { OWNER_EMAIL } from "../middlewares/requireOwner";

// Deliberately accept only notification fields, never an approval row or token.
export async function notifyOwnerOfQuoteAcceptance(notice: {
  invoiceId: number;
  quoteNumber: string;
  signerName: string;
  invoiceNumber: string;
}): Promise<void> {
  try {
    if (isDemoMode()) {
      logger.info({ invoiceId: notice.invoiceId }, "demo mode: quote acceptance notification suppressed");
      return;
    }
    await sendGmailMessage({
      to: OWNER_EMAIL,
      subject: `Quote ${notice.quoteNumber} accepted — Invoice ${notice.invoiceNumber}`,
      body: [
        `Quote: ${notice.quoteNumber}`,
        `Accepted by: ${notice.signerName}`,
        `Resulting invoice: ${notice.invoiceNumber}`,
        "",
        "The customer accepted the quote. An unpaid invoice has been created; no payment was taken.",
      ].join("\n"),
    });
  } catch {
    // Provider errors can contain request content. Log only a safe identifier.
    // Acceptance is already committed and must not depend on email delivery.
    logger.warn({ invoiceId: notice.invoiceId }, "quote acceptance owner notification failed");
  }
}
