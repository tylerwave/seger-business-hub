import { db, emailsTable, integrationSyncTable } from "@workspace/db";
import { and, eq, isNull, desc } from "drizzle-orm";
import { triageEmailRow } from "../lib/triage";
import { syncGmailInbox } from "../lib/gmail";
import { logger } from "../lib/logger";

const POLL_INTERVAL_MS = 5 * 60 * 1000;

let pollTimer: NodeJS.Timeout | null = null;
let gmailReadDisabled = false;

/**
 * Re-enable the background Gmail poll. Call this after a manual sync succeeds,
 * since a successful manual call proves the connection now has the read scope.
 */
export function reEnableGmailPoll() {
  if (gmailReadDisabled) {
    gmailReadDisabled = false;
    logger.info("auto-poll: gmail read re-enabled after successful manual sync");
  }
}

async function runGmailSync() {
  if (gmailReadDisabled) return;
  try {
    const result = await syncGmailInbox({ autoTriage: true, maxResults: 25 });
    if (result.imported > 0 || result.triaged > 0) {
      logger.info(result, "auto-poll: gmail sync");
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (/Gmail list failed: 40[13]/.test(msg)) {
      // Insufficient scope — stop hammering until the connection is re-authorized.
      gmailReadDisabled = true;
      logger.warn({ err }, "auto-poll: gmail read scope missing — disabling background poll until reconnect");
      return;
    }
    logger.warn({ err }, "auto-poll: gmail sync failed");
  }
}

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

async function runPass() {
  await runGmailSync();
  await runTriagePass();
}

/**
 * Background worker. Polls Gmail for new inbox messages and runs AI triage
 * on anything that hasn't been summarized yet. If Gmail returns 401/403,
 * the poll self-disables (the user can re-authorize from Settings) so we
 * don't burn the connector with permission errors.
 */
export function startAutoTriage() {
  if (pollTimer) return;
  setTimeout(runPass, 15_000);
  pollTimer = setInterval(runPass, POLL_INTERVAL_MS);
  db.insert(integrationSyncTable)
    .values({ provider: "auto-triage", cursor: null, lastSyncedAt: new Date() })
    .onConflictDoNothing()
    .catch(() => {});
}
