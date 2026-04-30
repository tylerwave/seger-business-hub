import { useState } from "react";
import { format } from "date-fns";
import { motion } from "framer-motion";
import {
  useGetEmailsGroupedByPriority,
  useTriageEmail,
  useGetProfile,
  useDraftEmailReply,
  useSendGmail,
  useDeleteEmail,
  getGetEmailsGroupedByPriorityQueryKey,
  getGetDashboardSummaryQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Mail, Sparkles, Send, Copy, Check, Trash2, ExternalLink } from "lucide-react";
import { profileToClient, openExternalMail, clientLabel } from "@/lib/externalMail";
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

interface ReplyState {
  // `sourceId` correlates a draft request with the dialog that opened it.
  // null = manual compose (no draft fetch in flight).
  sourceId: number | null;
  toEmail: string;
  toName: string;
  subject: string;
  body: string;
  loadingDraft: boolean;
}

export default function Inbox() {
  const { data: emailsGrouped, isLoading } = useGetEmailsGroupedByPriority();
  const triageMutation = useTriageEmail();
  const draftMutation = useDraftEmailReply();
  const sendMutation = useSendGmail();
  const deleteMutation = useDeleteEmail();
  const { data: profile } = useGetProfile();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [reply, setReply] = useState<ReplyState | null>(null);
  const [copiedId, setCopiedId] = useState<number | null>(null);
  const [pendingDelete, setPendingDelete] = useState<{ id: number; subject: string } | null>(
    null,
  );

  const handleDelete = () => {
    if (!pendingDelete) return;
    const { id, subject } = pendingDelete;
    deleteMutation.mutate(
      { id },
      {
        onSuccess: () => {
          toast({
            title: "Moved to Recycle Bin",
            description: `"${subject}" can be restored from Recycle Bin.`,
          });
          queryClient.invalidateQueries({
            queryKey: getGetEmailsGroupedByPriorityQueryKey(),
          });
          queryClient.invalidateQueries({ queryKey: getGetDashboardSummaryQueryKey() });
          setPendingDelete(null);
        },
        onError: () => {
          toast({
            title: "Couldn't delete email",
            description: "Please try again.",
            variant: "destructive",
          });
        },
      },
    );
  };

  const handleTriage = (id: number) => {
    triageMutation.mutate(
      { id },
      {
        onSuccess: () => {
          toast({ title: "Email triaged", description: "AI summary updated." });
          queryClient.invalidateQueries({ queryKey: getGetEmailsGroupedByPriorityQueryKey() });
          queryClient.invalidateQueries({ queryKey: getGetDashboardSummaryQueryKey() });
        },
        onError: () =>
          toast({
            title: "Triage failed",
            description: "Please try again in a moment.",
            variant: "destructive",
          }),
      },
    );
  };

  const openReplyDialog = (email: {
    id: number;
    fromName: string;
    fromEmail: string;
    subject: string;
  }) => {
    const sourceId = email.id;
    setReply({
      sourceId,
      toEmail: email.fromEmail,
      toName: email.fromName,
      subject: `Re: ${email.subject}`,
      body: "",
      loadingDraft: true,
    });
    draftMutation.mutate(
      { id: sourceId, data: {} },
      {
        onSuccess: (draft) => {
          // Drop the response if the user opened a different dialog (or closed it)
          // before this draft completed.
          setReply((prev) =>
            prev && prev.sourceId === sourceId
              ? {
                  ...prev,
                  subject: draft.subject || prev.subject,
                  body: draft.body || "",
                  loadingDraft: false,
                }
              : prev,
          );
        },
        onError: () => {
          setReply((prev) =>
            prev && prev.sourceId === sourceId ? { ...prev, loadingDraft: false } : prev,
          );
          toast({
            title: "Couldn't draft a reply",
            description: "You can still write the message yourself.",
            variant: "destructive",
          });
        },
      },
    );
  };

  const openComposeDialog = () => {
    setReply({
      sourceId: null,
      toEmail: "",
      toName: "",
      subject: "",
      body: "",
      loadingDraft: false,
    });
  };

  const handleSend = () => {
    if (!reply) return;
    sendMutation.mutate(
      {
        data: {
          to: reply.toEmail,
          subject: reply.subject,
          body: reply.body,
        },
      },
      {
        onSuccess: () => {
          toast({
            title: "Sent",
            description: `Email sent to ${reply.toEmail}.`,
          });
          setReply(null);
        },
        onError: (err: unknown) => {
          const msg =
            err && typeof err === "object" && "message" in err
              ? String((err as { message?: unknown }).message)
              : "Gmail rejected the send. Make sure the Gmail connection is active.";
          toast({ title: "Send failed", description: msg, variant: "destructive" });
        },
      },
    );
  };

  const handleCopy = (emailStr: string, id: number) => {
    navigator.clipboard.writeText(emailStr);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
    toast({ title: "Copied address", description: emailStr });
  };

  const renderEmailList = (emails: any[]) => {
    if (!emails?.length) {
      return (
        <div className="py-12 text-center text-muted-foreground flex flex-col items-center justify-center">
          <Mail className="w-12 h-12 mb-4 opacity-20" />
          <p>No emails in this category.</p>
        </div>
      );
    }

    return (
      <div className="space-y-4">
        {emails.map((email, i) => (
          <motion.div
            key={email.id}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.05 }}
          >
            <Card className={email.read ? "opacity-70" : ""}>
              <CardContent className="p-6">
                <div className="flex flex-col md:flex-row gap-6">
                  <div className="flex-1 space-y-4">
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <div className="flex items-center gap-3 mb-1">
                          <span className="font-semibold text-lg">{email.fromName}</span>
                          <span className="text-muted-foreground text-sm">
                            &lt;{email.fromEmail}&gt;
                          </span>
                          <Badge
                            variant={
                              email.priority === "urgent"
                                ? "destructive"
                                : email.priority === "high"
                                  ? "default"
                                  : "secondary"
                            }
                            className="capitalize"
                          >
                            {email.priority}
                          </Badge>
                        </div>
                        <h3 className="font-medium text-foreground">{email.subject}</h3>
                        <p className="text-xs text-muted-foreground mt-1">
                          {format(new Date(email.receivedAt), "PP p")}
                        </p>
                      </div>
                    </div>

                    {email.aiSummary && (
                      <div className="bg-primary/5 rounded-lg p-4 border border-primary/10">
                        <div className="flex items-center gap-2 mb-2 text-primary font-medium text-sm">
                          <Sparkles className="w-4 h-4" />
                          AI Summary
                        </div>
                        <p className="text-sm text-foreground/90 leading-relaxed">
                          {email.aiSummary}
                        </p>
                      </div>
                    )}

                    <div className="text-sm text-muted-foreground line-clamp-3">{email.body}</div>
                  </div>

                  <div className="shrink-0 flex md:flex-col gap-2">
                    <Button
                      variant="outline"
                      className="w-full justify-start"
                      onClick={() => handleTriage(email.id)}
                      disabled={triageMutation.isPending}
                    >
                      <Sparkles className="w-4 h-4 mr-2" />
                      Triage with AI
                    </Button>
                    <Button
                      variant="default"
                      className="w-full justify-start"
                      onClick={() => openReplyDialog(email)}
                    >
                      <Send className="w-4 h-4 mr-2" />
                      Reply
                    </Button>
                    <Button
                      variant="ghost"
                      className="w-full justify-start"
                      onClick={() => handleCopy(email.fromEmail, email.id)}
                    >
                      {copiedId === email.id ? (
                        <Check className="w-4 h-4 mr-2 text-green-500" />
                      ) : (
                        <Copy className="w-4 h-4 mr-2" />
                      )}
                      Copy address
                    </Button>
                    <Button
                      variant="ghost"
                      className="w-full justify-start text-muted-foreground hover:text-destructive"
                      onClick={() =>
                        setPendingDelete({ id: email.id, subject: email.subject })
                      }
                      aria-label={`Delete email: ${email.subject}`}
                    >
                      <Trash2 className="w-4 h-4 mr-2" />
                      Delete
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        ))}
      </div>
    );
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-10">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-3xl font-bold tracking-tight">Inbox</h2>
          <p className="text-muted-foreground mt-1">
            AI-triaged priority email — replies send through your Gmail account
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button onClick={openComposeDialog}>
            <Mail className="w-4 h-4 mr-2" />
            Compose
          </Button>
        </div>
      </div>

      {isLoading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-48 w-full" />
          ))}
        </div>
      ) : (
        <Tabs defaultValue="urgent" className="w-full">
          <TabsList className="mb-6">
            <TabsTrigger value="urgent" className="gap-2">
              Urgent
              {emailsGrouped?.counts.urgent ? (
                <Badge variant="destructive" className="ml-1">
                  {emailsGrouped.counts.urgent}
                </Badge>
              ) : null}
            </TabsTrigger>
            <TabsTrigger value="high" className="gap-2">
              High
              {emailsGrouped?.counts.high ? (
                <Badge variant="secondary" className="ml-1">
                  {emailsGrouped.counts.high}
                </Badge>
              ) : null}
            </TabsTrigger>
            <TabsTrigger value="normal">Normal</TabsTrigger>
            <TabsTrigger value="low">Low</TabsTrigger>
          </TabsList>

          <TabsContent value="urgent">{renderEmailList(emailsGrouped?.urgent || [])}</TabsContent>
          <TabsContent value="high">{renderEmailList(emailsGrouped?.high || [])}</TabsContent>
          <TabsContent value="normal">{renderEmailList(emailsGrouped?.normal || [])}</TabsContent>
          <TabsContent value="low">{renderEmailList(emailsGrouped?.low || [])}</TabsContent>
        </Tabs>
      )}

      <Dialog open={!!reply} onOpenChange={(o) => !o && setReply(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Send className="w-5 h-5" />
              Send via Gmail
            </DialogTitle>
            <DialogDescription>
              {reply?.loadingDraft
                ? "Drafting a reply with AI…"
                : "Review and send. This goes out from your connected Gmail account."}
            </DialogDescription>
          </DialogHeader>

          {reply && (
            <div className="space-y-4 pt-2">
              <div className="space-y-1.5">
                <Label htmlFor="reply-to">To</Label>
                <Input
                  id="reply-to"
                  type="email"
                  value={reply.toEmail}
                  onChange={(e) => setReply({ ...reply, toEmail: e.target.value })}
                  placeholder="recipient@example.com"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="reply-subject">Subject</Label>
                <Input
                  id="reply-subject"
                  value={reply.subject}
                  onChange={(e) => setReply({ ...reply, subject: e.target.value })}
                  placeholder="Subject"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="reply-body">Message</Label>
                <Textarea
                  id="reply-body"
                  value={reply.body}
                  onChange={(e) => setReply({ ...reply, body: e.target.value })}
                  rows={12}
                  placeholder={
                    reply.loadingDraft ? "AI is drafting…" : "Write your message here…"
                  }
                  disabled={reply.loadingDraft}
                />
              </div>
            </div>
          )}

          <DialogFooter className="gap-2 sm:gap-2">
            <Button variant="ghost" onClick={() => setReply(null)} disabled={sendMutation.isPending}>
              Cancel
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                if (!reply) return;
                const client = profileToClient(profile?.defaultEmailClient);
                openExternalMail(client, {
                  to: reply.toEmail,
                  subject: reply.subject,
                  body: reply.body,
                });
              }}
              disabled={!reply || reply.loadingDraft || !reply.toEmail}
              title={`Open this reply in ${clientLabel(profileToClient(profile?.defaultEmailClient))}`}
            >
              <ExternalLink className="w-4 h-4 mr-2" />
              Open in {clientLabel(profileToClient(profile?.defaultEmailClient))}
            </Button>
            <Button
              onClick={handleSend}
              disabled={
                sendMutation.isPending ||
                !reply ||
                reply.loadingDraft ||
                !reply.toEmail ||
                !reply.subject ||
                !reply.body.trim()
              }
            >
              <Send className="w-4 h-4 mr-2" />
              {sendMutation.isPending ? "Sending…" : "Send via Gmail"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!pendingDelete} onOpenChange={(o) => !o && setPendingDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Move email to Recycle Bin?</AlertDialogTitle>
            <AlertDialogDescription>
              "{pendingDelete?.subject}" will be hidden from your inbox. You can restore it from
              the Recycle Bin. (This does not delete the message from Gmail.)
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
