import { useMemo, useState } from "react";
import {
  useListInventory,
  useCreateInventoryItem,
  useUpdateInventoryItem,
  useDeleteInventoryItem,
  getListInventoryQueryKey,
  getListLowStockInventoryQueryKey,
  type InventoryItem,
  type InventoryItemInput,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useToast } from "@/hooks/use-toast";
import { Boxes, Plus, Pencil, Trash2, Search, AlertTriangle, X } from "lucide-react";

const PRODUCT_OPTIONS = [
  "T-Shirt (Short Sleeve)",
  "T-Shirt (Long Sleeve)",
  "T-Shirt",
  "Hoodie",
  "Polo",
  "Tote Bag",
  "Hat",
  "Sweatshirt",
  "Tank Top",
  "Custom",
];

const ADULT_SIZES = ["XS", "S", "M", "L", "XL", "2XL", "3XL", "4XL", "5XL"];
const CHILD_SIZES = ["YXS", "YS", "YM", "YL", "YXL"];
const STYLE_OPTIONS = ["Crew Neck", "V-Neck", "Women", "Child"];

interface CustomFieldRow {
  key: string;
  value: string;
}

interface FormState {
  productType: string;
  size: string;
  style: string;
  color: string;
  quantity: number;
  reorderThreshold: number;
  unitCost: string;
  supplier: string;
  sku: string;
  notes: string;
  customFields: CustomFieldRow[];
}

function emptyForm(): FormState {
  return {
    productType: "T-Shirt (Short Sleeve)",
    size: "",
    style: "",
    color: "",
    quantity: 0,
    reorderThreshold: 1,
    unitCost: "",
    supplier: "",
    sku: "",
    notes: "",
    customFields: [],
  };
}

function fromItem(it: InventoryItem): FormState {
  // Style is stored inside customFields under the "Style" key so it survives
  // without a DB migration. Pull it out so the form's dedicated dropdown can
  // edit it, and keep the rest as free-form custom rows.
  const cfEntries = Object.entries(it.customFields ?? {});
  const styleEntry = cfEntries.find(([k]) => k.toLowerCase() === "style");
  const cfRows: CustomFieldRow[] = cfEntries
    .filter(([k]) => k.toLowerCase() !== "style")
    .map(([k, v]) => ({ key: k, value: v == null ? "" : String(v) }));
  return {
    productType: it.productType,
    size: it.size ?? "",
    style: styleEntry ? String(styleEntry[1] ?? "") : "",
    color: it.color ?? "",
    quantity: it.quantity,
    reorderThreshold: it.reorderThreshold,
    unitCost: it.unitCost == null ? "" : String(it.unitCost),
    supplier: it.supplier ?? "",
    sku: it.sku ?? "",
    notes: it.notes ?? "",
    customFields: cfRows,
  };
}

