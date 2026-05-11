import { db, emailsTable, integrationSyncTable } from "@workspace/db";
import { and, eq, isNull, desc } from "drizzle-orm";
import { triageEmailRow } from "../lib/triage";
import { syncGmailInbox } from "../lib/gmail";
import { syncGoogleCalendarEvents } from "../lib/gcal";
import { logger } from "../lib/logger";

const POLL_INTERVAL_MS = 5 * 60 * 1000;
const GCAL_POLL_INTERVAL_MS = 10 * 60 * 1000;

// The Replit Gmail connector only grants gmail.send — it cannot list the
// inbox, so the background read poll structurally returns 403. We default to
// disabled to keep the logs quiet. To enable a true inbox read flow, wire up
// direct Google OAuth (CLIENT_ID/CLIENT_SECRET/REFRESH_TOKEN) and set
// GMAIL_READ_ENABLED=true.
const GMAIL_READ_ENABLED = process.env.GMAIL_READ_ENABLED === "true";

let pollTimer: NodeJS.Timeout | null = null;
let gcalTimer: NodeJS.Timeout | null = null;
let gmailReadDisabled = !GMAIL_READ_ENABLED;
let gcalDisabled = false;

/**
 * Re-enable the background Gmail poll. Call this after a manual sync succeeds,
 * since a successful manual call proves the connection now has the read scope.
 */
export function reEnableGmailPoll() {
  // Only honor re-enable when the operator has opted into Gmail reads via env.
  // Otherwise the connector will just 403 again on the next poll.
  if (!GMAIL_READ_ENABLED) return;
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

async function runGcalSync() {
  if (gcalDisabled) return;
  try {
    const result = await syncGoogleCalendarEvents();
    if (result.imported > 0 || result.updated > 0) {
      logger.info(result, "auto-poll: gcal sync");
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (/40[13]/.test(msg) || /not.*connect/i.test(msg)) {
      gcalDisabled = true;
      logger.warn(
        { err },
        "auto-poll: google calendar unreachable — disabling background sync until reconnect",
      );
      return;
    }
    logger.warn({ err }, "auto-poll: gcal sync failed");
  }
}

/**
 * Re-enable the background Google Calendar sync after a successful manual sync.
 */
export function reEnableGcalPoll() {
  if (gcalDisabled) {
    gcalDisabled = false;
    logger.info("auto-poll: gcal re-enabled after successful manual sync");
  }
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

  if (!gcalTimer) {
    setTimeout(runGcalSync, 30_000);
    gcalTimer = setInterval(runGcalSync, GCAL_POLL_INTERVAL_MS);
  }
}
