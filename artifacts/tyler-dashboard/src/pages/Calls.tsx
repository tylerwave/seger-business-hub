import { useState } from "react";
import {
  useListCallLogs,
  useSyncTwilio,
  useDeleteCallLog,
  getListCallLogsQueryKey,
  getGetDashboardSummaryQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  PhoneMissed,
  PhoneIncoming,
  PhoneOutgoing,
  Clock,
  FileText,
  RefreshCw,
  Trash2,
} from "lucide-react";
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
} from "@/components/ui/alert-dialog";
import { useToast } from "@/hooks/use-toast";

export default function Calls() {
  const { data: calls, isLoading } = useListCallLogs({ limit: 50 });
  const syncMutation = useSyncTwilio();
  const deleteMutation = useDeleteCallLog();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [pendingDelete, setPendingDelete] = useState<{ id: number; label: string } | null>(null);

  const handleSync = () => {
    syncMutation.mutate(undefined, {
      onSuccess: (result) => {
        toast({
          title: "Twilio synced",
          description: `${result.imported} new call${result.imported === 1 ? "" : "s"} imported.`,
        });
        queryClient.invalidateQueries({ queryKey: getListCallLogsQueryKey({ limit: 50 }) });
        queryClient.invalidateQueries({ queryKey: getGetDashboardSummaryQueryKey() });
      },
      onError: () => {
        toast({
          title: "Twilio sync failed",
          description: "Connect Twilio in Settings to import call logs.",
          variant: "destructive",
        });
      },
    });
  };

  const handleDelete = () => {
    if (!pendingDelete) return;
    const { id, label } = pendingDelete;
    deleteMutation.mutate(
      { id },
      {
        onSuccess: () => {
          toast({
            title: "Moved to Recycle Bin",
            description: `${label} can be restored from Recycle Bin.`,
          });
          queryClient.invalidateQueries({ queryKey: getListCallLogsQueryKey({ limit: 50 }) });
          queryClient.invalidateQueries({ queryKey: getGetDashboardSummaryQueryKey() });
          setPendingDelete(null);
        },
        onError: () => {
          toast({
            title: "Couldn't delete call log",
            description: "Please try again.",
            variant: "destructive",
          });
        },
      },
    );
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-10">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-3xl font-bold tracking-tight">Call Log</h2>
          <p className="text-muted-foreground mt-1">History of all communications</p>
        </div>
        <Button variant="outline" onClick={handleSync} disabled={syncMutation.isPending}>
          <RefreshCw className={`w-4 h-4 mr-2 ${syncMutation.isPending ? "animate-spin" : ""}`} />
          {syncMutation.isPending ? "Syncing…" : "Sync Twilio"}
        </Button>
      </div>

      <Card>
        <CardContent className="p-0 divide-y">
          {isLoading ? (
            Array(5)
              .fill(0)
              .map((_, i) => (
                <div key={i} className="p-6">
                  <Skeleton className="h-12 w-full" />
                </div>
              ))
          ) : calls?.length === 0 ? (
            <div className="p-12 text-center text-muted-foreground">No call logs found.</div>
          ) : (
            calls?.map((call) => (
              <div
                key={call.id}
                className="p-6 flex flex-col md:flex-row md:items-center gap-6 hover:bg-muted/30 transition-colors group"
              >
                <div className="flex items-center gap-4 min-w-[200px]">
                  <div
                    className={`p-3 rounded-full ${
                      call.direction === "missed"
                        ? "bg-destructive/10 text-destructive"
                        : "bg-primary/10 text-primary"
                    }`}
                  >
                    {call.direction === "missed" ? (
                      <PhoneMissed className="w-5 h-5" />
                    ) : call.direction === "incoming" ? (
                      <PhoneIncoming className="w-5 h-5" />
                    ) : (
                      <PhoneOutgoing className="w-5 h-5" />
                    )}
                  </div>
                  <div>
                    <p className="font-semibold text-foreground">{call.contactName}</p>
                    <p className="text-sm text-muted-foreground">{call.phoneNumber}</p>
                  </div>
                </div>

                <div className="flex-1 grid grid-cols-2 md:grid-cols-4 gap-4 items-center text-sm">
                  <div className="space-y-1">
                    <p className="text-muted-foreground text-xs uppercase tracking-wider font-medium">
                      Time
                    </p>
                    <p className="font-medium">
                      {format(new Date(call.occurredAt), "MMM d, h:mm a")}
                    </p>
                  </div>

                  <div className="space-y-1">
                    <p className="text-muted-foreground text-xs uppercase tracking-wider font-medium">
                      Duration
                    </p>
                    <p className="flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5" />
                      {Math.floor(call.durationSeconds / 60)}m {call.durationSeconds % 60}s
                    </p>
                  </div>

                  <div className="space-y-1">
                    <p className="text-muted-foreground text-xs uppercase tracking-wider font-medium">
                      Status
                    </p>
                    <Badge variant="outline" className="capitalize">
                      {call.status}
                    </Badge>
                  </div>

                  {call.followUpRequired && (
                    <div className="space-y-1">
                      <p className="text-muted-foreground text-xs uppercase tracking-wider font-medium">
                        Follow Up
                      </p>
                      <Badge
                        variant="secondary"
                        className="text-primary bg-primary/10 border-primary/20"
                      >
                        {call.followUpAt ? format(new Date(call.followUpAt), "MMM d") : "Required"}
                      </Badge>
                    </div>
                  )}
                </div>

                {call.notes && (
                  <div className="w-full md:w-1/4 mt-4 md:mt-0 p-3 bg-muted rounded-lg flex gap-3 text-sm text-muted-foreground">
                    <FileText className="w-4 h-4 shrink-0 mt-0.5" />
                    <p className="line-clamp-2">{call.notes}</p>
                  </div>
                )}

                <Button
                  variant="ghost"
                  size="icon"
                  className="text-muted-foreground hover:text-destructive shrink-0 opacity-60 md:opacity-0 group-hover:opacity-100 transition-opacity"
                  onClick={() =>
                    setPendingDelete({
                      id: call.id,
                      label: `Call with ${call.contactName}`,
                    })
                  }
                  aria-label="Delete call log"
                >
                  <Trash2 className="w-4 h-4" />
                </Button>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      <AlertDialog open={!!pendingDelete} onOpenChange={(o) => !o && setPendingDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Move call log to Recycle Bin?</AlertDialogTitle>
            <AlertDialogDescription>
              {pendingDelete?.label} will be hidden from this list. You can restore it from the
              Recycle Bin.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleteMutation.isPending}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                handleDelete();
              }}
              disabled={deleteMutation.isPending}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleteMutation.isPending ? "Deleting…" : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
