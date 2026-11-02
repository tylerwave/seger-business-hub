import { useMemo, useState } from "react";
import { Link } from "wouter";
import {
  useListInvoices,
  useDeleteInvoice,
  useDuplicateInvoice,
  getListInvoicesQueryKey,
  type Invoice,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { useToast } from "@/hooks/use-toast";
import {
  Plus,
  Search,
  Receipt,
  Copy,
  Trash2,
  Pencil,
  ChevronRight,
  ChevronDown,
  FileText,
} from "lucide-react";

const PRODUCTION_STATUSES = [
  "Pending",
  "Designing",
  "Printing",
  "Pressing",
  "Ready",
  "Delivered",
];

const PRODUCTION_COLORS: Record<string, string> = {
  Pending: "bg-slate-500/15 text-slate-300 border-slate-500/30",
  Designing: "bg-violet-500/15 text-violet-300 border-violet-500/30",
  Printing: "bg-amber-500/15 text-amber-300 border-amber-500/30",
  Pressing: "bg-orange-500/15 text-orange-300 border-orange-500/30",
  Ready: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  Delivered: "bg-sky-500/15 text-sky-300 border-sky-500/30",
};

const PAYMENT_COLORS: Record<string, string> = {
  Unpaid: "bg-rose-500/15 text-rose-300 border-rose-500/30",
  Deposit: "bg-amber-500/15 text-amber-300 border-amber-500/30",
  Paid: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  Refunded: "bg-slate-500/15 text-slate-300 border-slate-500/30",
};

type InvoiceDocument = Invoice & {
  documentType: "invoice" | "quote";
  invoiceNumber: string | null;
  quoteNumber: string | null;
};

function fmtMoney(n: number): string {
  return n.toLocaleString(undefined, { style: "currency", currency: "USD" });
}

function fmtDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export default function Invoices() {
  const { data: invoices = [], isLoading } = useListInvoices({
    query: { refetchInterval: 30000, refetchOnWindowFocus: true },
  });
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [quotesOpen, setQuotesOpen] = useState(false);

  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: getListInvoicesQueryKey() });

  const deleteInv = useDeleteInvoice({
    mutation: {
      onSuccess: () => {
        invalidate();
        toast({ title: "Invoice moved to Recycle Bin" });
      },
      onError: (e) =>
        toast({ title: "Delete failed", description: e.message, variant: "destructive" }),
    },
  });

  const duplicate = useDuplicateInvoice({
    mutation: {
      onSuccess: () => {
        invalidate();
        toast({ title: "Invoice duplicated" });
      },
      onError: (e) =>
        toast({ title: "Duplicate failed", description: e.message, variant: "destructive" }),
    },
  });

  const filtered = useMemo(() => {
    const s = search.trim().toLowerCase();
    return (invoices as InvoiceDocument[]).filter((inv) => {
      if (statusFilter !== "all" && inv.productionStatus !== statusFilter) return false;
      if (!s) return true;
      return (
        (inv.invoiceNumber ?? "").toLowerCase().includes(s) ||
        (inv.quoteNumber ?? "").toLowerCase().includes(s) ||
        inv.customerName.toLowerCase().includes(s) ||
        (inv.customerEmail ?? "").toLowerCase().includes(s)
      );
    });
  }, [invoices, search, statusFilter]);

  const summary = useMemo(() => {
    const list = (invoices as InvoiceDocument[]).filter((i) => i.documentType === "invoice");
    const open = list.filter((i) => i.productionStatus !== "Delivered");
    const outstanding = list.reduce((sum, i) => sum + i.balanceDue, 0);
    const monthRevenue = list
      .filter((i) => {
        const d = new Date(i.issueDate);
        const now = new Date();
        return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
      })
      .reduce((sum, i) => sum + i.total, 0);
    return { total: list.length, open: open.length, outstanding, monthRevenue };
  }, [invoices]);
  const invoiceRows = filtered.filter((inv) => (inv as InvoiceDocument).documentType === "invoice");
  const quoteRows = filtered.filter((inv) => (inv as InvoiceDocument).documentType === "quote") as InvoiceDocument[];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
            <Receipt className="w-7 h-7 text-amber-500" />
            Invoices & Quotes
          </h1>
          <p className="text-muted-foreground mt-1">
            Prepare customer offers, then carry approved orders into production.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/production">
            <Button variant="outline">
              Production Board
              <ChevronRight className="w-4 h-4 ml-1" />
            </Button>
          </Link>
          <Link href="/invoices/new?type=quote">
            <Button variant="outline">
              <FileText className="w-4 h-4 mr-2" />
              New Quote
            </Button>
          </Link>
          <Link href="/invoices/new">
            <Button>
              <Plus className="w-4 h-4 mr-2" />
              New Invoice
            </Button>
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <KpiCard label="Total invoices" value={String(summary.total)} />
        <KpiCard label="Open jobs" value={String(summary.open)} />
        <KpiCard label="Outstanding balance" value={fmtMoney(summary.outstanding)} accent />
        <KpiCard label="This month revenue" value={fmtMoney(summary.monthRevenue)} />
      </div>

      <Card>
        <CardContent className="p-4 flex flex-wrap gap-3 items-center">
          <div className="relative flex-1 min-w-[240px]">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search by document number, customer, or email…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-[180px]">
              <SelectValue placeholder="All statuses" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All statuses</SelectItem>
              {PRODUCTION_STATUSES.map((s) => (
                <SelectItem key={s} value={s}>
                  {s}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </CardContent>
      </Card>

      {isLoading && (
        <Card>
          <CardContent className="py-10 text-center text-muted-foreground">
            Loading invoices…
          </CardContent>
        </Card>
      )}

      {!isLoading && filtered.length === 0 && (
        <Card>
          <CardContent className="py-12 text-center">
            <Receipt className="w-10 h-10 mx-auto text-muted-foreground/60" />
            <p className="mt-3 font-medium">No documents match your filters</p>
            <p className="text-sm text-muted-foreground">
            Start with a quote for an offer or create an invoice for a confirmed order.
            </p>
            <Link href="/invoices/new?type=quote">
              <Button className="mt-4">
                <FileText className="w-4 h-4 mr-2" />
                Create a quote
              </Button>
            </Link>
          </CardContent>
        </Card>
      )}

      <div className="space-y-2">
        {invoiceRows.map((inv) => (
          <Card key={inv.id} className="hover:bg-accent/30 transition-colors">
            <CardContent className="p-4 flex items-center gap-4">
              <Link href={`/invoices/${inv.id}`} className="flex-1 min-w-0 flex items-center gap-4">
                <div className="hidden sm:flex flex-col items-center justify-center w-20 shrink-0 rounded-md bg-amber-500/10 border border-amber-500/30 px-3 py-2">
                  <span className="text-[10px] uppercase tracking-wider text-amber-300/80">
                    Invoice
                  </span>
                  <span className="text-xs font-mono font-bold text-amber-300 truncate w-full text-center">
                    {inv.invoiceNumber ?? "—"}
                  </span>
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold truncate">{inv.customerName}</span>
                    <Badge
                      variant="outline"
                      className={PRODUCTION_COLORS[inv.productionStatus] ?? ""}
                    >
                      {inv.productionStatus}
                    </Badge>
                    <Badge
                      variant="outline"
                      className={PAYMENT_COLORS[inv.paymentStatus] ?? ""}
                    >
                      {inv.paymentStatus}
                    </Badge>
                  </div>
                  <p className="text-xs text-muted-foreground mt-0.5 truncate">
                    Issued {fmtDate(inv.issueDate)} · Due {fmtDate(inv.dueDate)}
                    {inv.customerEmail ? ` · ${inv.customerEmail}` : ""}
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-sm font-semibold tabular-nums">
                    {fmtMoney(inv.total)}
                  </div>
                  <div className="text-xs text-muted-foreground tabular-nums">
                    Bal {fmtMoney(inv.balanceDue)}
                  </div>
                </div>
              </Link>
              <div className="flex items-center gap-1 shrink-0">
                <Link href={`/invoices/${inv.id}`}>
                  <Button size="icon" variant="ghost" title="Edit">
                    <Pencil className="w-4 h-4" />
                  </Button>
                </Link>
                <Button
                  size="icon"
                  variant="ghost"
                  title="Duplicate"
                  onClick={() => duplicate.mutate({ id: inv.id })}
                  disabled={duplicate.isPending}
                >
                  <Copy className="w-4 h-4" />
                </Button>
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button size="icon" variant="ghost" title="Delete">
                      <Trash2 className="w-4 h-4 text-destructive" />
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Move to Recycle Bin?</AlertDialogTitle>
                      <AlertDialogDescription>
                         Invoice {inv.invoiceNumber ?? "—"} for {inv.customerName} will be moved to
                        the Recycle Bin. You can restore it from there.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Cancel</AlertDialogCancel>
                      <AlertDialogAction
                        onClick={() => deleteInv.mutate({ id: inv.id })}
                        className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                      >
                        Delete
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
      {quoteRows.length > 0 && (
        <section className="space-y-3">
          <button
            type="button"
            data-testid="button-toggle-quotes"
            onClick={() => setQuotesOpen((open) => !open)}
            className="flex w-full items-center justify-between rounded-xl border bg-card px-4 py-3 text-left hover:bg-accent/30"
          >
            <span className="flex items-center gap-2 font-semibold">
              <FileText className="h-4 w-4 text-amber-600" />
              Quotes <span className="rounded-full bg-muted px-2 py-0.5 text-xs tabular-nums">{quoteRows.length}</span>
            </span>
            <ChevronDown className={`h-4 w-4 transition-transform ${quotesOpen ? "rotate-180" : ""}`} />
          </button>
          {quotesOpen && quoteRows.map((quote) => (
            <Card key={quote.id} className="border-amber-500/20 hover:bg-accent/30 transition-colors" data-testid={`row-quote-${quote.id}`}>
              <CardContent className="flex items-center gap-4 p-4">
                <Link href={`/invoices/${quote.id}`} className="flex min-w-0 flex-1 items-center gap-4">
                  <div className="hidden w-20 shrink-0 flex-col items-center rounded-md border border-amber-500/30 bg-amber-500/10 px-3 py-2 sm:flex">
                    <span className="text-[10px] uppercase tracking-wider text-amber-700">Quote</span>
                    <span className="w-full truncate text-center font-mono text-xs font-bold">{quote.quoteNumber ?? "Pending"}</span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="truncate font-semibold">{quote.customerName}</span>
                      <Badge variant="outline" className="border-amber-500/30 bg-amber-500/10 text-amber-700">Awaiting approval</Badge>
                    </div>
                    <p className="mt-0.5 truncate text-xs text-muted-foreground">
                      Prepared {fmtDate(quote.issueDate)}{quote.customerEmail ? ` · ${quote.customerEmail}` : ""}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <div className="text-sm font-semibold tabular-nums">{fmtMoney(quote.total)}</div>
                    <div className="text-xs text-muted-foreground">Offer total</div>
                  </div>
                </Link>
                <Link href={`/invoices/${quote.id}`}>
                  <Button size="icon" variant="ghost" title="Edit quote" data-testid={`button-edit-quote-${quote.id}`}>
                    <Pencil className="h-4 w-4" />
                  </Button>
                </Link>
              </CardContent>
            </Card>
          ))}
        </section>
      )}
    </div>
  );
}

function KpiCard({
  label,
  value,
  accent,
}: {
  label: string;
  value: string;
  accent?: boolean;
}) {
  return (
    <Card>
      <CardContent className="p-4">
        <p className="text-xs uppercase tracking-wider text-muted-foreground">{label}</p>
        <p
          className={`text-2xl font-bold mt-1 tabular-nums ${
            accent ? "text-amber-500" : ""
          }`}
        >
          {value}
        </p>
      </CardContent>
    </Card>
  );
}
