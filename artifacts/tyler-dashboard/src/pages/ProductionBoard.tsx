import { useMemo } from "react";
import { Link } from "wouter";
import {
  useListInvoices,
  useUpdateInvoiceStatus,
  getListInvoicesQueryKey,
  type Invoice,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { Factory, ChevronLeft, ChevronRight, ExternalLink } from "lucide-react";

const STAGES = [
  { id: "Pending", label: "Pending", accent: "border-slate-500/40 bg-slate-500/5" },
  { id: "Designing", label: "Designing", accent: "border-violet-500/40 bg-violet-500/5" },
  { id: "Printing", label: "Printing", accent: "border-amber-500/40 bg-amber-500/5" },
  { id: "Pressing", label: "Pressing", accent: "border-orange-500/40 bg-orange-500/5" },
  { id: "Ready", label: "Ready", accent: "border-emerald-500/40 bg-emerald-500/5" },
  { id: "Delivered", label: "Delivered", accent: "border-sky-500/40 bg-sky-500/5" },
] as const;

type InvoiceDocument = Invoice & { documentType: "invoice" | "quote"; invoiceNumber: string | null };

function fmtMoney(n: number): string {
  return n.toLocaleString(undefined, { style: "currency", currency: "USD" });
}

function fmtDate(iso: string | null | undefined): string {
  if (!iso) return "";
  return new Date(iso).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
}

export default function ProductionBoard() {
  const { data: invoices = [], isLoading } = useListInvoices();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const updateStatus = useUpdateInvoiceStatus({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListInvoicesQueryKey() });
      },
      onError: (e) =>
        toast({ title: "Update failed", description: e.message, variant: "destructive" }),
    },
  });

  const grouped = useMemo(() => {
    const map = new Map<string, Invoice[]>();
    for (const s of STAGES) map.set(s.id, []);
    for (const inv of (invoices as InvoiceDocument[]).filter((item) => item.documentType === "invoice")) {
      const arr = map.get(inv.productionStatus) ?? map.get("Pending")!;
      arr.push(inv);
    }
    return map;
  }, [invoices]);

  const move = (inv: Invoice, dir: 1 | -1) => {
    const idx = STAGES.findIndex((s) => s.id === inv.productionStatus);
    const next = STAGES[idx + dir];
    if (!next) return;
    updateStatus.mutate({ id: inv.id, data: { productionStatus: next.id } });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
            <Factory className="w-7 h-7 text-amber-500" />
            Production Board
          </h1>
          <p className="text-muted-foreground mt-1">
            Drag every job through the shop floor — Pending all the way to Delivered.
          </p>
        </div>
        <Link href="/invoices">
          <Button variant="outline">
            <ChevronLeft className="w-4 h-4 mr-1" />
            Back to invoices
          </Button>
        </Link>
      </div>

      {isLoading && (
        <Card>
          <CardContent className="py-10 text-center text-muted-foreground">
            Loading production board…
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3">
        {STAGES.map((stage) => {
          const cards = grouped.get(stage.id) ?? [];
          return (
            <div key={stage.id} className={`rounded-lg border ${stage.accent} flex flex-col min-h-[320px]`}>
              <div className="px-3 py-2 border-b border-white/5 flex items-center justify-between">
                <span className="text-sm font-semibold tracking-wide">{stage.label}</span>
                <Badge variant="secondary">{cards.length}</Badge>
              </div>
              <div className="p-2 space-y-2 flex-1">
                {cards.length === 0 && (
                  <p className="text-xs text-muted-foreground text-center py-6">
                    No jobs
                  </p>
                )}
                {cards.map((inv) => (
                  <Card key={inv.id} className="bg-card/80 hover:bg-card transition-colors">
                    <CardContent className="p-3 space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-xs font-mono text-amber-400 truncate">
                            {inv.invoiceNumber ?? "—"}
                          </p>
                          <p className="font-semibold text-sm truncate">
                            {inv.customerName}
                          </p>
                        </div>
                        <Link href={`/invoices/${inv.id}`}>
                          <Button size="icon" variant="ghost" className="h-7 w-7">
                            <ExternalLink className="w-3.5 h-3.5" />
                          </Button>
                        </Link>
                      </div>
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-muted-foreground">
                          Due {fmtDate(inv.dueDate) || "—"}
                        </span>
                        <span className="font-semibold tabular-nums">
                          {fmtMoney(inv.total)}
                        </span>
                      </div>
                      {inv.balanceDue > 0 && (
                        <p className="text-[11px] text-amber-400">
                          Balance {fmtMoney(inv.balanceDue)}
                        </p>
                      )}
                      <div className="flex items-center justify-between pt-1 border-t border-white/5">
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-7 px-2"
                          onClick={() => move(inv, -1)}
                          disabled={
                            STAGES.findIndex((s) => s.id === inv.productionStatus) === 0 ||
                            updateStatus.isPending
                          }
                        >
                          <ChevronLeft className="w-4 h-4" />
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-7 px-2"
                          onClick={() => move(inv, 1)}
                          disabled={
                            STAGES.findIndex((s) => s.id === inv.productionStatus) ===
                              STAGES.length - 1 || updateStatus.isPending
                          }
                        >
                          <ChevronRight className="w-4 h-4" />
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
