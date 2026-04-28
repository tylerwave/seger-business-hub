import { connectors, setSyncState } from "./connectors";
import { db, callLogsTable } from "@workspace/db";
import { eq } from "drizzle-orm";

interface TwilioCall {
  sid: string;
  from: string;
  from_formatted?: string;
  to: string;
  to_formatted?: string;
  direction: string;
  status: string;
  duration?: string;
  start_time?: string;
  end_time?: string;
}

export interface TwilioSyncSummary {
  imported: number;
  total: number;
}

function mapDirection(d: string): string {
  if (d.startsWith("inbound")) return "incoming";
  if (d.startsWith("outbound")) return "outgoing";
  return "incoming";
}

function mapStatus(s: string): string {
  if (s === "completed") return "completed";
  if (s === "no-answer" || s === "busy" || s === "failed") return "missed";
  if (s === "canceled") return "missed";
  return s;
}

export async function syncTwilioCalls(opts: { pageSize?: number } = {}): Promise<TwilioSyncSummary> {
  const pageSize = opts.pageSize ?? 50;
  const r = await connectors.proxy("twilio", `/2010-04-01/Accounts/.json`, { method: "GET" });
  if (!r.ok) throw new Error(`Twilio account lookup failed: ${r.status}`);
  const accountResp = (await r.json()) as { accounts?: Array<{ sid: string }>; sid?: string };
  const accountSid = accountResp.sid || accountResp.accounts?.[0]?.sid;
  if (!accountSid) throw new Error("No Twilio account SID available");

  const callsResp = await connectors.proxy(
    "twilio",
    `/2010-04-01/Accounts/${accountSid}/Calls.json?PageSize=${pageSize}`,
    { method: "GET" },
  );
  if (!callsResp.ok) throw new Error(`Twilio calls list failed: ${callsResp.status}`);
  const callsJson = (await callsResp.json()) as { calls?: TwilioCall[] };
  const calls = callsJson.calls ?? [];

  let imported = 0;
  for (const c of calls) {
    const externalId = `twilio:${c.sid}`;
    const existing = await db
      .select({ id: callLogsTable.id })
      .from(callLogsTable)
      .where(eq(callLogsTable.externalId, externalId));
    if (existing.length > 0) continue;

    const direction = mapDirection(c.direction);
    const remote = direction === "incoming" ? c.from : c.to;
    const remoteFmt =
      direction === "incoming" ? c.from_formatted || c.from : c.to_formatted || c.to;

    await db.insert(callLogsTable).values({
      externalId,
      source: "twilio",
      contactName: remoteFmt || remote,
      phoneNumber: remote,
      direction,
      status: mapStatus(c.status),
      durationSeconds: c.duration ? Number(c.duration) : 0,
      followUpRequired: false,
      occurredAt: c.start_time ? new Date(c.start_time) : new Date(),
    });
    imported++;
  }

  await setSyncState({ provider: "twilio", cursor: new Date().toISOString() });
  return { imported, total: calls.length };
}
