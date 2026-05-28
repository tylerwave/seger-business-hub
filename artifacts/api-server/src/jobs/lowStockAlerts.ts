import { listLowStock } from "../lib/inventory";
import { sendGmailMessage } from "../lib/gmail";
import { isDemoMode } from "../lib/demoMode";
import { logger } from "../lib/logger";

const ALERT_RECIPIENTS = [
  "yellowroseswag@gmail.com",
  "tyleraisolutions@gmail.com",
  "dlucas1026@gmail.com",
];

const ALERT_SUBJECT = "Inventory Alert";
const ALERT_BODY =
  "Inventory is low. You may need to reorder Inventory to avoid delays on upcoming orders. ThankYou";

const POLL_INTERVAL_MS = 30 * 60 * 1000; // every 30 minutes
let timer: NodeJS.Timeout | null = null;

function alertsDisabled(): boolean {
  // Temporary kill-switch. Set INVENTORY_ALERTS_ENABLED="false" (or "0") on the
  // deployment to pause low-stock emails without removing the code path.
  const v = (process.env["INVENTORY_ALERTS_ENABLED"] ?? "").trim().toLowerCase();
  return v === "false" || v === "0" || v === "no" || v === "off";
}

async function runOnce(): Promise<void> {
  try {
    if (alertsDisabled()) {
      logger.info({}, "low-stock alerts disabled via INVENTORY_ALERTS_ENABLED");
      return;
    }
    const lowStock = await listLowStock();
    if (lowStock.length === 0) return;

    if (isDemoMode()) {
      logger.info(
        { count: lowStock.length, recipients: ALERT_RECIPIENTS },
        "demo mode: low-stock alert email suppressed",
      );
      return;
    }

    const lines = lowStock.map((row) => {
      const parts = [row.productType];
      if (row.size) parts.push(row.size);
      if (row.color) parts.push(row.color);
      return `• ${parts.join(" / ")} — ${row.quantity} on hand (reorder at ${row.reorderThreshold})`;
    });
    const body = `${ALERT_BODY}\n\nLow-stock items:\n${lines.join("\n")}`;

    for (const to of ALERT_RECIPIENTS) {
      try {
        await sendGmailMessage({ to, subject: ALERT_SUBJECT, body });
        logger.info({ to, count: lowStock.length }, "low-stock alert sent");
      } catch (err) {
        logger.warn({ err, to }, "low-stock alert failed for recipient");
      }
    }
  } catch (err) {
    logger.warn({ err }, "low-stock alert pass failed");
  }
}

export function startLowStockAlerts(): void {
  if (timer) return;
  setTimeout(runOnce, 60_000);
  timer = setInterval(runOnce, POLL_INTERVAL_MS);
}

export async function triggerLowStockAlertsNow(): Promise<void> {
  await runOnce();
}