export default function Inventory() {
  const { data: items, isLoading } = useListInventory();
  const createMutation = useCreateInventoryItem();
  const updateMutation = useUpdateInventoryItem();
  const deleteMutation = useDeleteInventoryItem();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [search, setSearch] = useState("");
  const [showLowOnly, setShowLowOnly] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<InventoryItem | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [pendingDelete, setPendingDelete] = useState<InventoryItem | null>(null);

  const filtered = useMemo(() => {
    if (!items) return [];
    let rows = items;
    if (showLowOnly) rows = rows.filter((r) => r.quantity <= r.reorderThreshold);
    const q = search.trim().toLowerCase();
    if (q) {
      rows = rows.filter(
        (r) =>
          r.productType.toLowerCase().includes(q) ||
          (r.size ?? "").toLowerCase().includes(q) ||
          (r.color ?? "").toLowerCase().includes(q) ||
          (r.sku ?? "").toLowerCase().includes(q) ||
          (r.supplier ?? "").toLowerCase().includes(q),
      );
    }
    return rows;
  }, [items, search, showLowOnly]);

  const totals = useMemo(() => {
    const list = items ?? [];
    const totalUnits = list.reduce((s, r) => s + r.quantity, 0);
    const lowCount = list.filter((r) => r.quantity <= r.reorderThreshold).length;
    const value = list.reduce((s, r) => s + r.quantity * (r.unitCost ?? 0), 0);
    return { skus: list.length, totalUnits, lowCount, value };
  }, [items]);

  const openNew = () => {
    setEditing(null);
    setForm(emptyForm());
    setDialogOpen(true);
  };

  const openEdit = (it: InventoryItem) => {
    setEditing(it);
    setForm(fromItem(it));
    setDialogOpen(true);
  };

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: getListInventoryQueryKey() });
    queryClient.invalidateQueries({ queryKey: getListLowStockInventoryQueryKey() });
  };

  const buildPayload = (): InventoryItemInput => {
    const cf: Record<string, string | number | null> = {};
    for (const row of form.customFields) {
      const k = row.key.trim();
      if (!k) continue;
      if (k.toLowerCase() === "style") continue; // reserved — handled below
      const num = Number(row.value);
      cf[k] = row.value.trim() === "" ? null : Number.isFinite(num) && row.value.trim() !== "" && /^-?\d+(\.\d+)?$/.test(row.value.trim()) ? num : row.value;
    }
    if (form.style.trim()) cf["Style"] = form.style.trim();
    return {
      productType: form.productType.trim(),
      size: form.size.trim() || null,
      color: form.color.trim() || null,
      quantity: Math.max(0, Math.round(form.quantity)),
      reorderThreshold: Math.max(0, Math.round(form.reorderThreshold)),
      unitCost: form.unitCost.trim() === "" ? null : Number(form.unitCost),
      supplier: form.supplier.trim() || null,
      sku: form.sku.trim() || null,
      notes: form.notes.trim() || null,
      customFields: cf,
    };
  };

  const handleSave = () => {
    if (!form.productType.trim()) {
      toast({ title: "Product is required", variant: "destructive" });
      return;
    }
    const payload = buildPayload();
    if (editing) {
      updateMutation.mutate(
        { id: editing.id, data: payload },
        {
          onSuccess: () => {
            toast({ title: "Inventory updated" });
            invalidate();
            setDialogOpen(false);
          },
          onError: (e) => toast({ title: "Couldn't save", description: e.message, variant: "destructive" }),
        },
      );
    } else {
      createMutation.mutate(
        { data: payload },
        {
          onSuccess: () => {
            toast({ title: "Inventory item added" });
            invalidate();
            setDialogOpen(false);
          },
          onError: (e) => toast({ title: "Couldn't save", description: e.message, variant: "destructive" }),
        },
      );
    }
  };

  const handleDelete = () => {
    if (!pendingDelete) return;
    const { id } = pendingDelete;
    deleteMutation.mutate(
      { id },
      {
        onSuccess: () => {
          toast({ title: "Moved to Recycle Bin" });
          invalidate();
          setPendingDelete(null);
        },
        onError: (e) => toast({ title: "Couldn't delete", description: e.message, variant: "destructive" }),
      },
    );
  };

  const updateCustomField = (idx: number, patch: Partial<CustomFieldRow>) => {
    setForm((f) => ({
      ...f,
      customFields: f.customFields.map((row, i) => (i === idx ? { ...row, ...patch } : row)),
    }));
  };

  const addCustomField = () =>
    setForm((f) => ({ ...f, customFields: [...f.customFields, { key: "", value: "" }] }));

  const removeCustomField = (idx: number) =>
    setForm((f) => ({ ...f, customFields: f.customFields.filter((_, i) => i !== idx) }));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
            <Boxes className="w-7 h-7 text-primary" /> Inventory
          </h1>
          <p className="text-muted-foreground mt-1">
            Stock levels per product, size, and color. Auto-deducted when invoices are saved.
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            onClick={async () => {
              if (!confirm("Set the reorder threshold to 1 for every item in inventory?")) return;
              try {
                const res = await fetch("/api/inventory/reset-thresholds", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ threshold: 1 }),
                });
                if (!res.ok) throw new Error(`HTTP ${res.status}`);
                const data = (await res.json()) as { updated: number; threshold: number };
                toast({ title: `Reset ${data.updated} item${data.updated === 1 ? "" : "s"} to threshold ${data.threshold}` });
                invalidate();
              } catch (e) {
                toast({ title: "Couldn't reset thresholds", description: (e as Error).message, variant: "destructive" });
              }
            }}
          >
            Reset all thresholds to 1
          </Button>
          <Button onClick={openNew}>
            <Plus className="w-4 h-4 mr-2" /> Add stock
          </Button>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card><CardContent className="p-5">
          <p className="text-sm text-muted-foreground">Distinct SKUs</p>
          <p className="text-3xl font-semibold mt-1">{totals.skus}</p>
        </CardContent></Card>
        <Card><CardContent className="p-5">
          <p className="text-sm text-muted-foreground">Total units on hand</p>
          <p className="text-3xl font-semibold mt-1">{totals.totalUnits}</p>
        </CardContent></Card>
        <Card className={totals.lowCount > 0 ? "border-amber-500/40 bg-amber-500/5" : ""}>
          <CardContent className="p-5">
            <p className="text-sm text-muted-foreground flex items-center gap-1">
              {totals.lowCount > 0 && <AlertTriangle className="w-4 h-4 text-amber-500" />} Low-stock SKUs
            </p>
            <p className={`text-3xl font-semibold mt-1 ${totals.lowCount > 0 ? "text-amber-600" : ""}`}>
              {totals.lowCount}
            </p>
          </CardContent>
        </Card>
        <Card><CardContent className="p-5">
          <p className="text-sm text-muted-foreground">Estimated stock value</p>
          <p className="text-3xl font-semibold mt-1">
            {totals.value.toLocaleString(undefined, { style: "currency", currency: "USD" })}
          </p>
        </CardContent></Card>
      </div>

      {/* Search / filter */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by product, size, color, SKU…"
            className="pl-9"
          />
        </div>
        <Button
          variant={showLowOnly ? "default" : "outline"}
          size="sm"
          onClick={() => setShowLowOnly((v) => !v)}
        >
          <AlertTriangle className="w-4 h-4 mr-2" />
          {showLowOnly ? "Showing low-stock" : "Show low-stock only"}
        </Button>
      </div>

      {/* Table */}
      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-8 text-center text-muted-foreground">Loading…</div>
          ) : filtered.length === 0 ? (
            <div className="p-12 text-center">
              <Boxes className="w-10 h-10 text-muted-foreground/40 mx-auto mb-3" />
              <p className="font-medium">No inventory yet</p>
              <p className="text-sm text-muted-foreground mt-1">
                Add your first stock item to start auto-deducting from invoices.
              </p>
              <Button className="mt-4" onClick={openNew}>
                <Plus className="w-4 h-4 mr-2" /> Add stock
              </Button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-muted/50 text-xs uppercase tracking-wide text-muted-foreground">
                  <tr>
                    <th className="text-left p-3">Product</th>
                    <th className="text-left p-3">Size</th>
                    <th className="text-left p-3">Style</th>
                    <th className="text-left p-3">Color</th>
                    <th className="text-right p-3">On hand</th>
                    <th className="text-right p-3">Reorder ≤</th>
                    <th className="text-right p-3">Unit cost</th>
                    <th className="text-left p-3">Supplier</th>
                    <th className="text-left p-3">SKU</th>
                    <th className="text-right p-3">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {filtered.map((it) => {
                    const low = it.quantity <= it.reorderThreshold;
                    return (
                      <tr key={it.id} className={low ? "bg-amber-500/5" : ""}>
                        <td className="p-3 font-medium">{it.productType}</td>
                        <td className="p-3">{it.size ?? "—"}</td>
                        <td className="p-3 text-muted-foreground">
                          {(() => {
                            const s = (it.customFields ?? {}) as Record<string, string | number | null>;
                            const styleKey = Object.keys(s).find((k) => k.toLowerCase() === "style");
                            return styleKey && s[styleKey] != null && String(s[styleKey]).trim() !== ""
                              ? String(s[styleKey])
                              : "—";
                          })()}
                        </td>
                        <td className="p-3">
                          {it.color ? (
                            <span className="inline-flex items-center gap-1.5">
                              <span
                                className="w-3 h-3 rounded-full border"
                                style={{ backgroundColor: it.color.toLowerCase() }}
                              />
                              {it.color}
                            </span>
                          ) : "—"}
                        </td>
                        <td className="p-3 text-right">
                          <span className={`font-semibold ${low ? "text-amber-600" : ""}`}>{it.quantity}</span>
                          {low && (
                            <Badge variant="outline" className="ml-2 border-amber-500/50 text-amber-600 text-[10px]">
                              LOW
                            </Badge>
                          )}
                        </td>
                        <td className="p-3 text-right text-muted-foreground">{it.reorderThreshold}</td>
                        <td className="p-3 text-right">{it.unitCost == null ? "—" : `$${it.unitCost.toFixed(2)}`}</td>
                        <td className="p-3 text-muted-foreground">{it.supplier ?? "—"}</td>
                        <td className="p-3 text-muted-foreground font-mono text-xs">{it.sku ?? "—"}</td>
                        <td className="p-3 text-right">
                          <Button variant="ghost" size="icon" onClick={() => openEdit(it)}>
                            <Pencil className="w-4 h-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => setPendingDelete(it)}
                            className="text-destructive hover:text-destructive"
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Add / edit dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editing ? "Edit inventory item" : "Add inventory item"}</DialogTitle>
            <DialogDescription>
              Product and size match the invoice catalog. Color is free-text so you can add anything you carry.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-2">
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-1.5">
                <Label htmlFor="i-product">Product *</Label>
                <Select value={form.productType} onValueChange={(v) => setForm({ ...form, productType: v })}>
                  <SelectTrigger id="i-product"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {PRODUCT_OPTIONS.map((p) => (
                      <SelectItem key={p} value={p}>{p}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="i-size">Size</Label>
                <Select value={form.size || "__none"} onValueChange={(v) => setForm({ ...form, size: v === "__none" ? "" : v })}>
                  <SelectTrigger id="i-size"><SelectValue placeholder="Any / one-size" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none">Any / one-size</SelectItem>
                    <SelectGroup>
                      <SelectLabel>Adult</SelectLabel>
                      {ADULT_SIZES.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                    </SelectGroup>
                    <SelectGroup>
                      <SelectLabel>Child / Youth</SelectLabel>
                      {CHILD_SIZES.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-1.5">
                <Label htmlFor="i-style">Style</Label>
                <Select
                  value={form.style || "__none"}
                  onValueChange={(v) => setForm({ ...form, style: v === "__none" ? "" : v })}
                >
                  <SelectTrigger id="i-style"><SelectValue placeholder="Any / unspecified" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none">Any / unspecified</SelectItem>
                    {STYLE_OPTIONS.map((s) => (
                      <SelectItem key={s} value={s}>{s}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="i-color">Color</Label>
                <Input
                  id="i-color"
                  value={form.color}
                  onChange={(e) => setForm({ ...form, color: e.target.value })}
                  placeholder="e.g. Royal Blue, Heather Grey…"
                />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="i-sku">SKU (optional)</Label>
                <Input
                  id="i-sku"
                  value={form.sku}
                  onChange={(e) => setForm({ ...form, sku: e.target.value })}
                  placeholder="TS-RYL-L-001"
                />
              </div>
            </div>
            <div className="grid grid-cols-3 gap-4">
              <div className="grid gap-1.5">
                <Label htmlFor="i-qty">Quantity on hand</Label>
                <Input
                  id="i-qty"
                  type="number"
                  min={0}
                  value={form.quantity}
                  onChange={(e) => setForm({ ...form, quantity: Number(e.target.value) || 0 })}
                />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="i-reorder">Reorder at</Label>
                <Input
                  id="i-reorder"
                  type="number"
                  min={0}
                  value={form.reorderThreshold}
                  onChange={(e) => setForm({ ...form, reorderThreshold: Number(e.target.value) || 0 })}
                />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="i-cost">Unit cost</Label>
                <Input
                  id="i-cost"
                  type="number"
                  step="0.01"
                  min={0}
                  value={form.unitCost}
                  onChange={(e) => setForm({ ...form, unitCost: e.target.value })}
                  placeholder="6.50"
                />
              </div>
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="i-supplier">Supplier</Label>
              <Input
                id="i-supplier"
                value={form.supplier}
                onChange={(e) => setForm({ ...form, supplier: e.target.value })}
                placeholder="S&S Activewear, Sanmar, etc."
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="i-notes">Notes</Label>
              <Textarea
                id="i-notes"
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                rows={2}
              />
            </div>

            {/* Custom fields */}
            <div className="border-t pt-4">
              <div className="flex items-center justify-between mb-2">
                <Label className="text-sm font-medium">Custom fields</Label>
                <Button type="button" size="sm" variant="outline" onClick={addCustomField}>
                  <Plus className="w-3.5 h-3.5 mr-1" /> Add field
                </Button>
              </div>
              {form.customFields.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  Add anything else you want to track — fabric weight, brand, vendor SKU, lot number…
                </p>
              ) : (
                <div className="space-y-2">
                  {form.customFields.map((row, i) => (
                    <div key={i} className="flex items-center gap-2">
                      <Input
                        placeholder="Field name"
                        value={row.key}
                        onChange={(e) => updateCustomField(i, { key: e.target.value })}
                        className="flex-1"
                      />
                      <Input
                        placeholder="Value"
                        value={row.value}
                        onChange={(e) => updateCustomField(i, { value: e.target.value })}
                        className="flex-1"
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => removeCustomField(i)}
                      >
                        <X className="w-4 h-4" />
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
            <Button onClick={handleSave} disabled={createMutation.isPending || updateMutation.isPending}>
              <Save className="w-4 h-4 mr-2" />
              {editing ? "Save changes" : "Add to inventory"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={pendingDelete != null} onOpenChange={(open) => !open && setPendingDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Move to Recycle Bin?</AlertDialogTitle>
            <AlertDialogDescription>
              {pendingDelete?.productType}{pendingDelete?.size ? ` · ${pendingDelete.size}` : ""}
              {pendingDelete?.color ? ` · ${pendingDelete.color}` : ""} will be soft-deleted and can be restored.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete}>Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function Save(props: { className?: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={props.className}>
      <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/>
      <polyline points="17 21 17 13 7 13 7 21"/>
      <polyline points="7 3 7 8 15 8"/>
    </svg>
  );
}
