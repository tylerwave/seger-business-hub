import { useEffect, useRef, useState } from "react";
import {
  useViewQuoteApproval,
  useAcceptQuoteApproval,
} from "@workspace/api-client-react";
import type {
  PublicQuoteOffer,
  QuoteApprovalReceipt,
} from "@workspace/api-client-react";
import {
  AlertTriangle,
  CalendarClock,
  Check,
  FileCheck2,
  Loader2,
  Lock,
  RotateCw,
  ShieldCheck,
} from "lucide-react";

const TOKEN_RE = /^[a-f0-9]{64}$/;

function readToken(): string | null {
  const hash = window.location.hash.replace(/^#/, "");
  const params = new URLSearchParams(hash);
  const t = params.get("token");
  return t && TOKEN_RE.test(t) ? t : null;
}

const money = (n: number) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(n);

function fmtDate(s: string | null | undefined, withTime = false) {
  if (!s) return "—";
  const d = new Date(s);
  if (Number.isNaN(d.getTime())) return s;
  return withTime
    ? d.toLocaleString("en-US", { dateStyle: "long", timeStyle: "short" })
    : d.toLocaleDateString("en-US", { dateStyle: "long", timeZone: /^\d{4}-\d{2}-\d{2}$/.test(s) ? "UTC" : undefined });
}

function pct(n: number) {
  return `${Number(n.toFixed(3))}%`;
}

type ErrKind = "invalid" | "expired" | "conflict" | "network" | "other";

function classify(err: unknown): { kind: ErrKind; message: string } {
  const e = err as { status?: number; data?: { error?: string } | null; message?: string } | null;
  const status = e?.status;
  const serverMsg = e?.data && typeof e.data === "object" ? e.data.error : undefined;
  if (status === 404 || status === 400 || status === 401 || status === 403)
    return { kind: "invalid", message: serverMsg ?? "This review link is not valid." };
  if (status === 410) return { kind: "expired", message: serverMsg ?? "This offer has expired." };
  if (status === 409) return { kind: "conflict", message: serverMsg ?? "This offer changed since it was sent." };
  if (!status) return { kind: "network", message: "We couldn't reach the server. Check your connection and try again." };
  return { kind: "other", message: serverMsg ?? "Something went wrong. Please try again." };
}

function useMeta() {
  useEffect(() => {
    const prevTitle = document.title;
    document.title = "Review your quote — Yellow Rose Swag & Design";
    const add = (name: string, content: string) => {
      const m = document.createElement("meta");
      m.name = name;
      m.content = content;
      document.head.appendChild(m);
      return m;
    };
    const a = add("robots", "noindex, nofollow");
    const b = add("referrer", "no-referrer");
    return () => {
      document.title = prevTitle;
      a.remove();
      b.remove();
    };
  }, []);
}

function Brand() {
  return (
    <div className="flex items-center gap-3">
      <div className="h-10 w-10 rounded-full bg-[hsl(48_95%_55%)] grid place-items-center ring-4 ring-[hsl(48_95%_55%/0.2)]">
        <span className="font-serif italic text-lg font-bold text-[hsl(220_60%_12%)]">Y</span>
      </div>
      <div className="leading-tight">
        <div className="font-semibold tracking-tight text-[hsl(48_90%_94%)]">Yellow Rose Swag &amp; Design</div>
        <div className="text-[11px] uppercase tracking-[0.2em] text-[hsl(48_60%_70%)]">Quote review</div>
      </div>
    </div>
  );
}

function Frame({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-[100dvh] bg-[hsl(45_45%_96%)] text-[hsl(220_50%_10%)]">
      <header className="bg-[hsl(220_55%_12%)] relative overflow-hidden">
        <div className="absolute inset-0 opacity-[0.07] bg-[repeating-linear-gradient(135deg,hsl(48_95%_55%)_0_2px,transparent_2px_14px)]" />
        <div className="relative max-w-4xl mx-auto px-5 py-6 flex items-center justify-between">
          <Brand />
          <span className="hidden sm:flex items-center gap-1.5 text-xs text-[hsl(48_60%_75%)]">
            <Lock className="h-3.5 w-3.5" /> Private link
          </span>
        </div>
        <div className="h-1 bg-[hsl(48_95%_55%)]" />
      </header>
      <main className="max-w-4xl mx-auto px-4 sm:px-5 py-8 sm:py-12">{children}</main>
      <footer className="max-w-4xl mx-auto px-5 pb-10 text-xs text-[hsl(220_25%_45%)]">
        This page was shared privately with you. Please don't forward the link.
      </footer>
    </div>
  );
}

function Notice({
  tone,
  title,
  body,
  action,
  testId,
}: {
  tone: "warn" | "error";
  title: string;
  body: string;
  action?: React.ReactNode;
  testId: string;
}) {
  return (
    <div
      data-testid={testId}
      className={`rounded-2xl border p-6 sm:p-8 bg-[hsl(45_60%_99%)] ${
        tone === "error" ? "border-[hsl(22_85%_52%/0.4)]" : "border-[hsl(40_80%_50%/0.45)]"
      }`}
    >
      <div className="flex gap-4">
        <div
          className={`h-11 w-11 shrink-0 rounded-full grid place-items-center ${
            tone === "error" ? "bg-[hsl(22_85%_52%/0.12)] text-[hsl(22_85%_42%)]" : "bg-[hsl(48_95%_55%/0.25)] text-[hsl(35_80%_30%)]"
          }`}
        >
          <AlertTriangle className="h-5 w-5" />
        </div>
        <div>
          <h1 className="text-xl font-semibold tracking-tight">{title}</h1>
          <p className="mt-1.5 text-[hsl(220_25%_35%)] max-w-prose">{body}</p>
          {action && <div className="mt-5">{action}</div>}
        </div>
      </div>
    </div>
  );
}

function Skeleton() {
  return (
    <div data-testid="status-loading" className="animate-pulse space-y-6" aria-busy="true">
      <div className="h-4 w-32 rounded bg-[hsl(220_20%_88%)]" />
      <div className="h-10 w-2/3 rounded bg-[hsl(220_20%_88%)]" />
      <div className="rounded-2xl bg-[hsl(45_60%_99%)] border border-[hsl(220_20%_90%)] p-6 space-y-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-5 rounded bg-[hsl(220_20%_92%)]" style={{ width: `${90 - i * 12}%` }} />
        ))}
      </div>
    </div>
  );
}

