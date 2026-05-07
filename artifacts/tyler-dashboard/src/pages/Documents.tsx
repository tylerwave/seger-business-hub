import { useMemo, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  useListDocuments,
  useCreateDocument,
  useDeleteDocument,
  useAnalyzeDocument,
  getListDocumentsQueryKey,
  useListContacts,
  useListBuilds,
  useListProjectFolders,
  type Document as ApiDocument,
} from "@workspace/api-client-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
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
  Upload,
  Search,
  FileText,
  FileImage,
  File as FileIcon,
  Trash2,
  Sparkles,
  Download,
  ExternalLink,
} from "lucide-react";

type EntityFilter = "all" | "contact" | "build" | "project" | "unattached";

function formatBytes(n: number): string {
  if (!n) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  let i = 0;
  let v = n;
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024;
    i++;
  }
  return `${v.toFixed(v < 10 && i > 0 ? 1 : 0)} ${units[i]}`;
}

function fileIconFor(contentType: string) {
  if (contentType.startsWith("image/")) return FileImage;
  if (contentType === "application/pdf" || contentType.startsWith("text/")) return FileText;
  return FileIcon;
}

function srcFor(objectPath: string): string {
  return `/api/storage${objectPath}`;
}

export default function Documents() {
  const { data: docs = [], isLoading } = useListDocuments();
  const { data: contacts = [] } = useListContacts();
  const { data: builds = [] } = useListBuilds();
  const { data: folders = [] } = useListProjectFolders();
  const qc = useQueryClient();
  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<EntityFilter>("all");
  const [previewDoc, setPreviewDoc] = useState<ApiDocument | null>(null);
  const [uploadingName, setUploadingName] = useState<string | null>(null);
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [attachContact, setAttachContact] = useState<string>("none");
  const [attachBuild, setAttachBuild] = useState<string>("none");
  const [attachFolder, setAttachFolder] = useState<string>("none");
  const [description, setDescription] = useState("");

  const createDoc = useCreateDocument({
    mutation: {
      onSuccess: () => {
        qc.invalidateQueries({ queryKey: getListDocumentsQueryKey() });
        toast({ title: "Uploaded", description: "Document saved. AI is analyzing it now." });
      },
      onError: (err) => {
        toast({ title: "Upload failed", description: err.message, variant: "destructive" });
      },
    },
  });

  const deleteDoc = useDeleteDocument({
    mutation: {
      onSuccess: () => {
        qc.invalidateQueries({ queryKey: getListDocumentsQueryKey() });
        toast({ title: "Moved to recycle bin" });
      },
    },
  });

  const analyze = useAnalyzeDocument({
    mutation: {
      onSuccess: () => {
        qc.invalidateQueries({ queryKey: getListDocumentsQueryKey() });
        toast({ title: "AI tags refreshed" });
      },
    },
  });

  const contactName = (id: number | null | undefined) =>
    id ? contacts.find((c) => c.id === id)?.name ?? "Contact" : null;
  const buildName = (id: number | null | undefined) =>
    id ? builds.find((b) => b.id === id)?.name ?? "Build" : null;
  const folderName = (id: number | null | undefined) =>
    id ? folders.find((f) => f.id === id)?.name ?? "Project" : null;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return docs.filter((d) => {
      if (filter === "contact" && !d.contactId) return false;
      if (filter === "build" && !d.buildId) return false;
      if (filter === "project" && !d.projectFolderId) return false;
      if (filter === "unattached" && (d.contactId || d.buildId || d.projectFolderId || d.callId))
        return false;
      if (!q) return true;
      const haystack = [
        d.filename,
        d.description,
        d.aiSummary,
        d.aiDocType,
        d.aiParties,
        d.aiAmount,
        d.aiDate,
        ...(d.tags ?? []),
        contactName(d.contactId),
        buildName(d.buildId),
        folderName(d.projectFolderId),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [docs, search, filter, contacts, builds, folders]);

  const totalBytes = docs.reduce((s, d) => s + (d.sizeBytes ?? 0), 0);

  const onPickFile = () => fileInputRef.current?.click();

  const onFileChosen = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setPendingFile(file);
    setAttachContact("none");
    setAttachBuild("none");
    setAttachFolder("none");
    setDescription("");
  };

  const onDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (!file) return;
    setPendingFile(file);
    setAttachContact("none");
    setAttachBuild("none");
    setAttachFolder("none");
    setDescription("");
  };

  const performUpload = async () => {
    if (!pendingFile) return;
    const file = pendingFile;
    setUploadingName(file.name);
    try {
      const reqRes = await fetch("/api/storage/uploads/request-url", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: file.name, size: file.size, contentType: file.type || "application/octet-stream" }),
      });
      if (!reqRes.ok) throw new Error("Could not request an upload URL");
      const { uploadURL, objectPath } = await reqRes.json();

      const putRes = await fetch(uploadURL, {
        method: "PUT",
        headers: { "Content-Type": file.type || "application/octet-stream" },
        body: file,
      });
      if (!putRes.ok) throw new Error("Upload to storage failed");

      await createDoc.mutateAsync({
        data: {
          filename: file.name,
          contentType: file.type || "application/octet-stream",
          sizeBytes: file.size,
          objectPath,
          description: description.trim() || null,
          tags: [],
          contactId: attachContact !== "none" ? Number(attachContact) : null,
          buildId: attachBuild !== "none" ? Number(attachBuild) : null,
          projectFolderId: attachFolder !== "none" ? Number(attachFolder) : null,
          callId: null,
        },
      });
      setPendingFile(null);
    } catch (err: any) {
      toast({ title: "Upload failed", description: err.message, variant: "destructive" });
    } finally {
      setUploadingName(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Documents</h1>
          <p className="text-muted-foreground mt-1">
            Contracts, invoices, scans, and any other files — searchable, AI-tagged,
            and attached to the right contact, project, or build.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Badge variant="secondary" className="text-sm">
            {docs.length} file{docs.length === 1 ? "" : "s"} · {formatBytes(totalBytes)}
          </Badge>
          <Button onClick={onPickFile} disabled={!!uploadingName} data-testid="button-upload">
            <Upload className="w-4 h-4 mr-2" />
            {uploadingName ? `Uploading ${uploadingName.slice(0, 20)}…` : "Upload document"}
          </Button>
          <input
            ref={fileInputRef}
            type="file"
            className="hidden"
            onChange={onFileChosen}
            accept="image/*,application/pdf,text/*,.doc,.docx,.xls,.xlsx,.csv"
          />
        </div>
      </div>

      <div
        onDragOver={(e) => e.preventDefault()}
        onDrop={onDrop}
        className="border-2 border-dashed border-primary/30 rounded-lg p-6 bg-primary/5 flex items-center justify-between gap-4"
      >
        <div className="flex items-center gap-3 text-sm">
          <Upload className="w-5 h-5 text-primary" />
          <span>
            <span className="font-medium">Drag a file here</span> to upload — PDFs, images,
            text, and Office docs all work.
          </span>
        </div>
        <Button variant="outline" size="sm" onClick={onPickFile}>Choose file</Button>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[240px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, tag, party, or summary…"
            className="pl-9"
          />
        </div>
        <Select value={filter} onValueChange={(v) => setFilter(v as EntityFilter)}>
          <SelectTrigger className="w-[200px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All documents</SelectItem>
            <SelectItem value="contact">Attached to contacts</SelectItem>
            <SelectItem value="build">Attached to builds</SelectItem>
            <SelectItem value="project">Attached to projects</SelectItem>
            <SelectItem value="unattached">Unattached</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {isLoading && (
        <Card>
          <CardContent className="py-10 text-center text-muted-foreground">Loading…</CardContent>
        </Card>
      )}

      {!isLoading && filtered.length === 0 && (
        <Card>
          <CardContent className="py-12 text-center">
            <FileText className="w-10 h-10 mx-auto text-muted-foreground/60" />
            <p className="mt-3 text-base font-medium">
              {docs.length === 0 ? "No documents yet" : "No matches"}
            </p>
            <p className="text-sm text-muted-foreground">
              {docs.length === 0
                ? "Upload a contract, invoice, or scan to get started."
                : "Try a different search or filter."}
            </p>
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filtered.map((doc) => {
          const Icon = fileIconFor(doc.contentType);
          const attachments = [
            contactName(doc.contactId),
            buildName(doc.buildId),
            folderName(doc.projectFolderId),
          ].filter(Boolean) as string[];
          return (
            <Card key={doc.id} className="group hover:shadow-md transition-shadow flex flex-col">
              <CardContent className="p-4 flex flex-col flex-1 gap-3">
                <div
                  className="w-full h-32 rounded-md bg-muted flex items-center justify-center overflow-hidden cursor-pointer"
                  onClick={() => setPreviewDoc(doc)}
                >
                  {doc.contentType.startsWith("image/") ? (
                    <img src={srcFor(doc.objectPath)} alt={doc.filename} className="w-full h-full object-cover" />
                  ) : (
                    <Icon className="w-12 h-12 text-muted-foreground" />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-medium truncate" title={doc.filename}>{doc.filename}</p>
                  <p className="text-xs text-muted-foreground">
                    {doc.aiDocType ? `${doc.aiDocType} · ` : ""}
                    {formatBytes(doc.sizeBytes)}
                  </p>
                  {doc.aiSummary && (
                    <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{doc.aiSummary}</p>
                  )}
                </div>
                {(doc.tags?.length ?? 0) > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {doc.tags!.slice(0, 4).map((t) => (
                      <Badge key={t} variant="outline" className="text-[10px] py-0 px-1.5">{t}</Badge>
                    ))}
                  </div>
                )}
                {attachments.length > 0 && (
                  <div className="flex flex-wrap gap-1 text-xs text-muted-foreground">
                    {attachments.map((a, i) => (
                      <span key={i} className="px-1.5 py-0.5 rounded bg-secondary">{a}</span>
                    ))}
                  </div>
                )}
                <div className="flex items-center justify-between gap-1 border-t pt-2">
                  <Button size="sm" variant="ghost" onClick={() => setPreviewDoc(doc)}>
                    <ExternalLink className="w-3.5 h-3.5 mr-1" />
                    Open
                  </Button>
                  <div className="flex items-center gap-1">
                    <Button
                      size="sm"
                      variant="ghost"
                      title="Re-run AI analysis"
                      disabled={analyze.isPending}
                      onClick={() => analyze.mutate({ id: doc.id })}
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                    </Button>
                    <a href={srcFor(doc.objectPath)} download={doc.filename} target="_blank" rel="noreferrer">
                      <Button size="sm" variant="ghost" title="Download">
                        <Download className="w-3.5 h-3.5" />
                      </Button>
                    </a>
                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button size="sm" variant="ghost" title="Delete">
                          <Trash2 className="w-3.5 h-3.5 text-destructive" />
                        </Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent>
                        <AlertDialogHeader>
                          <AlertDialogTitle>Move to recycle bin?</AlertDialogTitle>
                          <AlertDialogDescription>
                            “{doc.filename}” will be moved to the recycle bin. You can restore it later.
                          </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel>Cancel</AlertDialogCancel>
                          <AlertDialogAction
                            onClick={() => deleteDoc.mutate({ id: doc.id })}
                            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                          >
                            Delete
                          </AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  </div>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Upload metadata dialog */}
      <Dialog open={!!pendingFile} onOpenChange={(open) => !open && setPendingFile(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Upload {pendingFile?.name}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <label className="text-xs font-medium text-muted-foreground">Description (optional)</label>
              <Input
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="What is this?"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground">Attach to contact</label>
              <Select value={attachContact} onValueChange={setAttachContact}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">— none —</SelectItem>
                  {contacts.map((c) => (
                    <SelectItem key={c.id} value={String(c.id)}>{c.name}{c.company ? ` · ${c.company}` : ""}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground">Attach to build</label>
              <Select value={attachBuild} onValueChange={setAttachBuild}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">— none —</SelectItem>
                  {builds.map((b) => (
                    <SelectItem key={b.id} value={String(b.id)}>{b.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground">Attach to project folder</label>
              <Select value={attachFolder} onValueChange={setAttachFolder}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">— none —</SelectItem>
                  {folders.map((f) => (
                    <SelectItem key={f.id} value={String(f.id)}>{f.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <p className="text-xs text-muted-foreground">
              The AI will read the file and tag it with type, parties, amount, and date right after upload.
            </p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPendingFile(null)}>Cancel</Button>
            <Button onClick={performUpload} disabled={!!uploadingName}>
              {uploadingName ? "Uploading…" : "Upload"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Preview lightbox */}
      <Dialog open={!!previewDoc} onOpenChange={(open) => !open && setPreviewDoc(null)}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-hidden flex flex-col">
          <DialogHeader>
            <DialogTitle className="flex items-center justify-between gap-3 pr-6">
              <span className="truncate">{previewDoc?.filename}</span>
              {previewDoc && (
                <a href={srcFor(previewDoc.objectPath)} download={previewDoc.filename} target="_blank" rel="noreferrer">
                  <Button size="sm" variant="outline">
                    <Download className="w-3.5 h-3.5 mr-1.5" />
                    Download
                  </Button>
                </a>
              )}
            </DialogTitle>
          </DialogHeader>
          {previewDoc && (
            <div className="flex-1 overflow-auto">
              {previewDoc.contentType.startsWith("image/") ? (
                <img
                  src={srcFor(previewDoc.objectPath)}
                  alt={previewDoc.filename}
                  className="max-w-full max-h-[70vh] mx-auto"
                />
              ) : previewDoc.contentType === "application/pdf" ? (
                <iframe
                  src={srcFor(previewDoc.objectPath)}
                  title={previewDoc.filename}
                  className="w-full h-[70vh] border rounded"
                />
              ) : (
                <div className="text-center text-muted-foreground py-12">
                  Preview not available for this file type.
                  <div className="mt-3">
                    <a href={srcFor(previewDoc.objectPath)} download={previewDoc.filename}>
                      <Button>Download to view</Button>
                    </a>
                  </div>
                </div>
              )}
              {(previewDoc.aiSummary || previewDoc.aiParties || previewDoc.aiAmount || previewDoc.aiDate) && (
                <div className="mt-4 p-3 rounded-md bg-muted text-sm space-y-1">
                  {previewDoc.aiSummary && <p>{previewDoc.aiSummary}</p>}
                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                    {previewDoc.aiDocType && <span><strong>Type:</strong> {previewDoc.aiDocType}</span>}
                    {previewDoc.aiParties && <span><strong>Parties:</strong> {previewDoc.aiParties}</span>}
                    {previewDoc.aiAmount && <span><strong>Amount:</strong> {previewDoc.aiAmount}</span>}
                    {previewDoc.aiDate && <span><strong>Date:</strong> {previewDoc.aiDate}</span>}
                  </div>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
