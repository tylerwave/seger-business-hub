import { db, emailsTable, integrationSyncTable } from "@workspace/db";
import { and, eq, isNull, desc } from "drizzle-orm";
import { triageEmailRow } from "../lib/triage";
import { syncGmailInbox } from "../lib/gmail";
import { logger } from "../lib/logger";
import { isConnectorAvailable } from "../lib/connectors";

const TRIAGE_INTERVAL_MS = 5 * 60 * 1000;
const GMAIL_SYNC_INTERVAL_MS = 10 * 60 * 1000;

let triageTimer: NodeJS.Timeout | null = null;
let gmailTimer: NodeJS.Timeout | null = null;

async function runTriagePass() {
  try {
    const rows = await db
      .select({ id: emailsTable.id })
      .from(emailsTable)
      .where(and(isNull(emailsTable.aiSummary), eq(emailsTable.archived, false)))
      .orderBy(desc(emailsTable.receivedAt))
      .limit(10);
    if (rows.length === 0) return;
    logger.info({ count: rows.length }, "auto-triage: processing untriaged emails");
    for (const r of rows) {
      try {
        await triageEmailRow(r.id);
      } catch (err) {
        logger.warn({ err, id: r.id }, "auto-triage: per-row failure");
      }
    }
  } catch (err) {
    logger.warn({ err }, "auto-triage: pass failed");
  }
}

async function runGmailPass() {
  try {
    const ok = await isConnectorAvailable("google-mail");
    if (!ok) return;
    const result = await syncGmailInbox({ autoTriage: true, maxResults: 25 });
    if (result.imported > 0) {
      logger.info({ result }, "auto-sync: gmail imported");
    }
  } catch (err) {
    logger.warn({ err }, "auto-sync: gmail failed");
  }
}

export function startAutoTriage() {
  if (triageTimer || gmailTimer) return;
  // Stagger first run a bit so the server boots cleanly
  setTimeout(() => {
    runGmailPass().then(runTriagePass);
  }, 15_000);
  gmailTimer = setInterval(runGmailPass, GMAIL_SYNC_INTERVAL_MS);
  triageTimer = setInterval(runTriagePass, TRIAGE_INTERVAL_MS);
  // Best-effort: ensure integration_sync row exists
  db.insert(integrationSyncTable)
    .values({ provider: "auto-triage", cursor: null, lastSyncedAt: new Date() })
    .onConflictDoNothing()
    .catch(() => {});
}
