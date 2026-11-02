import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import express, { type ErrorRequestHandler } from "express";
import { db, pool, invoicesTable, invoiceItemsTable, quoteApprovalsTable, integrationSyncTable } from "@workspace/db";
import { eq, inArray } from "drizzle-orm";
import router from "../src/routes";
import { OWNER_EMAIL } from "../src/middlewares/requireOwner";
import { issueApproval, hash, ACCEPTANCE_TEXT } from "../src/lib/quoteApproval";
import { loadInvoiceWithItems } from "../src/lib/quoteConversion";
import { connectors } from "../src/lib/connectors";

// Real PostgreSQL + real routers. Authentication is injected only in this isolated
// test server; public requests deliberately receive no user or owner session.
const app = express();
app.use(express.json());
app.use((req, _res, next) => {
  if (req.get("x-test-owner") === "true") {
    req.user = { id: "approval-test", email: OWNER_EMAIL, firstName: null, lastName: null, profileImageUrl: null };
  }
  req.isAuthenticated = (() => !!req.user) as typeof req.isAuthenticated;
  next();
});
app.use("/api", router);
app.use(((err, _req, res, _next) => {
  res.status(err.status ?? 500).json({ error: err.message });
}) as ErrorRequestHandler);
const server = app.listen(0, "127.0.0.1");
await new Promise<void>(resolve => server.on("listening", resolve));
const address = server.address();
assert(address && typeof address !== "string");
const base = `http://127.0.0.1:${address.port}/api`;
const run = randomUUID();
const ids: number[] = [];
let checks = 0;
const originalProxy = connectors.proxy;
const previousGmailState = await db.select().from(integrationSyncTable).where(eq(integrationSyncTable.provider, "gmail"));
const previousDemoMode = process.env.DEMO_MODE;
const notifications: { mime: string; body: string }[] = [];
let failNotification = false;
let releaseNotification: (() => void) | undefined;
let notificationGate: Promise<void> | undefined;
let completedNotifications = 0;
// Intercept outbound mail before any acceptance: tests never contact Gmail.
process.env.DEMO_MODE = "false";
connectors.proxy = (async (_provider: string, path: string, options?: RequestInit) => {
  if (path.endsWith("/profile")) return new Response("{}", { status: 403 });
  assert(path.endsWith("/messages/send"), "Unexpected outbound connector call");
  const mime = Buffer.from(JSON.parse(String(options?.body)).raw, "base64url").toString("utf8");
  const body = Buffer.from(mime.split("\r\n\r\n")[1]!, "base64").toString("utf8");
  notifications.push({ mime, body });
  // The email must only start after the acceptance transaction has committed.
  const number = body.match(/^Resulting invoice: (.+)$/m)?.[1];
  assert(number);
  const [committed] = await db.select().from(quoteApprovalsTable)
    .where(eq(quoteApprovalsTable.acceptedInvoiceNumber, number));
  assert(committed?.acceptedAt);
  assert.equal(committed.signerName, "Test Customer");
  await notificationGate;
  completedNotifications++;
  return new Response(JSON.stringify(failNotification ? { error: "test failure" } : { id: "test-notice" }), {
    status: failNotification ? 503 : 200,
  });
}) as typeof connectors.proxy;

async function waitForNotifications(count: number) {
  for (let attempt = 0; attempt < 200 && completedNotifications < count; attempt++) {
    await new Promise(resolve => setTimeout(resolve, 10));
  }
  assert.equal(completedNotifications, count);
  // Drain successful sends' sync-state write before restoring test state.
  await new Promise(resolve => setTimeout(resolve, 50));
}

