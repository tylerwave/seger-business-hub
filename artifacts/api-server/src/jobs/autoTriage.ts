import { db, emailsTable, integrationSyncTable } from "@workspace/db";
import { and, eq, isNull, desc } from "drizzle-orm";
import { triageEmailRow } from "../lib/triage";
import { logger } from "../lib/logger";

const TRIAGE_INTERVAL_MS = 5 * 60 * 1000;

let triageTimer: NodeJS.Timeout | null = null;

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

/**
 * Background worker. Gmail polling is disabled because the granted Gmail
 * scopes don't allow inbox reads — that loop just produced 403s. The triage
 * sweep still runs so any emails added (manually, via webhook, or via a
 * future custom OAuth path) get auto-summarized.
 */
export function startAutoTriage() {
  if (triageTimer) return;
  setTimeout(runTriagePass, 15_000);
  triageTimer = setInterval(runTriagePass, TRIAGE_INTERVAL_MS);
  db.insert(integrationSyncTable)
    .values({ provider: "auto-triage", cursor: null, lastSyncedAt: new Date() })
    .onConflictDoNothing()
    .catch(() => {});
}
