import { useState } from "react";
import { format } from "date-fns";
import { motion } from "framer-motion";
import {
  useGetEmailsGroupedByPriority,
  useTriageEmail,
  useGetProfile,
  useSyncGmail,
  getGetEmailsGroupedByPriorityQueryKey,
  getGetDashboardSummaryQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Mail, Sparkles, ExternalLink, Copy, Check, RefreshCw } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

export default function Inbox() {
  const { data: emailsGrouped, isLoading } = useGetEmailsGroupedByPriority();
  const triageMutation = useTriageEmail();
  const syncMutation = useSyncGmail();
  const { data: profile } = useGetProfile();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const handleSync = () => {
    syncMutation.mutate(undefined, {
      onSuccess: (result) => {
        toast({
          title: "Gmail synced",
          description: `${result.imported} new email${result.imported === 1 ? "" : "s"} imported${result.triaged ? `, ${result.triaged} auto-triaged` : ""}.`,
        });
        queryClient.invalidateQueries({ queryKey: getGetEmailsGroupedByPriorityQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetDashboardSummaryQueryKey() });
      },
      onError: () => {
        toast({
          title: "Gmail sync failed",
          description: "Make sure the Google Mail connection is active.",
          variant: "destructive",
        });
      },
    });
  };

  const [copiedId, setCopiedId] = useState<number | null>(null);

  const handleTriage = (id: number) => {
    triageMutation.mutate({ id }, {
      onSuccess: () => {
        toast({ title: "Email triaged", description: "AI summary updated." });
        queryClient.invalidateQueries({ queryKey: getGetEmailsGroupedByPriorityQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetDashboardSummaryQueryKey() });
      },
      onError: () => {
        toast({ title: "Triage failed", description: "Please try again in a moment.", variant: "destructive" });
      }
    });
  };

  const getMailtoLink = (email: any) => {
    const subject = encodeURIComponent(`Re: ${email.subject}`);
    const body = encodeURIComponent(`\n\nOn ${format(new Date(email.receivedAt), "PPpp")}, ${email.fromName} wrote:\n> ${email.body.replace(/\n/g, '\n> ')}`);
    
    if (profile?.defaultEmailClient === "Gmail in browser") {
      return `https://mail.google.com/mail/?view=cm&fs=1&to=${email.fromEmail}&su=${subject}&body=${body}`;
    } else if (profile?.defaultEmailClient === "Outlook web") {
      return `https://outlook.office.com/mail/deeplink/compose?to=${email.fromEmail}&subject=${subject}&body=${body}`;
    }
    return `mailto:${email.fromEmail}?subject=${subject}&body=${body}`;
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
                          <span className="text-muted-foreground text-sm">&lt;{email.fromEmail}&gt;</span>
                          <Badge variant={
                            email.priority === 'urgent' ? 'destructive' :
                            email.priority === 'high' ? 'default' :
                            'secondary'
                          } className="capitalize">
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
                        <p className="text-sm text-foreground/90 leading-relaxed">{email.aiSummary}</p>
                      </div>
                    )}

                    <div className="text-sm text-muted-foreground line-clamp-3">
                      {email.body}
                    </div>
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
                      onClick={() => window.open(getMailtoLink(email), '_blank')}
                    >
                      <ExternalLink className="w-4 h-4 mr-2" />
                      Reply
                    </Button>
                    <Button 
                      variant="ghost" 
                      className="w-full justify-start"
                      onClick={() => handleCopy(email.fromEmail, email.id)}
                    >
                      {copiedId === email.id ? <Check className="w-4 h-4 mr-2 text-green-500" /> : <Copy className="w-4 h-4 mr-2" />}
                      Copy address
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
          <p className="text-muted-foreground mt-1">AI-triaged priority email</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={handleSync} disabled={syncMutation.isPending}>
            <RefreshCw className={`w-4 h-4 mr-2 ${syncMutation.isPending ? "animate-spin" : ""}`} />
            {syncMutation.isPending ? "Syncing…" : "Sync Gmail"}
          </Button>
          <Button onClick={() => window.open(getMailtoLink({ subject: "", body: "", fromEmail: "", receivedAt: new Date().toISOString(), fromName: "" }), '_blank')}>
            <Mail className="w-4 h-4 mr-2" />
            Compose
          </Button>
        </div>
      </div>

      {isLoading ? (
        <div className="space-y-4">
          {[1, 2, 3].map(i => <Skeleton key={i} className="h-48 w-full" />)}
        </div>
      ) : (
        <Tabs defaultValue="urgent" className="w-full">
          <TabsList className="mb-6">
            <TabsTrigger value="urgent" className="gap-2">
              Urgent
              {emailsGrouped?.counts.urgent ? <Badge variant="destructive" className="ml-1">{emailsGrouped.counts.urgent}</Badge> : null}
            </TabsTrigger>
            <TabsTrigger value="high" className="gap-2">
              High
              {emailsGrouped?.counts.high ? <Badge variant="secondary" className="ml-1">{emailsGrouped.counts.high}</Badge> : null}
            </TabsTrigger>
            <TabsTrigger value="normal">Normal</TabsTrigger>
            <TabsTrigger value="low">Low</TabsTrigger>
          </TabsList>
          
          <TabsContent value="urgent">
            {renderEmailList(emailsGrouped?.urgent || [])}
          </TabsContent>
          <TabsContent value="high">
            {renderEmailList(emailsGrouped?.high || [])}
          </TabsContent>
          <TabsContent value="normal">
            {renderEmailList(emailsGrouped?.normal || [])}
          </TabsContent>
          <TabsContent value="low">
            {renderEmailList(emailsGrouped?.low || [])}
          </TabsContent>
        </Tabs>
      )}
    </div>
  );
}