async function request(path: string, body?: unknown, owner = false, method = "POST") {
  const response = await fetch(base + path, {
    method, headers: { "Content-Type": "application/json", ...(owner ? { "x-test-owner": "true" } : {}) },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  return { status: response.status, data: await response.json(), headers: response.headers };
}
async function fixture() {
  const [quote] = await db.insert(invoicesTable).values({
    documentType: "quote", quoteNumber: `Q-test-${run}-${ids.length}`,
    customerName: "Approval Test Customer", customerEmail: "approval-test@example.invalid",
    customerPhone: "PRIVATE-PHONE", contactId: 987654321,
    subtotal: 40, discount: 10, taxRate: 0.08, tax: 2.88, total: 38.88,
    balanceDue: 38.88, notes: "Saved terms: approval required before production.",
  }).returning();
  assert(quote);
  ids.push(quote.id);
  await db.insert(invoiceItemsTable).values({
    invoiceId: quote.id, productType: `Approval verification ${run}`,
    description: "Exact saved description", size: "M", color: "Gold",
    quantity: 2, unitPrice: 20, lineTotal: 40,
  });
  return { quote, ...(await issueApproval(quote.id, "approval-test@example.invalid")) };
}
const acceptBody = (token: string) => ({ token, signerName: "Test Customer", agreed: true });

try {
  const first = await fixture();
  assert.equal((await loadInvoiceWithItems(first.quote.id))?.invoiceNumber, null);
  const view = await request("/public/quote-approval/view", { token: first.token });
  assert.equal(view.status, 200);
  assert.equal(view.headers.get("cache-control"), "no-store");
  assert.equal(view.data.total, first.quote.total);
  assert.equal(view.data.items[0].description, "Exact saved description");
  for (const privateField of ["id", "contactId", "customerEmail", "customerPhone", "paymentStatus", "productionStatus", "tokenHash", "recipient"]) {
    assert.equal(privateField in view.data, false);
  }
  assert.equal("invoiceId" in view.data.items[0], false);
  checks++;

  assert.equal((await request("/invoices", undefined, false, "GET")).status, 401);
  assert.equal((await request(`/invoices/${first.quote.id}/quote-acceptance`, undefined, false, "GET")).status, 401);
  assert.equal((await request(`/invoices/${first.quote.id}/accept-quote`, {}, false)).status, 401);
  assert.equal((await request("/public/quote-approval/view", { token: "bad" })).status, 400);
  assert.equal((await request("/public/quote-approval/view", { token: "f".repeat(64) })).status, 404);
  checks++;

  assert.equal((await request("/public/quote-approval/accept", { ...acceptBody(first.token), agreed: false })).status, 400);
  assert.equal((await request("/public/quote-approval/accept", { ...acceptBody(first.token), signerName: "  " })).status, 400);
  checks++;

  notificationGate = new Promise<void>(resolve => { releaseNotification = resolve; });
  const concurrent = await Promise.all(Array.from({ length: 5 }, () => request("/public/quote-approval/accept", acceptBody(first.token))));
  concurrent.forEach(result => {
    assert.equal(result.status, 200);
    assert.deepEqual(result.data, concurrent[0].data);
  });
  const converted = await loadInvoiceWithItems(first.quote.id);
  // Even with Gmail paused, every acceptance request has already succeeded.
  assert.equal(completedNotifications, 0);
  releaseNotification!();
  notificationGate = undefined;
  await waitForNotifications(1);
  assert.equal(notifications.length, 1);
  assert(notifications[0].mime.includes(`To: ${OWNER_EMAIL}\r\n`));
  assert(notifications[0].body.includes(`Quote: ${first.quote.quoteNumber}`));
  assert(notifications[0].body.includes("Accepted by: Test Customer"));
  assert(notifications[0].body.includes(`Resulting invoice: ${converted?.invoiceNumber}`));
  assert(!notifications[0].mime.includes(first.token));
  assert(!notifications[0].body.includes(first.token));
  assert(!notifications[0].body.includes(hash(first.token)));
  assert.equal((await request("/public/quote-approval/accept", { ...acceptBody(first.token), signerName: "Changed retry signer" })).status, 200);
  assert.equal(notifications.length, 1);
  checks++;
  assert.equal(converted?.documentType, "invoice");
  assert.equal(converted?.total, first.quote.total);
  assert.equal(converted?.depositPaid, 0);
  assert.equal(converted?.balanceDue, converted?.total);
  assert.equal(converted?.paymentStatus, "Unpaid");
  assert.equal(converted?.productionStatus, "Pending");
  assert.equal(converted?.items.length, 1);
  const [evidence] = await db.select().from(quoteApprovalsTable).where(eq(quoteApprovalsTable.id, first.approval.id));
  assert.equal(evidence?.signerName, "Test Customer");
  assert.equal(evidence?.acceptanceText, ACCEPTANCE_TEXT);
  assert.equal(evidence?.tokenHash, hash(first.token));
  assert.notEqual(evidence?.tokenHash, first.token);
  assert(evidence?.acceptedIp);
  const reload = await request("/public/quote-approval/view", { token: first.token });
  assert.deepEqual(reload.data.receipt, concurrent[0].data);
  const ownerEvidence = await request(`/invoices/${first.quote.id}/quote-acceptance`, undefined, true, "GET");
  assert.equal(ownerEvidence.status, 200);
  assert.equal(ownerEvidence.data.offer.total, first.quote.total);
  checks++;

  const failedNotice = await fixture();
  failNotification = true;
  const failedDelivery = await request("/public/quote-approval/accept", acceptBody(failedNotice.token));
  assert.equal(failedDelivery.status, 200);
  await waitForNotifications(2);
  assert.equal((await loadInvoiceWithItems(failedNotice.quote.id))?.invoiceNumber, failedDelivery.data.invoiceNumber);
  const retryAfterFailure = await request("/public/quote-approval/accept", acceptBody(failedNotice.token));
  assert.deepEqual(retryAfterFailure.data, failedDelivery.data);
  assert.equal(notifications.length, 2, "Failed sends must not be repeated on token retries");
  failNotification = false;
  checks++;

  const demoNotice = await fixture();
  process.env.DEMO_MODE = "true";
  assert.equal((await request("/public/quote-approval/accept", acceptBody(demoNotice.token))).status, 200);
  assert.equal(notifications.length, 2, "Demo acceptance must not send mail");
  checks++;
  // Keep the remainder of the acceptance scenarios offline as well.

  const expired = await fixture();
  await db.update(quoteApprovalsTable).set({ expiresAt: new Date(Date.now() - 1000) }).where(eq(quoteApprovalsTable.id, expired.approval.id));
  assert.equal((await request("/public/quote-approval/view", { token: expired.token })).status, 410);
  assert.equal((await request("/public/quote-approval/accept", acceptBody(expired.token))).status, 410);
  assert.equal((await loadInvoiceWithItems(expired.quote.id))?.invoiceNumber, null);
  checks++;

  const stale = await fixture();
  const replacement = await issueApproval(stale.quote.id, "another@example.invalid");
  assert.equal((await request("/public/quote-approval/view", { token: stale.token })).status, 410);
  assert.equal((await request("/public/quote-approval/view", { token: replacement.token })).status, 200);
  await request(`/invoices/${stale.quote.id}`, {
    customerName: stale.quote.customerName, notes: "Edited terms",
    items: [{ productType: `Approval verification ${run}`, quantity: 2, unitPrice: 30 }],
  }, true, "PATCH");
  assert.equal((await request("/public/quote-approval/accept", acceptBody(replacement.token))).status, 410);
  checks++;

  const deleted = await fixture();
  assert.equal((await request(`/invoices/${deleted.quote.id}`, undefined, true, "DELETE")).status, 200);
  assert.equal((await request("/public/quote-approval/accept", acceptBody(deleted.token))).status, 410);
  checks++;

  const race = await fixture();
  const results = await Promise.all([
    request(`/invoices/${race.quote.id}/accept-quote`, {}, true),
    request("/public/quote-approval/accept", acceptBody(race.token)),
  ]);
  assert.equal(results.filter(result => result.status === 200).length, 1);
  assert.equal(results.filter(result => result.status === 409).length, 1);
  assert.equal((await loadInvoiceWithItems(race.quote.id))?.documentType, "invoice");
  checks++;

  const left = await fixture();
  const right = await fixture();
  const distinct = await Promise.all([
    request("/public/quote-approval/accept", acceptBody(left.token)),
    request("/public/quote-approval/accept", acceptBody(right.token)),
  ]);
  assert(distinct.every(result => result.status === 200));
  assert.notEqual(distinct[0].data.invoiceNumber, distinct[1].data.invoiceNumber);
  checks++;

  // Evidence remains the original accepted offer even after an invoice edit.
  await request(`/invoices/${first.quote.id}`, {
    customerName: first.quote.customerName, notes: "Changed invoice",
    items: [{ productType: `Approval verification ${run}`, quantity: 1, unitPrice: 99 }],
  }, true, "PATCH");
  const retained = await request(`/invoices/${first.quote.id}/quote-acceptance`, undefined, true, "GET");
  assert.equal(retained.data.offer.total, first.quote.total);
  assert.equal(retained.data.offer.notes, first.quote.notes);
  checks++;

  // Exercise real MIME generation and link issuance while intercepting every
  // external connector call. These tests cannot send a real email.
  process.env.DEMO_MODE = "false";
  let mailText = "";
  let failSend = false;
  connectors.proxy = (async (_provider: string, path: string, options?: RequestInit) => {
    if (path.endsWith("/profile")) return new Response("{}", { status: 403 });
    assert(path.endsWith("/messages/send"), "Unexpected outbound connector call");
    const raw = JSON.parse(String(options?.body)).raw;
    const mime = Buffer.from(raw, "base64url").toString("utf8");
    assert(!mime.includes("multipart/mixed"), "Quotes must not attach an unsaved PDF");
    mailText = Buffer.from(mime.split("\r\n\r\n")[1]!, "base64").toString("utf8");
    return new Response(JSON.stringify(failSend ? { error: "test failure" } : { id: "test-mail" }), { status: failSend ? 503 : 200 });
  }) as typeof connectors.proxy;
  const emailed = await fixture();
  const emailInput = {
    to: "approval-test@example.invalid", subject: "Your quote", body: "Please review your saved quote.",
    pdfBase64: "not-used-for-quotes", pdfFilename: "quote.pdf",
    approvalPageUrl: "https://example.invalid/review-quote",
  };
  const sent = await request(`/invoices/${emailed.quote.id}/email`, emailInput, true);
  assert.equal(sent.status, 200);
  assert(mailText.includes("https://example.invalid/review-quote#token="));
  assert(mailText.includes("no payment is taken"));
  const sentToken = mailText.match(/#token=([a-f0-9]{64})/)?.[1];
  assert(sentToken);
  assert.equal((await request("/public/quote-approval/view", { token: sentToken })).status, 200);
  assert.equal((await request("/public/quote-approval/view", { token: emailed.token })).status, 410);
  failSend = true;
  assert.equal((await request(`/invoices/${emailed.quote.id}/email`, emailInput, true)).status, 500);
  const failedToken = mailText.match(/#token=([a-f0-9]{64})/)?.[1];
  assert(failedToken);
  assert.equal((await request("/public/quote-approval/view", { token: failedToken })).status, 410);
  checks++;
  process.stdout.write(`Passed ${checks} quote approval integration scenarios.\n`);
} finally {
  connectors.proxy = originalProxy;
  if (previousDemoMode === undefined) delete process.env.DEMO_MODE;
  else process.env.DEMO_MODE = previousDemoMode;
  await db.delete(integrationSyncTable).where(eq(integrationSyncTable.provider, "gmail"));
  if (previousGmailState.length) await db.insert(integrationSyncTable).values(previousGmailState);
  if (ids.length) {
    await db.delete(quoteApprovalsTable).where(inArray(quoteApprovalsTable.invoiceId, ids));
    await db.delete(invoiceItemsTable).where(inArray(invoiceItemsTable.invoiceId, ids));
    await db.delete(invoicesTable).where(inArray(invoicesTable.id, ids));
  }
  await new Promise<void>(resolve => server.close(() => resolve()));
  await pool.end();
}
