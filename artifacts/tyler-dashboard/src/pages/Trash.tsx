import { useMemo, useState } from "react";
import {
  useGetTrash,
  useRestoreFromTrash,
  useDeleteForever,
  useEmptyTrash,
  getGetTrashQueryKey,
  type TrashItem,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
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
  Trash2,
  RotateCcw,
  Mail,
  Users,
  Phone,
  FolderOpen,
  Calendar,
  StickyNote,
  Hammer,
  FileText,
  Receipt,
  AlertTriangle,
} from "lucide-react";

type EntityType = "email" | "contact" | "call" | "project" | "event" | "note" | "build" | "document" | "invoice";

const SECTIONS: Array<{
  type: EntityType;
  key: "emails" | "contacts" | "calls" | "projects" | "events" | "notes" | "builds" | "documents" | "invoices";
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { type: "email", key: "emails", label: "Emails", icon: Mail },
  { type: "contact", key: "contacts", label: "Contacts", icon: Users },
  { type: "call", key: "calls", label: "Call logs", icon: Phone },
  { type: "project", key: "projects", label: "Project folders", icon: FolderOpen },
  { type: "event", key: "events", label: "Calendar events", icon: Calendar },
  { type: "note", key: "notes", label: "Notes", icon: StickyNote },
  { type: "build", key: "builds", label: "Builds", icon: Hammer },
  { type: "document", key: "documents", label: "Documents", icon: FileText },
  { type: "invoice", key: "invoices", label: "Invoices", icon: Receipt },
];

function formatDeletedAt(value: string | null | undefined): string {
  if (!value) return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export default function Trash() {
  const { data, isLoading } = useGetTrash();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [pendingId, setPendingId] = useState<string | null>(null);

  const restore = useRestoreFromTrash({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetTrashQueryKey() });
        toast({ title: "Restored", description: "Item moved back to its original list." });
      },
      onError: (err) => {
        toast({ title: "Restore failed", description: err.message, variant: "destructive" });
      },
      onSettled: () => setPendingId(null),
    },
  });

  const deleteForever = useDeleteForever({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetTrashQueryKey() });
        toast({ title: "Deleted permanently", description: "The item is gone for good." });
      },
      onError: (err) => {
        toast({ title: "Delete failed", description: err.message, variant: "destructive" });
      },
      onSettled: () => setPendingId(null),
    },
  });

  const emptyTrash = useEmptyTrash({
    mutation: {
      onSuccess: (res) => {
        queryClient.invalidateQueries({ queryKey: getGetTrashQueryKey() });
        toast({
          title: "Trash emptied",
          description: `${res.total} item${res.total === 1 ? "" : "s"} permanently deleted.`,
        });
      },
      onError: (err) => {
        toast({ title: "Empty trash failed", description: err.message, variant: "destructive" });
      },
    },
  });

  const total = data?.total ?? 0;
  const sections = useMemo(() => {
    if (!data) return [];
    return SECTIONS.map((s) => ({ ...s, items: (data[s.key] as TrashItem[]) ?? [] }));
  }, [data]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Recycle Bin</h1>
          <p className="text-muted-foreground mt-1">
            Items you deleted are kept here. Restore them, or empty the bin to remove them for good.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Badge variant="secondary" className="text-sm">
            {total} item{total === 1 ? "" : "s"}
          </Badge>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="destructive" disabled={total === 0 || emptyTrash.isPending}>
                <Trash2 className="w-4 h-4 mr-2" />
                Empty trash
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle className="flex items-center gap-2">
                  <AlertTriangle className="w-5 h-5 text-destructive" />
                  Empty the entire recycle bin?
                </AlertDialogTitle>
                <AlertDialogDescription>
                  This will permanently delete all {total} item{total === 1 ? "" : "s"} in the bin.
                  This cannot be undone.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction
                  onClick={() => emptyTrash.mutate()}
                  className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                >
                  Yes, empty trash
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </div>

      {isLoading && (
        <Card>
          <CardContent className="py-10 text-center text-muted-foreground">
            Loading trash…
          </CardContent>
        </Card>
      )}

      {!isLoading && total === 0 && (
        <Card>
          <CardContent className="py-12 text-center">
            <Trash2 className="w-10 h-10 mx-auto text-muted-foreground/60" />
            <p className="mt-3 text-base font-medium">The recycle bin is empty</p>
            <p className="text-sm text-muted-foreground">
              Deleted items from across the dashboard will show up here first.
            </p>
          </CardContent>
        </Card>
      )}

      {!isLoading &&
        total > 0 &&
        sections
          .filter((s) => s.items.length > 0)
          .map((section) => {
            const Icon = section.icon;
            return (
              <Card key={section.type}>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-lg">
                    <Icon className="w-5 h-5 text-muted-foreground" />
                    {section.label}
                    <Badge variant="outline" className="ml-1">
                      {section.items.length}
                    </Badge>
                  </CardTitle>
                </CardHeader>
                <CardContent className="p-0">
                  <ul className="divide-y">
                    {section.items.map((item) => {
                      const rowKey = `${section.type}-${item.id}`;
                      const isPending = pendingId === rowKey;
                      return (
                        <li
                          key={rowKey}
                          className="flex items-center justify-between gap-4 px-6 py-3"
                        >
                          <div className="min-w-0 flex-1">
                            <p className="font-medium truncate">
                              {item.title || "(untitled)"}
                            </p>
                            <p className="text-xs text-muted-foreground truncate">
                              {item.subtitle ? `${item.subtitle} · ` : ""}
                              Deleted {formatDeletedAt(item.deletedAt)}
                            </p>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={isPending}
                              onClick={() => {
                                setPendingId(rowKey);
                                restore.mutate({ type: section.type, id: item.id });
                              }}
                            >
                              <RotateCcw className="w-4 h-4 mr-1.5" />
                              Restore
                            </Button>
                            <AlertDialog>
                              <AlertDialogTrigger asChild>
                                <Button size="sm" variant="ghost" disabled={isPending}>
                                  <Trash2 className="w-4 h-4 mr-1.5 text-destructive" />
                                  Forever
                                </Button>
                              </AlertDialogTrigger>
                              <AlertDialogContent>
                                <AlertDialogHeader>
                                  <AlertDialogTitle>Delete permanently?</AlertDialogTitle>
                                  <AlertDialogDescription>
                                    “{item.title || "(untitled)"}” will be removed for good. This
                                    cannot be undone.
                                  </AlertDialogDescription>
                                </AlertDialogHeader>
                                <AlertDialogFooter>
                                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                                  <AlertDialogAction
                                    onClick={() => {
                                      setPendingId(rowKey);
                                      deleteForever.mutate({
                                        type: section.type,
                                        id: item.id,
                                      });
                                    }}
                                    className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                                  >
                                    Delete forever
                                  </AlertDialogAction>
                                </AlertDialogFooter>
                              </AlertDialogContent>
                            </AlertDialog>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </CardContent>
              </Card>
            );
          })}
    </div>
  );
}
