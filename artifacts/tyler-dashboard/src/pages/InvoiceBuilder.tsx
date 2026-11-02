import { useEffect, useMemo, useState } from "react";
import { Link, useLocation, useRoute } from "wouter";
import {
  useGetInvoice,
  useGetQuoteAcceptance,
  useCreateInvoice,
  useCreateQuote,
  useUpdateInvoice,
  useConvertQuoteToInvoice,
  useEmailInvoice,
  useListContacts,
  useListInvoiceTemplates,
  useCreateInvoiceTemplate,
  useDeleteInvoiceTemplate,
  getListInvoicesQueryKey,
  getGetInvoiceQueryKey,
  getListInvoiceTemplatesQueryKey,
  type Contact,
  type InvoiceItemInput,
  type InvoiceTemplate,
  type InvoiceWithItems,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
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
  DialogTrigger,
} from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import {
  ArrowLeft,
  Save,
  Plus,
  Trash2,
  Download,
  Mail,
  FileText,
  BookmarkPlus,
  Printer,
  PackageCheck,
  PackageX,
  Boxes,
} from "lucide-react";
import jsPDF from "jspdf";

type DocumentInvoice = InvoiceWithItems & {
  documentType: "invoice" | "quote";
  invoiceNumber: string | null;
  quoteNumber: string | null;
};

const PRODUCT_CATALOG = [
  { name: "T-Shirt (Short Sleeve)", price: 18 },
  { name: "T-Shirt (Long Sleeve)", price: 22 },
  { name: "Hoodie", price: 35 },
  { name: "Polo", price: 28 },
  { name: "Tote Bag", price: 15 },
  { name: "Hat", price: 22 },
  { name: "Custom", price: 0 },
];

const PRODUCTION_STATUSES = [
  "Pending",
  "Designing",
  "Printing",
  "Pressing",
  "Ready",
  "Delivered",
];

const PAYMENT_STATUSES = ["Unpaid", "Deposit", "Paid", "Refunded"];

interface DraftItem {
  productType: string;
  description: string;
  size: string;
  color: string;
  quantity: number;
  unitPrice: number;
}

function newDraftItem(productType = "T-Shirt (Short Sleeve)"): DraftItem {
  const cat = PRODUCT_CATALOG.find((p) => p.name === productType);
  return {
    productType,
    description: "",
    size: "",
    color: "",
    quantity: 1,
    unitPrice: cat?.price ?? 0,
  };
}

function fmtMoney(n: number): string {
  return n.toLocaleString(undefined, { style: "currency", currency: "USD" });
}

function todayIso(): string {
  return new Date().toISOString();
}

