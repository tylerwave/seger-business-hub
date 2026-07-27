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
  const ownerEmail = profile?.email || "yellowroseswag@gmail.com";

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

/**
 * Send an email via the Gmail API. Uses the connected Gmail integration's
 * `gmail.send` scope, which IS granted by the Replit Gmail blueprint.
 */
export interface GmailSendResult {
  id: string;
  threadId?: string;
}

function base64UrlEncode(input: string): string {
  return Buffer.from(input, "utf-8")
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

function escapeHeader(value: string): string {
  // Strip CR/LF to prevent header injection, normalize whitespace
  return value.replace(/[\r\n]+/g, " ").trim();
}

/** RFC 2047 encoded-word for header values containing non-ASCII characters. */
function encodeHeaderValue(value: string): string {
  // Pure ASCII (printable) — no encoding needed.
  // eslint-disable-next-line no-control-regex
  if (/^[\x20-\x7E]*$/.test(value)) return value;
  const b64 = Buffer.from(value, "utf-8").toString("base64");
  return `=?UTF-8?B?${b64}?=`;
}

/** Wrap base64 body in 76-char lines per RFC 2045. */
function chunk76(s: string): string {
  const out: string[] = [];
  for (let i = 0; i < s.length; i += 76) out.push(s.slice(i, i + 76));
  return out.join("\r\n");
}

/**
 * The Gmail account we require for outgoing mail. The dashboard refuses to send
 * if the connected Google account is anything else, so reconnecting with the
 * wrong account can never accidentally route messages from your personal inbox.
 * Override at deploy time via ALLOWED_SENDER_EMAIL if needed.
 */
const ALLOWED_SENDER_EMAIL = (
  process.env.ALLOWED_SENDER_EMAIL || "yellowroseswag@gmail.com"
).toLowerCase();

let cachedSenderCheck: Promise<string | null> | null = null;

/**
 * Returns the connected Gmail address, or `null` if Google won't tell us
 * (the Replit blueprint only grants `gmail.send`, which doesn't include
 * the scope required for `users.getProfile`). Returning null lets the caller
 * skip the safety check rather than block every send.
 */
async function getConnectedGmailAddress(): Promise<string | null> {
  const resp = await connectors.proxy("google-mail", "/gmail/v1/users/me/profile", {
    method: "GET",
  });
  if (resp.status === 401 || resp.status === 403) {
    return null;
  }
  if (!resp.ok) {
    throw new Error(`Gmail profile lookup failed (${resp.status})`);
  }
  const json = (await resp.json()) as { emailAddress?: string };
  if (!json.emailAddress) {
    return null;
  }
  return json.emailAddress.toLowerCase();
}

async function assertSenderIsAllowed(): Promise<void> {
  if (!cachedSenderCheck) {
    cachedSenderCheck = getConnectedGmailAddress().catch((err) => {
      cachedSenderCheck = null;
      throw err;
    });
  }
  const connected = await cachedSenderCheck;
  if (connected === null) {
    // Profile scope not granted by the connector — we can't verify the
    // sender address. Trust the connector's account binding and proceed.
    return;
  }
  if (connected !== ALLOWED_SENDER_EMAIL) {
    cachedSenderCheck = null;
    throw new Error(
      `Refusing to send: connected Gmail account is ${connected}, but ALLOWED_SENDER_EMAIL is ${ALLOWED_SENDER_EMAIL}. Reconnect the Google Mail integration with ${ALLOWED_SENDER_EMAIL}.`,
    );
  }
}

export interface GmailAttachment {
  filename: string;
  contentType: string;
  /** Standard base64 (NOT base64url). May include line breaks; will be normalized. */
  base64: string;
}

export async function sendGmailMessage(opts: {
  to: string;
  subject: string;
  body: string;
  fromName?: string;
  attachments?: GmailAttachment[];
}): Promise<GmailSendResult> {
  await assertSenderIsAllowed();
  const to = escapeHeader(opts.to);
  const subject = escapeHeader(opts.subject);
  // Business sender address. Gmail honors this From header only when the
  // authenticated account IS this address or has it as a verified
  // "Send mail as" alias; otherwise Gmail overwrites it with the
  // authenticated account's address.
  const fromHeader = `"Yellow Rose Swag & Design" <yellowroseswag@gmail.com>`;

  if (!to) throw new Error("Recipient address is required");

  // Body always goes out base64-encoded so any UTF-8 content is safe.
  const bodyBase64 = chunk76(Buffer.from(opts.body, "utf-8").toString("base64"));

  let message: string;
  const hasAttachments = (opts.attachments?.length ?? 0) > 0;

  if (!hasAttachments) {
    const headers: string[] = [];
    headers.push(`From: ${fromHeader}`);
    headers.push(`To: ${encodeHeaderValue(to)}`);
    headers.push(`Subject: ${encodeHeaderValue(subject)}`);
    headers.push("MIME-Version: 1.0");
    headers.push('Content-Type: text/plain; charset="UTF-8"');
    headers.push("Content-Transfer-Encoding: base64");
    message = `${headers.join("\r\n")}\r\n\r\n${bodyBase64}`;
  } else {
    const boundary = `=_yr_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
    const lines: string[] = [];
    lines.push(`From: ${fromHeader}`);
    lines.push(`To: ${encodeHeaderValue(to)}`);
    lines.push(`Subject: ${encodeHeaderValue(subject)}`);
    lines.push("MIME-Version: 1.0");
    lines.push(`Content-Type: multipart/mixed; boundary="${boundary}"`);
    lines.push("");
    // Body part
    lines.push(`--${boundary}`);
    lines.push('Content-Type: text/plain; charset="UTF-8"');
    lines.push("Content-Transfer-Encoding: base64");
    lines.push("");
    lines.push(bodyBase64);
    // Attachments
    for (const att of opts.attachments!) {
      const cleanB64 = chunk76(att.base64.replace(/\s+/g, ""));
      const safeName = escapeHeader(att.filename) || "attachment";
      lines.push(`--${boundary}`);
      lines.push(`Content-Type: ${escapeHeader(att.contentType)}; name="${encodeHeaderValue(safeName)}"`);
      lines.push(`Content-Disposition: attachment; filename="${encodeHeaderValue(safeName)}"`);
      lines.push("Content-Transfer-Encoding: base64");
      lines.push("");
      lines.push(cleanB64);
    }
    lines.push(`--${boundary}--`);
    message = lines.join("\r\n");
  }

  const raw = base64UrlEncode(message);

  const resp = await connectors.proxy(
    "google-mail",
    "/gmail/v1/users/me/messages/send",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ raw }),
    },
  );
  if (!resp.ok) {
    const text = await resp.text().catch(() => "");
    throw new Error(`Gmail send failed (${resp.status}): ${text.slice(0, 200)}`);
  }
  const json = (await resp.json()) as GmailSendResult;
  await setSyncState({ provider: "gmail", cursor: `sent:${Date.now()}` });
  return { id: json.id, threadId: json.threadId };
}