function Receipt({ receipt, offer }: { receipt: QuoteApprovalReceipt; offer: PublicQuoteOffer | null }) {
  return (
    <div data-testid="card-receipt" className="rounded-2xl overflow-hidden border border-[hsl(220_20%_88%)] bg-[hsl(45_60%_99%)] shadow-[0_20px_50px_-30px_hsl(220_55%_12%/0.5)]">
      <div className="bg-[hsl(220_55%_12%)] px-6 sm:px-8 py-8 text-[hsl(48_90%_94%)]">
        <div className="h-12 w-12 rounded-full bg-[hsl(48_95%_55%)] grid place-items-center text-[hsl(220_60%_12%)]">
          <Check className="h-6 w-6" strokeWidth={3} />
        </div>
        <h1 className="mt-5 text-2xl sm:text-3xl font-semibold tracking-tight">Quote accepted</h1>
        <p className="mt-2 text-[hsl(48_50%_80%)] max-w-prose">
          Thank you{offer ? `, ${offer.customerName}` : ""}. Your order is confirmed and an invoice has been created.
        </p>
      </div>
      <dl className="grid sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-[hsl(220_20%_90%)]">
        <div className="px-6 sm:px-8 py-5">
          <dt className="text-xs uppercase tracking-[0.15em] text-[hsl(220_25%_45%)]">Invoice number</dt>
          <dd data-testid="text-invoice-number" className="mt-1 font-mono text-xl font-semibold">{receipt.invoiceNumber}</dd>
        </div>
        <div className="px-6 sm:px-8 py-5">
          <dt className="text-xs uppercase tracking-[0.15em] text-[hsl(220_25%_45%)]">Accepted</dt>
          <dd data-testid="text-accepted-at" className="mt-1 text-lg font-medium">{fmtDate(receipt.acceptedAt, true)}</dd>
        </div>
      </dl>
      <div className="px-6 sm:px-8 py-5 border-t border-[hsl(220_20%_90%)] bg-[hsl(48_40%_94%)] text-sm text-[hsl(220_25%_30%)]">
        {offer && <>Quote {offer.quoteNumber} · {money(offer.total)}. </>}
        No payment was taken. Yellow Rose Swag &amp; Design will follow up with payment details for your invoice. Keep this page or note your invoice number for reference.
      </div>
    </div>
  );
}