function buildPdf(args: {
  documentNumber: string;
  documentLabel: "Invoice" | "Quote";
  issueDate: string;
  dueDate: string | null;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  customerAddress: string;
  items: DraftItem[];
  subtotal: number;
  discount: number;
  taxRate: number;
  tax: number;
  total: number;
  depositPaid: number;
  balanceDue: number;
  notes: string;
  logoDataUrl?: string | null;
  mode?: "invoice" | "receipt";
}): jsPDF {
  const doc = new jsPDF({ unit: "pt", format: "letter" });
  const W = 612;
  const H = 792;
  const isReceipt = args.mode === "receipt";
  const isQuote = args.documentLabel === "Quote" && !isReceipt;

  if (args.logoDataUrl) {
    try {
      const anyDoc = doc as any;
      if (typeof anyDoc.GState === "function" && typeof anyDoc.setGState === "function") {
        anyDoc.setGState(new anyDoc.GState({ opacity: 0.07 }));
      }
      doc.addImage(args.logoDataUrl, "PNG", 156, 220, 300, 300, undefined, "FAST");
      if (typeof anyDoc.GState === "function" && typeof anyDoc.setGState === "function") {
        anyDoc.setGState(new anyDoc.GState({ opacity: 1 }));
      }
    } catch {
      /* ignore watermark failure */
    }
  }

  const textStartX = args.logoDataUrl ? 152 : 56;
  if (args.logoDataUrl) {
    try {
      doc.addImage(args.logoDataUrl, "PNG", 40, 28, 84, 84, undefined, "FAST");
    } catch {
      /* ignore */
    }
  }

  let y = 56;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(22);
  doc.setTextColor(35, 35, 60);
  doc.text("Yellow Rose Swag & Design", textStartX, y);
  y += 18;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(90, 90, 110);
  doc.text("Elgin, SC · 318-829-7479 · yellowroseswag@gmail.com", textStartX, y);
  doc.setTextColor(50, 100, 170);
  doc.textWithLink("https://yellowroseswag.com/", textStartX, y + 14, {
    url: "https://yellowroseswag.com/",
  });

  doc.setFont("helvetica", "bold");
  doc.setFontSize(28);
  if (isReceipt) {
    doc.setTextColor(34, 139, 87);
    doc.text("RECEIPT", W - 56, 64, { align: "right" });
  } else {
    doc.setTextColor(180, 130, 30);
    doc.text(args.documentLabel.toUpperCase(), W - 56, 64, { align: "right" });
  }
  doc.setFontSize(11);
  doc.setTextColor(60, 60, 80);
  doc.setFont("helvetica", "normal");
  doc.text(`# ${args.documentNumber}`, W - 56, 84, { align: "right" });
  doc.text(
    `Issued: ${new Date(args.issueDate).toLocaleDateString()}`,
    W - 56,
    100,
    { align: "right" }
  );
  if (args.dueDate)
    doc.text(
      `${isQuote ? "Offer valid until" : "Due"}: ${new Date(args.dueDate).toLocaleDateString()}`,
      W - 56,
      114,
      { align: "right" }
    );

  y = 150;
  doc.setDrawColor(220, 220, 230);
  doc.line(56, y, W - 56, y);
  y += 22;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(40, 40, 60);
  doc.text("BILL TO", 56, y);
  y += 14;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(11);
  doc.text(args.customerName || "—", 56, y);
  if (args.customerEmail) {
    y += 13;
    doc.text(args.customerEmail, 56, y);
  }
  if (args.customerPhone) {
    y += 13;
    doc.text(args.customerPhone, 56, y);
  }
  if (args.customerAddress) {
    const lines = doc.splitTextToSize(args.customerAddress, 260);
    for (const ln of lines) {
      y += 13;
      doc.text(ln, 56, y);
    }
  }

  y += 28;
  doc.setFillColor(35, 35, 60);
  doc.rect(56, y - 14, W - 112, 22, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.text("ITEM", 64, y);
  doc.text("QTY", 360, y, { align: "right" });
  doc.text("PRICE", 440, y, { align: "right" });
  doc.text("TOTAL", W - 64, y, { align: "right" });
  y += 18;

  doc.setTextColor(40, 40, 60);
  doc.setFont("helvetica", "normal");
  for (const item of args.items) {
    if (y > 700) {
      doc.addPage();
      y = 60;
    }
    const desc = [item.productType, item.size, item.color, item.description]
      .filter(Boolean)
      .join(" · ");
    const lineTotal = item.quantity * item.unitPrice;
    doc.text(desc || item.productType, 64, y);
    doc.text(String(item.quantity), 360, y, { align: "right" });
    doc.text(fmtMoney(item.unitPrice), 440, y, { align: "right" });
    doc.text(fmtMoney(lineTotal), W - 64, y, { align: "right" });
    y += 18;
  }

  y += 12;
  doc.setDrawColor(220, 220, 230);
  doc.line(330, y, W - 56, y);
  y += 16;
  const labelX = 380;
  const valueX = W - 64;
  doc.text("Subtotal", labelX, y, { align: "right" });
  doc.text(fmtMoney(args.subtotal), valueX, y, { align: "right" });
  y += 16;
  if (args.discount > 0) {
    const discountAmt = args.subtotal * (args.discount / 100);
    doc.text(`Discount (${args.discount.toFixed(2)}%)`, labelX, y, { align: "right" });
    doc.text(`-${fmtMoney(discountAmt)}`, valueX, y, { align: "right" });
    y += 16;
  }
  doc.text(`Tax (${(args.taxRate * 100).toFixed(2)}%)`, labelX, y, {
    align: "right",
  });
  doc.text(fmtMoney(args.tax), valueX, y, { align: "right" });
  y += 16;
  doc.setFont("helvetica", "bold");
  doc.text("Total", labelX, y, { align: "right" });
  doc.text(fmtMoney(args.total), valueX, y, { align: "right" });
  y += 16;
  if (isQuote) {
    doc.setFont("helvetica", "bold");
    doc.setTextColor(180, 130, 30);
    doc.text("Due upon acceptance", labelX, y, { align: "right" });
    doc.text(fmtMoney(args.total), valueX, y, { align: "right" });
  } else {
    doc.setFont("helvetica", "normal");
    doc.text(isReceipt ? "Amount paid" : "Deposit paid", labelX, y, { align: "right" });
    doc.text(fmtMoney(isReceipt ? args.total : args.depositPaid), valueX, y, {
      align: "right",
    });
    y += 16;
    doc.setFont("helvetica", "bold");
    if (isReceipt) {
      doc.setTextColor(34, 139, 87);
      doc.text("Paid in full", labelX, y, { align: "right" });
      doc.text(fmtMoney(0), valueX, y, { align: "right" });
    } else {
      doc.setTextColor(180, 130, 30);
      doc.text("Balance due", labelX, y, { align: "right" });
      doc.text(fmtMoney(args.balanceDue), valueX, y, { align: "right" });
    }
  }

  if (isReceipt) {
    const anyDoc = doc as any;
    try {
      if (typeof anyDoc.GState === "function" && typeof anyDoc.setGState === "function") {
        anyDoc.setGState(new anyDoc.GState({ opacity: 0.18 }));
      }
      doc.setFont("helvetica", "bold");
      doc.setFontSize(120);
      doc.setTextColor(34, 139, 87);
      const cx = W / 2;
      const cy = H / 2;
      (doc as any).text("PAID", cx, cy, { align: "center", angle: 18 });
      if (typeof anyDoc.GState === "function" && typeof anyDoc.setGState === "function") {
        anyDoc.setGState(new anyDoc.GState({ opacity: 1 }));
      }
    } catch {
      /* ignore stamp failure */
    }
    doc.setFont("helvetica", "normal");
    doc.setFontSize(11);
  }

  if (args.notes) {
    y += 36;
    doc.setTextColor(40, 40, 60);
    doc.setFont("helvetica", "bold");
    doc.text("Notes", 56, y);
    y += 14;
    doc.setFont("helvetica", "normal");
    const lines = doc.splitTextToSize(args.notes, W - 112);
    for (const ln of lines) {
      doc.text(ln, 56, y);
      y += 13;
    }
  }

  // Payment options — plain centered text above the footer.
  if (!isQuote) {
    const badgeY = 716;
    const gap = 40;
    const labelLeft = "Cash App: $YellowRoseSwag25";
    const labelRight = "Venmo: @Seger-Tyler-1";
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.setTextColor(0, 0, 0);
    const wLeft = doc.getTextWidth(labelLeft);
    const wRight = doc.getTextWidth(labelRight);
    const totalW = wLeft + gap + wRight;
    const startX = W / 2 - totalW / 2;
    doc.text(labelLeft, startX, badgeY, { align: "left" });
    doc.text(labelRight, startX + wLeft + gap, badgeY, { align: "left" });
  }

  doc.setFontSize(9);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(140, 140, 150);
  doc.text("Thank you for your business — Yellow Rose Swag & Design", W / 2, 760, {
    align: "center",
  });

  return doc;
}

function todayPrefix(): string {
  const d = new Date();
  return `${d.getFullYear().toString().slice(2)}${(d.getMonth() + 1).toString().padStart(2, "0")}${d.getDate().toString().padStart(2, "0")}`;
}

export default function InvoiceBuilder() {
  const [matchEdit, params] = useRoute<{ id: string }>("/invoices/:id");
  const [, navigate] = useLocation();
  const editId = matchEdit && params?.id !== "new" ? Number(params.id) : null;
  const isEdit = editId != null && !Number.isNaN(editId);
  const requestedQuote = !isEdit && new URLSearchParams(window.location.search).get("type") === "quote";

  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { data: existing } = useGetInvoice(editId ?? 0, {
    query: { enabled: isEdit, queryKey: getGetInvoiceQueryKey(editId ?? 0) },
  });
  const { data: acceptance } = useGetQuoteAcceptance(editId ?? 0, {
    query: { enabled: isEdit, refetchInterval: 15000, refetchOnWindowFocus: true },
  });
  const { data: contacts = [] } = useListContacts();
  const { data: templates = [] } = useListInvoiceTemplates();

  const [contactId, setContactId] = useState<number | null>(null);
  const [customerName, setCustomerName] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerAddress, setCustomerAddress] = useState("");
  const [issueDate, setIssueDate] = useState(todayIso().slice(0, 10));
  const [dueDate, setDueDate] = useState("");
  const [taxRatePct, setTaxRatePct] = useState(8);
  const [discount, setDiscount] = useState(0);
  const [depositPaid, setDepositPaid] = useState(0);
  const [paymentStatus, setPaymentStatus] = useState("Unpaid");
  const [logoDataUrl, setLogoDataUrl] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch("/tyler-ai-logo.png")
      .then((r) => r.blob())
      .then(
        (blob) =>
          new Promise<string>((resolve, reject) => {
            const fr = new FileReader();
            fr.onload = () => resolve(fr.result as string);
            fr.onerror = () => reject(fr.error);
            fr.readAsDataURL(blob);
          }),
      )
      .then((dataUrl) => {
        if (!cancelled) setLogoDataUrl(dataUrl);
      })
      .catch(() => {
        /* logo load failed — PDFs still render without it */
      });
    return () => {
      cancelled = true;
    };
  }, []);
  const [productionStatus, setProductionStatus] = useState("Pending");
  const [notes, setNotes] = useState("");
  const [items, setItems] = useState<DraftItem[]>([newDraftItem()]);

  const [savedNumber, setSavedNumber] = useState<string | null>(null);
  const [documentType, setDocumentType] = useState<"invoice" | "quote">(requestedQuote ? "quote" : "invoice");
  const [emailDialogOpen, setEmailDialogOpen] = useState(false);
  const [emailSubject, setEmailSubject] = useState("");
  const [emailBody, setEmailBody] = useState("");
  const [emailTo, setEmailTo] = useState("");

  const [saveTplOpen, setSaveTplOpen] = useState(false);
  const [tplName, setTplName] = useState("");

  useEffect(() => {
    if (!isEdit || !existing) return;
    setContactId(existing.contactId ?? null);
    const document = existing as DocumentInvoice;
    setDocumentType(document.documentType);
    setCustomerName(existing.customerName);
    setCustomerEmail(existing.customerEmail ?? "");
    setCustomerPhone(existing.customerPhone ?? "");
    setCustomerAddress(existing.customerAddress ?? "");
    setIssueDate(existing.issueDate.slice(0, 10));
    setDueDate(existing.dueDate ? existing.dueDate.slice(0, 10) : "");
    setTaxRatePct(Math.round(existing.taxRate * 10000) / 100);
    setDiscount(existing.discount ?? 0);
    setDepositPaid(existing.depositPaid);
    setPaymentStatus(existing.paymentStatus);
    setProductionStatus(existing.productionStatus);
    setNotes(existing.notes ?? "");
    setItems(
      existing.items.length > 0
        ? existing.items.map((it) => ({
            productType: it.productType,
            description: it.description ?? "",
            size: it.size ?? "",
            color: it.color ?? "",
            quantity: it.quantity,
            unitPrice: it.unitPrice,
          }))
        : [newDraftItem()],
    );
    setSavedNumber(document.documentType === "quote" ? document.quoteNumber : document.invoiceNumber);
  }, [isEdit, existing]);

  const totals = useMemo(() => {
    const subtotal = items.reduce((s, it) => s + it.quantity * it.unitPrice, 0);
    const taxRate = taxRatePct / 100;
    const discountPct = Math.min(100, Math.max(0, discount));
    const discountAmt = subtotal * (discountPct / 100);
    const discounted = Math.max(0, subtotal - discountAmt);
    const tax = discounted * taxRate;
    const total = discounted + tax;
    const balanceDue = Math.max(0, total - depositPaid);
    return { subtotal, discountAmt, taxRate, tax, total, balanceDue };
  }, [items, taxRatePct, depositPaid, discount]);

  const [pullResult, setPullResult] = useState<{
    pullList: Array<{ inventoryItemId: number; productType: string; size: string | null; color: string | null; quantityPulled: number }>;
    needToOrder: Array<{ productType: string; size: string | null; quantityShort: number }>;
  } | null>(null);

  const create = useCreateInvoice({
    mutation: {
      onSuccess: (inv) => {
        queryClient.invalidateQueries({ queryKey: getListInvoicesQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetInvoiceQueryKey(inv.id) });
        setDocumentType("invoice");
        setSavedNumber(inv.invoiceNumber);
        toast({ title: `Invoice ${inv.invoiceNumber} created` });
        const result = (inv as unknown as { inventory?: typeof pullResult }).inventory;
        if (result && (result.pullList.length > 0 || result.needToOrder.length > 0)) {
          setPullResult(result);
        } else {
          navigate(`/invoices/${inv.id}`);
        }
      },
      onError: (e) =>
        toast({ title: "Save failed", description: e.message, variant: "destructive" }),
    },
  });

  const createQuote = useCreateQuote({
    mutation: {
      onSuccess: (quote) => {
        const document = quote as DocumentInvoice;
        queryClient.invalidateQueries({ queryKey: getListInvoicesQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetInvoiceQueryKey(document.id) });
        setDocumentType("quote");
        setSavedNumber(document.quoteNumber);
        toast({ title: `Quote ${document.quoteNumber} created` });
        navigate(`/invoices/${document.id}`);
      },
      onError: (e) =>
        toast({ title: "Quote save failed", description: e.message, variant: "destructive" }),
    },
  });

  const update = useUpdateInvoice({
    mutation: {
      onSuccess: (inv) => {
        queryClient.invalidateQueries({ queryKey: getListInvoicesQueryKey() });
        if (isEdit && editId)
          queryClient.invalidateQueries({ queryKey: getGetInvoiceQueryKey(editId) });
        const document = inv as DocumentInvoice;
        setDocumentType(document.documentType);
        setSavedNumber(document.documentType === "quote" ? document.quoteNumber : document.invoiceNumber);
        toast({ title: `${document.documentType === "quote" ? "Quote" : "Invoice"} saved` });
      },
      onError: (e: Error) =>
        toast({ title: "Save failed", description: e.message, variant: "destructive" }),
    },
  });

  const convertQuote = useConvertQuoteToInvoice({
    mutation: {
      onSuccess: (inv: DocumentInvoice) => {
        queryClient.invalidateQueries({ queryKey: getListInvoicesQueryKey() });
        if (editId) queryClient.invalidateQueries({ queryKey: getGetInvoiceQueryKey(editId) });
        setDocumentType("invoice");
        setSavedNumber(inv.invoiceNumber);
        toast({ title: `Quote accepted · Invoice ${inv.invoiceNumber} created` });
      },
      onError: (e: Error) =>
        toast({ title: "Conversion failed", description: e.message, variant: "destructive" }),
    },
  });

  const emailInv = useEmailInvoice({
    mutation: {
      onSuccess: (result) => {
        queryClient.invalidateQueries({ queryKey: getListInvoicesQueryKey() });
        if (editId) queryClient.invalidateQueries({ queryKey: getGetInvoiceQueryKey(editId) });
        setEmailDialogOpen(false);
        const note = (result as { note?: string }).note;
        toast({ title: note ? "Demo email not sent" : `${documentType === "quote" ? "Quote" : "Invoice"} emailed`, description: note ?? (documentType === "quote" ? "Saved quote approval link sent via Gmail. It expires in 7 days." : "PDF attached and sent via Gmail.") });
      },
      onError: (e) =>
        toast({ title: "Email failed", description: e.message, variant: "destructive" }),
    },
  });

  const createTpl = useCreateInvoiceTemplate({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListInvoiceTemplatesQueryKey() });
        setSaveTplOpen(false);
        setTplName("");
        toast({ title: "Template saved" });
      },
      onError: (e) =>
        toast({ title: "Template save failed", description: e.message, variant: "destructive" }),
    },
  });

  const deleteTpl = useDeleteInvoiceTemplate({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListInvoiceTemplatesQueryKey() });
        toast({ title: "Template deleted" });
      },
    },
  });

  const buildInputItems = (): InvoiceItemInput[] =>
    items
      .filter((it) => it.productType.trim() && it.quantity > 0)
      .map((it, idx) => ({
        productType: it.productType,
        description: it.description || null,
        size: it.size || null,
        color: it.color || null,
        quantity: it.quantity,
        unitPrice: it.unitPrice,
        sortOrder: idx,
      }));

  const buildInputData = () => ({
      contactId: contactId ?? null,
      customerName,
      customerEmail: customerEmail || null,
      customerPhone: customerPhone || null,
      customerAddress: customerAddress || null,
      issueDate: new Date(issueDate).toISOString(),
      dueDate: dueDate ? new Date(dueDate).toISOString() : null,
      taxRate: taxRatePct / 100,
      discount,
      depositPaid,
      paymentStatus,
      productionStatus,
      notes: notes || null,
      items: buildInputItems(),
    });

  const handleSave = () => {
    if (!customerName.trim()) {
      toast({ title: "Customer name required", variant: "destructive" });
      return;
    }
    const data = buildInputData();
    if (isEdit && editId) {
      update.mutate({ id: editId, data });
    } else if (requestedQuote || documentType === "quote") {
      createQuote.mutate({ data });
    } else {
      create.mutate({ data });
    }
  };

  const handleAcceptQuote = () => {
    if (!editId || !customerName.trim()) {
      toast({ title: "Customer name required", variant: "destructive" });
      return;
    }
    update.mutate(
      { id: editId, data: buildInputData() },
      { onSuccess: () => convertQuote.mutate({ id: editId }) },
    );
  };

  const documentLabel = documentType === "quote" ? "Quote" : "Invoice";
  const currentDocumentNumber = savedNumber ?? (documentType === "quote" ? "DRAFT" : `${todayPrefix()}-NN`);
  const generatePdf = (mode: "invoice" | "receipt" = "invoice"): jsPDF =>
    buildPdf({
      documentNumber: currentDocumentNumber,
      documentLabel,
      issueDate: new Date(issueDate).toISOString(),
      dueDate: dueDate ? new Date(dueDate).toISOString() : null,
      customerName,
      customerEmail,
      customerPhone,
      customerAddress,
      items,
      subtotal: totals.subtotal,
      discount,
      taxRate: totals.taxRate,
      tax: totals.tax,
      total: totals.total,
      depositPaid,
      balanceDue: totals.balanceDue,
      notes,
      logoDataUrl,
      mode,
    });

  const handleDownloadPdf = () => {
    if (documentType === "quote" && !savedNumber) {
      toast({ title: "Save quote first", description: "Save the quote to assign its quote number before downloading." });
      return;
    }
    const doc = generatePdf("invoice");
    doc.save(`${savedNumber ?? (documentType === "quote" ? "quote" : "invoice")}.pdf`);
  };

  const handleDownloadReceipt = () => {
    const doc = generatePdf("receipt");
    doc.save(`${savedNumber ?? "invoice"}-receipt.pdf`);
  };

  const handlePrintInvoice = () => {
    if (documentType === "quote" && !savedNumber) {
      toast({ title: "Save quote first", description: "Save the quote to assign its quote number before printing." });
      return;
    }
    const doc = generatePdf("invoice");
    try {
      (doc as any).autoPrint();
    } catch {
      /* autoPrint unavailable — fall back to opening the PDF */
    }
    const url = doc.output("bloburl");
    const win = window.open(url, "_blank");
    if (!win) {
      toast({
        title: "Pop-up blocked",
        description:
          `Allow pop-ups for this site to print, or download the ${documentLabel.toLowerCase()} PDF and print it from your device.`,
        variant: "destructive",
      });
    }
  };

  const openEmailDialog = () => {
    if (!isEdit || !editId) {
      toast({ title: "Save first", description: "Save the invoice before emailing." });
      return;
    }
    setEmailTo(customerEmail);
    setEmailSubject(`${documentLabel} ${savedNumber ?? ""} from Yellow Rose Swag & Design`.trim());
    setEmailBody(
      `Hi ${(documentType === "quote" ? existing?.customerName : customerName)?.split(" ")[0] || "there"},\n\n${documentType === "quote" ? `Please review your saved quote ${savedNumber ?? ""} for ${fmtMoney(existing?.total ?? 0)} using the secure approval link below.` : `Attached is your invoice ${savedNumber ?? ""} for ${fmtMoney(totals.total)}.`} Please let me know if you have any questions.\n\nThank you!\nSeger Tyler\nYellow Rose Swag & Design`,
    );
    setEmailDialogOpen(true);
  };

  const handleSendEmail = () => {
    if (!editId) return;
    if (!savedNumber) {
      toast({ title: `Save ${documentLabel.toLowerCase()} first`, description: "A document number is required before sending." });
      return;
    }
    const doc = generatePdf();
    const dataUri = doc.output("datauristring");
    const base64 = dataUri.split(",")[1] ?? "";
    emailInv.mutate({
      id: editId,
      data: {
        to: emailTo,
        subject: emailSubject,
        body: emailBody,
        pdfBase64: base64,
        pdfFilename: `${savedNumber}.pdf`,
        approvalPageUrl: documentType === "quote" ? new URL(`${import.meta.env.BASE_URL}review-quote`, window.location.origin).href : undefined,
      },
    });
  };

  const applyTemplate = (tpl: InvoiceTemplate) => {
    setItems(
      tpl.items.length > 0
        ? tpl.items.map((it) => ({
            productType: it.productType,
            description: it.description ?? "",
            size: it.size ?? "",
            color: it.color ?? "",
            quantity: it.quantity,
            unitPrice: it.unitPrice,
          }))
        : [newDraftItem()],
    );
    if (tpl.defaultNotes) setNotes(tpl.defaultNotes);
    toast({ title: `Loaded template "${tpl.name}"` });
  };

  const handleSaveTemplate = () => {
    if (!tplName.trim()) {
      toast({ title: "Template name required", variant: "destructive" });
      return;
    }
    createTpl.mutate({
      data: {
        name: tplName.trim(),
        description: null,
        defaultNotes: notes || null,
        items: buildInputItems(),
      },
    });
  };

  const onPickContact = (val: string) => {
    if (val === "none") {
      setContactId(null);
      return;
    }
    const id = Number(val);
    setContactId(id);
    const c = (contacts as Contact[]).find((x) => x.id === id);
    if (c) {
      setCustomerName(c.name);
      setCustomerEmail(c.email ?? "");
      setCustomerPhone(c.phone ?? c.cell ?? "");
      setCustomerAddress(c.address ?? "");
    }
  };

  return (
    <div className="space-y-6 relative">
      <img
        src="/tyler-ai-logo.png"
        alt=""
        aria-hidden="true"
        className="pointer-events-none select-none fixed inset-0 m-auto h-[60vh] w-[60vh] max-w-none object-contain opacity-[0.04] z-0"
      />
      <div className="relative z-10 space-y-6">
      {acceptance?.offer.receipt && (
        <Card>
          <CardHeader><CardTitle>Customer accepted this quote</CardTitle></CardHeader>
          <CardContent className="space-y-2 text-sm">
            <p>{acceptance.signerName} accepted {acceptance.offer.quoteNumber} for {fmtMoney(acceptance.offer.total)} on {new Date(acceptance.offer.receipt.acceptedAt).toLocaleString()}.</p>
            <p>Link sent to {acceptance.recipient}. Invoice {acceptance.offer.receipt.invoiceNumber} was created unpaid.</p>
            <p className="text-muted-foreground">{acceptance.acceptanceText}</p>
            {documentType === "quote" && <Button variant="outline" onClick={() => queryClient.invalidateQueries({ queryKey: getGetInvoiceQueryKey(editId ?? 0) })}>Load accepted invoice</Button>}
          </CardContent>
        </Card>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link href="/invoices">
            <Button variant="ghost" size="sm">
              <ArrowLeft className="w-4 h-4 mr-1" />
              Back
            </Button>
          </Link>
          <img
            src="/tyler-ai-logo.png"
            alt="Yellow Rose Swag & Design"
            className="h-12 w-12 rounded-md object-contain bg-white/5 p-1 ring-1 ring-border"
          />
          <div>
            <h1 className="text-2xl font-bold tracking-tight">
              {isEdit ? `${documentLabel} ${savedNumber ?? ""}` : requestedQuote ? "Prepare quote" : "New Invoice"}
            </h1>
            <p className="text-sm text-muted-foreground">
              {isEdit
                ? documentType === "quote" ? "Refine the offer, then send it for customer approval." : "Edit line items, status, and customer info."
                : requestedQuote ? "Prepare a customer-ready offer. A quote number is assigned when saved." : "Build a new invoice. We'll generate the number on save."}
            </p>
          </div>
        </div>
        <div className="flex flex-col items-end gap-2">
          <div className="rounded-md border border-amber-500/30 bg-amber-500/10 px-3 py-1.5 text-right">
            <div className="text-[10px] uppercase tracking-widest text-amber-300/80">
              {documentLabel} #
            </div>
            <div className="font-mono text-lg font-bold text-amber-200 tabular-nums">
              {savedNumber ?? (documentType === "quote" ? "Assigned on save" : `${todayPrefix()}-NN`)}
            </div>
          </div>
        <div className="flex flex-wrap items-center gap-2">
          {(templates as InvoiceTemplate[]).length > 0 && (
            <Select onValueChange={(v) => {
              const tpl = (templates as InvoiceTemplate[]).find((t) => t.id === Number(v));
              if (tpl) applyTemplate(tpl);
            }}>
              <SelectTrigger className="w-[200px]">
                <SelectValue placeholder="Load template…" />
              </SelectTrigger>
              <SelectContent>
                {(templates as InvoiceTemplate[]).map((t) => (
                  <SelectItem key={t.id} value={String(t.id)}>
                    {t.name} ({t.items.length} items)
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
          <Dialog open={saveTplOpen} onOpenChange={setSaveTplOpen}>
            <DialogTrigger asChild>
              <Button variant="outline" size="sm">
                <BookmarkPlus className="w-4 h-4 mr-1" />
                Save as template
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Save invoice as template</DialogTitle>
                <DialogDescription>
                  Saves the current line items + notes for one-click reuse.
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-3">
                <div>
                  <Label>Template name</Label>
                  <Input
                    value={tplName}
                    onChange={(e) => setTplName(e.target.value)}
                    placeholder="e.g. Standard Tee Order"
                    autoFocus
                  />
                </div>
                {(templates as InvoiceTemplate[]).length > 0 && (
                  <div className="border-t pt-3 space-y-1.5">
                    <Label className="text-xs text-muted-foreground">
                      Existing templates
                    </Label>
                    {(templates as InvoiceTemplate[]).map((t) => (
                      <div
                        key={t.id}
                        className="flex items-center justify-between text-sm py-1"
                      >
                        <span>{t.name}</span>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => deleteTpl.mutate({ id: t.id })}
                        >
                          <Trash2 className="w-3.5 h-3.5 text-destructive" />
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setSaveTplOpen(false)}>
                  Cancel
                </Button>
                <Button onClick={handleSaveTemplate} disabled={createTpl.isPending}>
                  Save template
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
          <Button variant="outline" size="sm" onClick={handleDownloadPdf}>
            <Download className="w-4 h-4 mr-1" />
            PDF
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={handleDownloadReceipt}
            disabled={documentType === "quote" || paymentStatus !== "Paid"}
            title={
              documentType === "quote" ? "Receipts are available for paid invoices only" : paymentStatus === "Paid"
                ? "Download paid receipt"
                : "Set Payment status to Paid to enable"
            }
            className={
              paymentStatus === "Paid"
                ? "border-emerald-500/40 text-emerald-300 hover:text-emerald-200"
                : ""
            }
          >
            <Download className="w-4 h-4 mr-1" />
            Receipt
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={handlePrintInvoice}
            title={`Open the ${documentLabel.toLowerCase()} and trigger the print dialog`}
          >
            <Printer className="w-4 h-4 mr-1" />
            Print
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={openEmailDialog}
            disabled={!isEdit || !savedNumber}
          >
            <Mail className="w-4 h-4 mr-1" />
            Email {documentLabel}
          </Button>
          {isEdit && documentType === "quote" && (
            <Button
              variant="secondary"
              onClick={handleAcceptQuote}
              disabled={convertQuote.isPending || update.isPending}
              title="Accept this quote and create its production invoice"
            >
              <FileText className="w-4 h-4 mr-1" />
              {convertQuote.isPending ? "Converting…" : "Accept & create invoice"}
            </Button>
          )}
          <Button onClick={handleSave} disabled={create.isPending || createQuote.isPending || update.isPending || convertQuote.isPending}>
            <Save className="w-4 h-4 mr-1" />
            {createQuote.isPending ? "Saving quote…" : `Save ${documentLabel.toLowerCase()}`}
          </Button>
        </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <FileText className="w-4 h-4" />
              Customer
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div>
              <Label>Pick from contacts</Label>
              <Select
                value={contactId == null ? "none" : String(contactId)}
                onValueChange={onPickContact}
              >
                <SelectTrigger>
                  <SelectValue placeholder="No contact attached" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">— No contact —</SelectItem>
                  {(contacts as Contact[]).map((c) => (
                    <SelectItem key={c.id} value={String(c.id)}>
                      {c.name}
                      {c.company ? ` · ${c.company}` : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <Label>Customer name *</Label>
                <Input
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                />
              </div>
              <div>
                <Label>Email</Label>
                <Input
                  type="email"
                  value={customerEmail}
                  onChange={(e) => setCustomerEmail(e.target.value)}
                />
              </div>
              <div>
                <Label>Phone</Label>
                <Input
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                />
              </div>
              <div>
                <Label>Address</Label>
                <Input
                  value={customerAddress}
                  onChange={(e) => setCustomerAddress(e.target.value)}
                />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">{documentType === "quote" ? "Quote Dates" : "Status & Dates"}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div>
              <Label>Issue date</Label>
              <Input
                type="date"
                value={issueDate}
                onChange={(e) => setIssueDate(e.target.value)}
              />
            </div>
            <div>
              <Label>{documentType === "quote" ? "Offer valid until" : "Due date"}</Label>
              <Input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
              />
            </div>
            {documentType !== "quote" && (
              <>
                <div>
                  <Label>Production stage</Label>
                  <Select value={productionStatus} onValueChange={setProductionStatus}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {PRODUCTION_STATUSES.map((s) => (
                        <SelectItem key={s} value={s}>
                          {s}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Payment status</Label>
                  <Select value={paymentStatus} onValueChange={setPaymentStatus}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {PAYMENT_STATUSES.map((s) => (
                        <SelectItem key={s} value={s}>
                          {s}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-base">Line items</CardTitle>
          <Button
            size="sm"
            variant="outline"
            onClick={() => setItems((arr) => [...arr, newDraftItem()])}
          >
            <Plus className="w-4 h-4 mr-1" />
            Add item
          </Button>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-xs uppercase tracking-wider text-muted-foreground">
                <tr className="border-b">
                  <th className="text-left py-2 pr-2 w-[180px]">Product</th>
                  <th className="text-left py-2 pr-2">Description</th>
                  <th className="text-left py-2 pr-2 w-[120px]">Size</th>
                  <th className="text-left py-2 pr-2 w-[100px]">Color</th>
                  <th className="text-right py-2 pr-2 w-[70px]">Qty</th>
                  <th className="text-right py-2 pr-2 w-[100px]">Price</th>
                  <th className="text-right py-2 pr-2 w-[100px]">Total</th>
                  <th className="w-10"></th>
                </tr>
              </thead>
              <tbody>
                {items.map((it, idx) => (
                  <tr key={idx} className="border-b last:border-b-0">
                    <td className="py-2 pr-2">
                      <Select
                        value={it.productType}
                        onValueChange={(v) => {
                          const cat = PRODUCT_CATALOG.find((p) => p.name === v);
                          setItems((arr) =>
                            arr.map((x, i) =>
                              i === idx
                                ? {
                                    ...x,
                                    productType: v,
                                    unitPrice: cat ? cat.price : x.unitPrice,
                                  }
                                : x,
                            ),
                          );
                        }}
                      >
                        <SelectTrigger className="h-9">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {PRODUCT_CATALOG.map((p) => (
                            <SelectItem key={p.name} value={p.name}>
                              {p.name} {p.price > 0 ? `· ${fmtMoney(p.price)}` : ""}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </td>
                    <td className="py-2 pr-2">
                      <Input
                        className="h-9"
                        value={it.description}
                        onChange={(e) =>
                          setItems((arr) =>
                            arr.map((x, i) =>
                              i === idx ? { ...x, description: e.target.value } : x,
                            ),
                          )
                        }
                        placeholder="e.g. Logo on left chest"
                      />
                    </td>
                    <td className="py-2 pr-2">
                      <Select
                        value={it.size || "__none"}
                        onValueChange={(v) =>
                          setItems((arr) =>
                            arr.map((x, i) =>
                              i === idx
                                ? { ...x, size: v === "__none" ? "" : v }
                                : x,
                            ),
                          )
                        }
                      >
                        <SelectTrigger className="h-9">
                          <SelectValue placeholder="Size" />
                        </SelectTrigger>
                        <SelectContent className="max-h-64 overflow-y-auto">
                          <SelectItem value="__none">—</SelectItem>
                          <SelectGroup>
                            <SelectLabel>Adult Sizes</SelectLabel>
                            {[
                              "XS",
                              "S",
                              "M",
                              "L",
                              "XL",
                              "XXL",
                              "XXXL",
                              "4XL",
                              "5XL",
                            ].map((s) => (
                              <SelectItem key={`a-${s}`} value={s}>
                                {s}
                              </SelectItem>
                            ))}
                          </SelectGroup>
                          <SelectGroup>
                            <SelectLabel>Child Sizes</SelectLabel>
                            {[
                              "INFANT",
                              "TODDLER",
                              "Y-XS",
                              "Y-S",
                              "Y-M",
                              "Y-L",
                              "Y-XL",
                            ].map((s) => (
                              <SelectItem key={`c-${s}`} value={s}>
                                {s.startsWith("Y-") ? s.slice(2) + " (Youth)" : s}
                              </SelectItem>
                            ))}
                          </SelectGroup>
                        </SelectContent>
                      </Select>
                    </td>
                    <td className="py-2 pr-2">
                      <Input
                        className="h-9"
                        value={it.color}
                        onChange={(e) =>
                          setItems((arr) =>
                            arr.map((x, i) =>
                              i === idx ? { ...x, color: e.target.value } : x,
                            ),
                          )
                        }
                      />
                    </td>
                    <td className="py-2 pr-2">
                      <Input
                        className="h-9 text-right tabular-nums"
                        type="number"
                        min={1}
                        value={it.quantity}
                        onChange={(e) =>
                          setItems((arr) =>
                            arr.map((x, i) =>
                              i === idx
                                ? { ...x, quantity: Math.max(1, Number(e.target.value) || 0) }
                                : x,
                            ),
                          )
                        }
                      />
                    </td>
                    <td className="py-2 pr-2">
                      <Input
                        className="h-9 text-right tabular-nums"
                        type="number"
                        min={0}
                        step="0.01"
                        value={it.unitPrice}
                        onChange={(e) =>
                          setItems((arr) =>
                            arr.map((x, i) =>
                              i === idx
                                ? { ...x, unitPrice: Math.max(0, Number(e.target.value) || 0) }
                                : x,
                            ),
                          )
                        }
                      />
                    </td>
                    <td className="py-2 pr-2 text-right tabular-nums font-medium">
                      {fmtMoney(it.quantity * it.unitPrice)}
                    </td>
                    <td className="py-2">
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() =>
                          setItems((arr) =>
                            arr.length > 1 ? arr.filter((_, i) => i !== idx) : arr,
                          )
                        }
                      >
                        <Trash2 className="w-4 h-4 text-destructive" />
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">Notes</CardTitle>
          </CardHeader>
          <CardContent>
            <Textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Internal notes, special instructions, art file references…"
              rows={6}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Totals</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Subtotal</span>
              <span className="tabular-nums font-medium">{fmtMoney(totals.subtotal)}</span>
            </div>
            <div className="flex justify-between items-center gap-2">
              <span className="text-muted-foreground">Discount (%)</span>
              <div className="flex items-center gap-2">
                <Input
                  type="number"
                  min={0}
                  max={100}
                  step="0.5"
                  value={discount}
                  onChange={(e) =>
                    setDiscount(Math.min(100, Math.max(0, Number(e.target.value) || 0)))
                  }
                  className="w-20 h-8 text-right tabular-nums"
                />
                <span className="tabular-nums text-muted-foreground w-20 text-right">
                  −{fmtMoney(totals.discountAmt)}
                </span>
              </div>
            </div>
            <div className="flex justify-between items-center gap-2">
              <span className="text-muted-foreground">Tax rate (%)</span>
              <Input
                type="number"
                min={0}
                step="0.01"
                value={taxRatePct}
                onChange={(e) => setTaxRatePct(Math.max(0, Number(e.target.value) || 0))}
                className="w-20 h-8 text-right tabular-nums"
              />
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Tax</span>
              <span className="tabular-nums">{fmtMoney(totals.tax)}</span>
            </div>
            <div className="flex justify-between border-t pt-2">
              <span className="font-semibold">Total</span>
              <span className="tabular-nums font-bold">{fmtMoney(totals.total)}</span>
            </div>
            {documentType === "quote" ? (
              <div className="flex justify-between border-t pt-2">
                <span className="font-semibold text-amber-500">Due upon acceptance</span>
                <span className="tabular-nums font-bold text-amber-500">{fmtMoney(totals.total)}</span>
              </div>
            ) : (
              <>
                <div className="flex justify-between items-center gap-2">
                  <span className="text-muted-foreground">Deposit paid</span>
                  <Input
                    type="number"
                    min={0}
                    step="0.01"
                    value={depositPaid}
                    onChange={(e) => setDepositPaid(Math.max(0, Number(e.target.value) || 0))}
                    className="w-28 h-8 text-right tabular-nums"
                  />
                </div>
                <div className="flex justify-between border-t pt-2">
                  <span className="font-semibold text-amber-500">Balance due</span>
                  <span className="tabular-nums font-bold text-amber-500">
                    {fmtMoney(totals.balanceDue)}
                  </span>
                </div>
              </>
            )}
          </CardContent>
        </Card>
      </div>

      <Dialog open={emailDialogOpen} onOpenChange={setEmailDialogOpen}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
          <DialogTitle>{documentType === "quote" ? "Email quote for approval" : "Email invoice with PDF"}</DialogTitle>
            <DialogDescription>
            {documentType === "quote"
              ? "Sends a secure approval link for the last saved quote through Gmail. Unsaved changes are not included. The link expires in 7 days; saving changes or sending a new link invalidates the old one. No PDF is attached."
              : "Sends your invoice PDF through the connected Gmail account."}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <Label>From</Label>
              <Input type="email" value="yellowroseswag@gmail.com" readOnly className="bg-muted/50" />
            </div>
            <div>
              <Label>To</Label>
              <Input
                type="email"
                value={emailTo}
                onChange={(e) => setEmailTo(e.target.value)}
              />
            </div>
            <div>
              <Label>Subject</Label>
              <Input
                value={emailSubject}
                onChange={(e) => setEmailSubject(e.target.value)}
              />
            </div>
            <div>
              <Label>Message</Label>
              <Textarea
                value={emailBody}
                onChange={(e) => setEmailBody(e.target.value)}
                rows={8}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEmailDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleSendEmail} disabled={emailInv.isPending || !emailTo}>
              <Mail className="w-4 h-4 mr-1" />
              Send
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Pull list / need-to-order dialog */}
      <Dialog
        open={pullResult != null}
        onOpenChange={(open) => {
          if (!open) {
            const id = pullResult ? null : null;
            setPullResult(null);
            // Navigate to the freshly created invoice once dismissed
            if (create.data) navigate(`/invoices/${create.data.id}`);
            void id;
          }
        }}
      >
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Boxes className="w-5 h-5 text-primary" /> Inventory pulled for this invoice
            </DialogTitle>
            <DialogDescription>
              Stock has been auto-deducted using the highest-stock color for each product + size.
            </DialogDescription>
          </DialogHeader>
          {pullResult && (
            <div className="space-y-5 max-h-[60vh] overflow-y-auto">
              {pullResult.pullList.length > 0 && (
                <div>
                  <h4 className="text-sm font-semibold flex items-center gap-1.5 mb-2 text-emerald-600">
                    <PackageCheck className="w-4 h-4" /> Pull from stock
                  </h4>
                  <div className="border rounded-md divide-y">
                    {pullResult.pullList.map((p, i) => (
                      <div key={i} className="flex items-center justify-between p-3 text-sm">
                        <div>
                          <span className="font-medium">{p.productType}</span>
                          {p.size && <span className="text-muted-foreground"> · {p.size}</span>}
                          {p.color && (
                            <span className="ml-2 inline-flex items-center gap-1.5 text-xs">
                              <span
                                className="w-3 h-3 rounded-full border"
                                style={{ backgroundColor: p.color.toLowerCase() }}
                              />
                              {p.color}
                            </span>
                          )}
                        </div>
                        <span className="font-semibold">×{p.quantityPulled}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              {pullResult.needToOrder.length > 0 && (
                <div>
                  <h4 className="text-sm font-semibold flex items-center gap-1.5 mb-2 text-amber-600">
                    <PackageX className="w-4 h-4" /> Need to order
                  </h4>
                  <div className="border border-amber-500/40 bg-amber-500/5 rounded-md divide-y divide-amber-500/20">
                    {pullResult.needToOrder.map((n, i) => (
                      <div key={i} className="flex items-center justify-between p-3 text-sm">
                        <div>
                          <span className="font-medium">{n.productType}</span>
                          {n.size && <span className="text-muted-foreground"> · {n.size}</span>}
                        </div>
                        <span className="font-semibold text-amber-700">short ×{n.quantityShort}</span>
                      </div>
                    ))}
                  </div>
                  <p className="text-xs text-muted-foreground mt-2">
                    A low-stock alert email is sent automatically if any item dipped to or below its reorder threshold.
                  </p>
                </div>
              )}
            </div>
          )}
          <DialogFooter>
            <Button
              onClick={() => {
                if (create.data) navigate(`/invoices/${create.data.id}`);
                setPullResult(null);
              }}
            >
              Got it
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      </div>
    </div>
  );
}
