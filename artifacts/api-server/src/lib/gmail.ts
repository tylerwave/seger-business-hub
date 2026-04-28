import { connectors, setSyncState } from "./connectors";
import { db, emailsTable, profileTable } from "@workspace/db";
import { sql } from "drizzle-orm";
import { triageEmailRow } from "./triage";

interface GmailMessageHeader {
  name: string;
  value: string;
}

interface GmailMessagePart {
  partId?: string;
  mimeType?: string;
  filename?: string;
  body?: { data?: string; size?: number };
  parts?: GmailMessagePart[];
}

interface GmailMessage {
  id: string;
  threadId?: string;
  snippet?: string;
  internalDate?: string;
  payload?: {
    headers?: GmailMessageHeader[];
    mimeType?: string;
    body?: { data?: string };
    parts?: GmailMessagePart[];
  };
}

function decodeBase64Url(s: string): string {
  try {
    const b64 = s.replace(/-/g, "+").replace(/_/g, "/");
    return Buffer.from(b64, "base64").toString("utf-8");
  } catch {
    return "";
  }
}

function extractBody(payload: GmailMessage["payload"]): string {
  if (!payload) return "";
  const collect = (parts: GmailMessagePart[] | undefined): string => {
    if (!parts) return "";
    for (const p of parts) {
      if (p.mimeType === "text/plain" && p.body?.data) return decodeBase64Url(p.body.data);
    }
    for (const p of parts) {
      if (p.mimeType === "text/html" && p.body?.data) {
        return decodeBase64Url(p.body.data).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
      }
    }
    for (const p of parts) {
      if (p.parts) {
        const nested = collect(p.parts);
        if (nested) return nested;
      }
    }
    return "";
  };
  if (payload.body?.data) return decodeBase64Url(payload.body.data);
  return collect(payload.parts);
}

function parseHeader(headers: GmailMessageHeader[] | undefined, name: string): string {
  if (!headers) return "";
  const h = headers.find((h) => h.name.toLowerCase() === name.toLowerCase());
  return h?.value ?? "";
}

function parseFromAddress(raw: string): { name: string; email: string } {
  if (!raw) return { name: "Unknown sender", email: "unknown@unknown" };
  const match = raw.match(/^\s*"?([^"<]*)"?\s*<([^>]+)>\s*$/);
  if (match) {
    const name = match[1].trim() || match[2];
    const email = match[2].trim();
    return { name, email };
  }
  return { name: raw, email: raw };
}

export interface GmailSyncSummary {
  imported: number;
  skipped: number;
  total: number;
  triaged: number;
}

export async function syncGmailInbox(opts: { autoTriage?: boolean; maxResults?: number } = {}): Promise<GmailSyncSummary> {
  const max = opts.maxResults ?? 25;
  const listResp = await connectors.proxy(
    "google-mail",
    `/gmail/v1/users/me/messages?maxResults=${max}&labelIds=INBOX`,
    { method: "GET" },
  );
  if (!listResp.ok) {
    throw new Error(`Gmail list failed: ${listResp.status}`);
  }
  const listJson = (await listResp.json()) as { messages?: { id: string }[] };
  const messageRefs = listJson.messages ?? [];

  const [profile] = await db.select().from(profileTable).limit(1);
  const ownerEmail = profile?.email || "tbssystems001@gmail.com";

  let imported = 0;
  let skipped = 0;
  let triaged = 0;

  for (const ref of messageRefs) {
    const detailResp = await connectors.proxy(
      "google-mail",
      `/gmail/v1/users/me/messages/${ref.id}?format=full`,
      { method: "GET" },
    );
    if (!detailResp.ok) {
      skipped++;
      continue;
    }
    const m = (await detailResp.json()) as GmailMessage;

    const fromRaw = parseHeader(m.payload?.headers, "From");
    const subject = parseHeader(m.payload?.headers, "Subject") || "(no subject)";
    const { name: fromName, email: fromEmail } = parseFromAddress(fromRaw);
    const body = extractBody(m.payload) || m.snippet || "";
    const preview = (m.snippet || body.slice(0, 200)).slice(0, 280);
    const receivedAt = m.internalDate ? new Date(Number(m.internalDate)) : new Date();

    const inserted = await db
      .insert(emailsTable)
      .values({
        externalId: `gmail:${m.id}`,
        source: "gmail",
        fromName,
        fromEmail,
        toEmail: ownerEmail,
        subject,
        body,
        preview,
        priority: "normal",
        category: "inbox",
        read: false,
        starred: false,
        archived: false,
        receivedAt,
      })
      .onConflictDoNothing({ target: emailsTable.externalId })
      .returning({ id: emailsTable.id });

    if (inserted.length > 0) {
      imported++;
      if (opts.autoTriage) {
        try {
          await triageEmailRow(inserted[0].id);
          triaged++;
        } catch {
          // swallow per-message triage errors
        }
      }
    } else {
      skipped++;
    }
  }

  await setSyncState({ provider: "gmail", cursor: String(Date.now()) });

  // Drop any stale "manual" seed emails once a real Gmail sync has happened, so the UI
  // shows the live inbox not seed content.
  await db.execute(
    sql`DELETE FROM emails WHERE source = 'manual' AND external_id IS NULL AND created_at < NOW() - interval '1 minute'`,
  );

  return { imported, skipped, total: messageRefs.length, triaged };
}