export default function QuoteApproval() {
  useMeta();
  const [token] = useState<string | null>(() => readToken());
  const [offer, setOffer] = useState<PublicQuoteOffer | null>(null);
  const [receipt, setReceipt] = useState<QuoteApprovalReceipt | null>(null);
  const [agreed, setAgreed] = useState(false);
  const [signer, setSigner] = useState("");
  const [touched, setTouched] = useState(false);

  const view = useViewQuoteApproval({ mutation: { retry: false } });
  const accept = useAcceptQuoteApproval({ mutation: { retry: false } });
  const viewRef = useRef(view.mutate);
  viewRef.current = view.mutate;

  const load = () => {
    if (!token) return;
    viewRef.current(
      { data: { token } },
      {
        onSuccess: (o) => {
          setOffer(o);
          if (o.receipt) setReceipt(o.receipt);
        },
      },
    );
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const trimmed = signer.trim();
  const expired = offer ? new Date(offer.expiresAt).getTime() < Date.now() : false;
  const canSubmit = !!offer && agreed && trimmed.length > 0 && trimmed.length <= 200 && !accept.isPending && !expired;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setTouched(true);
    if (!token || !canSubmit) return;
    accept.mutate(
      { data: { token, signerName: trimmed, agreed: true } },
      { onSuccess: (r) => setReceipt(r) },
    );
  };

  if (!token) {
    return (
      <Frame>
        <Notice
          testId="status-missing-token"
          tone="error"
          title="This link is incomplete"
          body="The review link is missing its security code or was cut off. Open the link directly from your email, or ask Yellow Rose Swag & Design to resend it."
        />
      </Frame>
    );
  }

  if (receipt) {
    return (
      <Frame>
        <Receipt receipt={receipt} offer={offer} />
      </Frame>
    );
  }

  if (view.isError && !offer) {
    const { kind, message } = classify(view.error);
    return (
      <Frame>
        <Notice
          testId={`status-error-${kind}`}
          tone={kind === "expired" ? "warn" : "error"}
          title={
            kind === "invalid"
              ? "We can't find this quote"
              : kind === "expired"
                ? "This offer has expired"
                : kind === "conflict"
                  ? "This quote has been updated"
                  : "Couldn't load your quote"
          }
          body={
            kind === "network" || kind === "other"
              ? message
              : `${message} Please contact Yellow Rose Swag & Design for a fresh link.`
          }
          action={
            kind === "network" || kind === "other" ? (
              <button
                data-testid="button-retry"
                onClick={load}
                className="inline-flex items-center gap-2 rounded-full bg-[hsl(220_55%_12%)] text-[hsl(48_90%_94%)] px-5 py-2.5 text-sm font-medium hover:bg-[hsl(215_70%_22%)] transition-colors"
              >
                <RotateCw className="h-4 w-4" /> Try again
              </button>
            ) : undefined
          }
        />
      </Frame>
    );
  }

  if (!offer) {
    return (
      <Frame>
        <Skeleton />
      </Frame>
    );
  }

  const discountAmt = offer.subtotal * (offer.discount / 100);
  const acceptErr = accept.isError ? classify(accept.error) : null;

  return (
    <Frame>
      <div className="animate-in fade-in slide-in-from-bottom-2 duration-500">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-[0.2em] text-[hsl(215_80%_35%)] font-semibold">
              Quote <span data-testid="text-quote-number" className="font-mono">{offer.quoteNumber}</span>
            </p>
            <h1 className="mt-2 text-3xl sm:text-4xl font-semibold tracking-tight">
              Prepared for <span data-testid="text-customer-name">{offer.customerName}</span>
            </h1>
          </div>
          <div className="text-right">
            <div className="text-xs uppercase tracking-[0.15em] text-[hsl(220_25%_45%)]">Total</div>
            <div data-testid="text-total-hero" className="text-3xl font-semibold tabular-nums">{money(offer.total)}</div>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-px rounded-xl overflow-hidden bg-[hsl(220_20%_88%)] border border-[hsl(220_20%_88%)]">
          {[
            ["Issued", fmtDate(offer.issueDate), "text-issue-date"],
            ["Due", fmtDate(offer.dueDate), "text-due-date"],
            ["Offer expires", fmtDate(offer.expiresAt, true), "text-expires-at"],
          ].map(([k, v, id]) => (
            <div key={id} className="bg-[hsl(45_60%_99%)] px-4 py-3">
              <div className="text-[11px] uppercase tracking-[0.15em] text-[hsl(220_25%_45%)] flex items-center gap-1.5">
                {id === "text-expires-at" && <CalendarClock className="h-3.5 w-3.5" />}
                {k}
              </div>
              <div data-testid={id} className={`mt-0.5 font-medium ${id === "text-expires-at" && expired ? "text-[hsl(22_85%_42%)]" : ""}`}>{v}</div>
            </div>
          ))}
        </div>

        <section className="mt-8 rounded-2xl border border-[hsl(220_20%_88%)] bg-[hsl(45_60%_99%)] overflow-hidden">
          <h2 className="px-5 sm:px-6 pt-5 pb-3 font-semibold">Items</h2>
          <div className="hidden sm:grid grid-cols-[1fr_70px_110px_110px] gap-3 px-6 py-2 text-[11px] uppercase tracking-[0.15em] text-[hsl(220_25%_45%)] border-y border-[hsl(220_20%_90%)] bg-[hsl(48_40%_95%)]">
            <span>Product</span><span className="text-right">Qty</span><span className="text-right">Unit</span><span className="text-right">Line total</span>
          </div>
          <ul>
            {offer.items.map((it, i) => (
              <li key={i} data-testid={`row-item-${i}`} className="px-5 sm:px-6 py-4 border-b last:border-b-0 border-[hsl(220_20%_92%)] sm:grid sm:grid-cols-[1fr_70px_110px_110px] sm:gap-3 sm:items-start">
                <div>
                  <div className="font-medium">{it.productType}</div>
                  {it.description && <div className="text-sm text-[hsl(220_25%_38%)] mt-0.5 whitespace-pre-wrap">{it.description}</div>}
                  <div className="mt-1.5 flex flex-wrap gap-1.5 text-xs">
                    <span className="rounded-full bg-[hsl(215_80%_35%/0.08)] text-[hsl(215_80%_30%)] px-2 py-0.5">Size: {it.size || "—"}</span>
                    <span className="rounded-full bg-[hsl(48_95%_55%/0.22)] text-[hsl(35_70%_25%)] px-2 py-0.5">Color: {it.color || "—"}</span>
                  </div>
                </div>
                <div className="mt-2 sm:mt-0 flex sm:block justify-between text-sm sm:text-right tabular-nums">
                  <span className="sm:hidden text-[hsl(220_25%_45%)]">Qty</span>{it.quantity}
                </div>
                <div className="flex sm:block justify-between text-sm sm:text-right tabular-nums">
                  <span className="sm:hidden text-[hsl(220_25%_45%)]">Unit price</span>{money(it.unitPrice)}
                </div>
                <div className="flex sm:block justify-between text-sm sm:text-right font-semibold tabular-nums">
                  <span className="sm:hidden text-[hsl(220_25%_45%)] font-normal">Line total</span>{money(it.lineTotal)}
                </div>
              </li>
            ))}
          </ul>
          <dl className="border-t border-[hsl(220_20%_88%)] bg-[hsl(48_40%_95%)] px-5 sm:px-6 py-4 space-y-1.5 text-sm tabular-nums sm:ml-auto">
            <div className="flex justify-between"><dt>Subtotal</dt><dd data-testid="text-subtotal">{money(offer.subtotal)}</dd></div>
            <div className="flex justify-between"><dt>Discount ({pct(offer.discount)})</dt><dd data-testid="text-discount">{offer.discount ? `−${money(discountAmt)}` : money(0)}</dd></div>
            <div className="flex justify-between"><dt>Tax ({pct(offer.taxRate * 100)})</dt><dd data-testid="text-tax">{money(offer.tax)}</dd></div>
            <div className="flex justify-between pt-2 mt-2 border-t border-[hsl(220_20%_85%)] text-base font-semibold"><dt>Total</dt><dd data-testid="text-total">{money(offer.total)}</dd></div>
          </dl>
        </section>

        <section className="mt-6 rounded-2xl border border-[hsl(220_20%_88%)] bg-[hsl(45_60%_99%)] px-5 sm:px-6 py-5">
          <h2 className="font-semibold">Notes &amp; terms</h2>
          <p data-testid="text-notes" className="mt-2 text-sm text-[hsl(220_25%_30%)] whitespace-pre-wrap">
            {offer.notes?.trim() || "No additional notes or terms were included with this quote."}
          </p>
        </section>

        {expired ? (
          <div className="mt-8">
            <Notice
              testId="status-expired"
              tone="warn"
              title="This offer has expired"
              body="It can no longer be accepted online. Contact Yellow Rose Swag & Design to request an updated quote."
            />
          </div>
        ) : (
          <form onSubmit={submit} className="mt-8 rounded-2xl border-2 border-[hsl(220_55%_12%)] bg-[hsl(45_60%_99%)] p-5 sm:p-7 shadow-[0_24px_60px_-36px_hsl(220_55%_12%/0.6)]">
            <div className="flex items-center gap-2 text-[hsl(215_80%_35%)]">
              <FileCheck2 className="h-5 w-5" />
              <h2 className="font-semibold text-[hsl(220_50%_10%)] text-lg">Accept this quote</h2>
            </div>
            <p className="mt-2 text-sm text-[hsl(220_25%_35%)] max-w-prose">
              Accepting creates an <strong>unpaid invoice</strong> for {money(offer.total)}. No payment is collected on this page — Yellow Rose Swag &amp; Design will send payment details separately.
            </p>

            <label className="mt-5 flex gap-3 items-start cursor-pointer rounded-xl p-3 -mx-1 hover:bg-[hsl(48_95%_55%/0.1)] transition-colors">
              <input
                data-testid="checkbox-agree"
                type="checkbox"
                checked={agreed}
                onChange={(e) => setAgreed(e.target.checked)}
                className="mt-1 h-5 w-5 accent-[hsl(215_80%_35%)] shrink-0"
              />
              <span className="text-sm">
                I have reviewed and accept this exact quote, including its items, prices, total and terms. I understand acceptance creates an unpaid invoice and does not make a payment.
              </span>
            </label>
            {touched && !agreed && <p className="text-xs text-[hsl(22_85%_42%)] ml-9">Please confirm you agree to the quote as shown.</p>}

            <div className="mt-4">
              <label htmlFor="signer" className="text-sm font-medium">Your full name (typed signature)</label>
              <input
                id="signer"
                data-testid="input-signer-name"
                value={signer}
                maxLength={200}
                autoComplete="name"
                onChange={(e) => setSigner(e.target.value)}
                placeholder="e.g. Marisol Treviño"
                className="mt-1.5 w-full rounded-xl border border-[hsl(220_20%_85%)] bg-[hsl(45_45%_97%)] px-4 py-3 text-lg font-serif italic outline-none focus:border-[hsl(215_80%_35%)] focus:ring-4 focus:ring-[hsl(48_95%_55%/0.35)] transition"
              />
              {touched && !trimmed && <p className="mt-1 text-xs text-[hsl(22_85%_42%)]">Please type your name to sign.</p>}
            </div>

            {acceptErr && (
              <div data-testid="status-accept-error" role="alert" className="mt-4 rounded-xl border border-[hsl(22_85%_52%/0.4)] bg-[hsl(22_85%_52%/0.07)] px-4 py-3 text-sm text-[hsl(22_70%_30%)] flex gap-2">
                <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0" />
                <span>
                  {acceptErr.message}
                  {(acceptErr.kind === "conflict" || acceptErr.kind === "expired") && (
                    <> <button type="button" onClick={() => { accept.reset(); setOffer(null); load(); }} className="underline font-medium">Reload quote</button></>
                  )}
                </span>
              </div>
            )}

            <button
              data-testid="button-accept"
              type="submit"
              disabled={accept.isPending || (touched && !canSubmit)}
              className="mt-6 w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-full bg-[hsl(48_95%_55%)] text-[hsl(220_60%_12%)] px-7 py-3.5 font-semibold hover:bg-[hsl(48_95%_50%)] active:translate-y-px transition disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {accept.isPending ? <><Loader2 className="h-4 w-4 animate-spin" /> Accepting…</> : <><ShieldCheck className="h-4 w-4" /> Accept quote &amp; create invoice</>}
            </button>
          </form>
        )}
      </div>
    </Frame>
  );
}
