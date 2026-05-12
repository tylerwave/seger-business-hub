import { useEffect, useState } from "react";
import { Link } from "wouter";
import { format } from "date-fns";
import { motion } from "framer-motion";
import {
  useGetDashboardSummary,
  useGetSecretaryBriefing,
  useListTodaysEvents,
  useGetEmailsGroupedByPriority,
  useListTodaysCallLogs,
  useListRecentNotes,
  useAskSecretary,
  useGetProfile,
  useListLowStockInventory,
} from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  ArrowRight,
  Mail,
  Calendar as CalendarIcon,
  Phone,
  PhoneCall,
  PhoneMissed,
  PhoneIncoming,
  PhoneOutgoing,
  AlertCircle,
  FileText,
  Users,
  Folder,
  Send,
  MessageSquare,
  ExternalLink,
  Boxes,
  AlertTriangle,
} from "lucide-react";
import { profileToClient, openExternalMail, clientLabel } from "@/lib/externalMail";
import { calendarSourceInfo } from "@/lib/calendarSource";
import { Badge } from "@/components/ui/badge";

const containerVariants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: { staggerChildren: 0.1 }
  }
};

const itemVariants = {
  hidden: { opacity: 0, y: 20 },
  show: { opacity: 1, y: 0, transition: { type: "spring" as const, stiffness: 300, damping: 24 } }
};

export default function Dashboard() {
  const { data: profile } = useGetProfile();
  const { data: summary, isLoading: loadingSummary } = useGetDashboardSummary();
  const { data: lowStock } = useListLowStockInventory();
  const { data: briefing, isLoading: loadingBriefing } = useGetSecretaryBriefing();
  const { data: todayEvents, isLoading: loadingEvents } = useListTodaysEvents();
  const { data: emails, isLoading: loadingEmails } = useGetEmailsGroupedByPriority();
  const { data: calls, isLoading: loadingCalls } = useListTodaysCallLogs();
  const { data: notes, isLoading: loadingNotes } = useListRecentNotes();

  const [askMsg, setAskMsg] = useState("");
  const askMutation = useAskSecretary();
  const [lastReply, setLastReply] = useState("");

  const handleAsk = () => {
    if (!askMsg.trim()) return;
    askMutation.mutate({ data: { message: askMsg } }, {
      onSuccess: (res) => {
        setLastReply(res.reply);
        setAskMsg("");
      }
    });
  };

  const todayStr = format(new Date(), "EEEE, MMMM do");

  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);
  const tz = profile?.timezone || "America/New_York";
  // Wrap each Intl call so an invalid/unsupported tz string from the DB
  // never crashes the dashboard hero — fall back to the browser's local zone.
  const safeTz = (() => {
    try {
      new Intl.DateTimeFormat("en-US", { timeZone: tz });
      return tz;
    } catch {
      return undefined;
    }
  })();
  const localTime = new Intl.DateTimeFormat("en-US", {
    timeZone: safeTz,
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  }).format(now);
  const zoneAbbr =
    new Intl.DateTimeFormat("en-US", {
      timeZone: safeTz,
      timeZoneName: "short",
    })
      .formatToParts(now)
      .find((p) => p.type === "timeZoneName")?.value ?? "";
  const localHour = Number(
    new Intl.DateTimeFormat("en-US", {
      timeZone: safeTz,
      hour: "numeric",
      hour12: false,
    }).format(now),
  );
  const greeting =
    localHour < 12 ? "Good morning" : localHour < 17 ? "Good afternoon" : "Good evening";
  // Friendly label after the abbreviation: "America/New_York" -> "New York"
  const zoneLabel = (safeTz || "").split("/").pop()?.replaceAll("_", " ") ?? "";

  return (
    <motion.div
      className="space-y-8 pb-10"
      variants={containerVariants}
      initial="hidden"
      animate="show"
    >
      {/* 1. Hero / Welcome Strip */}
      <motion.div variants={itemVariants} className="relative overflow-hidden rounded-2xl bg-card border shadow-sm p-8 flex flex-col md:flex-row gap-8 items-center md:items-start">
        <div className="shrink-0 flex items-center justify-center bg-white rounded-xl p-6 border shadow-md ring-1 ring-amber-200/60">
          <img src={`${import.meta.env.BASE_URL}tyler-ai-logo.png`} alt="Yellow Rose Swag & Design" className="w-48 object-contain drop-shadow-[0_4px_12px_rgba(202,138,4,0.25)]" />
        </div>
        <div className="flex-1 space-y-4 text-center md:text-left">
          <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4">
            <div>
              <h2 className="text-3xl font-semibold text-foreground">
                {greeting}, {profile?.ownerName?.split(' ')[0] || "Seger"}.
              </h2>
              <p className="text-muted-foreground mt-1">{todayStr}</p>
            </div>
            <div
              className="shrink-0 rounded-xl border bg-background/60 px-4 py-2 text-center md:text-right"
              data-testid="dashboard-clock"
            >
              <div className="font-mono text-2xl font-semibold tabular-nums tracking-tight text-foreground">
                {localTime}
              </div>
              <div className="text-[11px] uppercase tracking-wider text-muted-foreground mt-0.5">
                {zoneAbbr}{zoneLabel ? ` · ${zoneLabel}` : ""}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link href="/inbox">
              <Button size="sm" variant="default">
                <Mail className="w-4 h-4 mr-2" />
                Compose in dashboard
              </Button>
            </Link>
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                const client = profileToClient(profile?.defaultEmailClient);
                openExternalMail(client, {});
              }}
            >
              <ExternalLink className="w-4 h-4 mr-2" />
              Compose in {clientLabel(profileToClient(profile?.defaultEmailClient))}
            </Button>
          </div>

          <div className="bg-primary/5 rounded-xl p-4 border border-primary/10">
            {loadingBriefing ? (
              <div className="space-y-2">
                <Skeleton className="h-4 w-3/4" />
                <Skeleton className="h-4 w-1/2" />
              </div>
            ) : briefing ? (
              <div className="space-y-3">
                <p className="text-sm font-medium text-primary leading-relaxed">{briefing.summary}</p>
                {briefing.priorities?.length > 0 && (
                  <ul className="space-y-1.5">
                    {briefing.priorities.map((p, i) => (
                      <li key={i} className="text-sm flex items-start gap-2 text-foreground/80">
                        <span className="text-primary mt-0.5">•</span>
                        <span>{p}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">No briefing available today.</p>
            )}
          </div>
        </div>
      </motion.div>

      {/* 2. KPI Strip */}
      <motion.div variants={itemVariants} className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: "Unread Emails", value: summary?.unreadEmails, icon: Mail, highlight: summary?.urgentEmails ? summary.urgentEmails > 0 : false },
          { label: "Today's Events", value: summary?.todaysEvents, icon: CalendarIcon },
          { label: "Follow-ups Due", value: summary?.followUpsToday, icon: PhoneCall, highlight: summary?.followUpsToday ? summary.followUpsToday > 0 : false },
          { label: "Active Projects", value: summary?.projectFolderCount, icon: Folder },
        ].map((kpi, i) => (
          <Card key={i} className={`overflow-hidden ${kpi.highlight ? 'border-destructive/30 bg-destructive/5' : ''}`}>
            <CardContent className="p-6 flex items-center justify-between">
              <div className="space-y-1">
                <p className="text-sm font-medium text-muted-foreground">{kpi.label}</p>
                <div className="text-3xl font-semibold">
                  {loadingSummary ? <Skeleton className="h-8 w-12" /> : kpi.value || 0}
                </div>
              </div>
              <div className={`p-3 rounded-full ${kpi.highlight ? 'bg-destructive/10 text-destructive' : 'bg-primary/10 text-primary'}`}>
                <kpi.icon className="w-5 h-5" />
              </div>
            </CardContent>
          </Card>
        ))}
      </motion.div>

      {/* Low-stock inventory alert */}
      {lowStock && lowStock.length > 0 && (
        <motion.div variants={itemVariants}>
          <Card className="border-amber-500/40 bg-amber-500/5">
            <CardContent className="p-5">
              <div className="flex items-start justify-between gap-4 flex-wrap">
                <div className="flex items-start gap-3">
                  <div className="p-2 rounded-full bg-amber-500/15 text-amber-600">
                    <AlertTriangle className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-semibold flex items-center gap-2">
                      <Boxes className="w-4 h-4" /> Inventory running low
                    </h3>
                    <p className="text-sm text-muted-foreground mt-0.5">
                      {lowStock.length} {lowStock.length === 1 ? "item is" : "items are"} at or below the reorder threshold.
                    </p>
                    <div className="flex flex-wrap gap-1.5 mt-3">
                      {lowStock.slice(0, 8).map((item) => (
                        <Badge
                          key={item.id}
                          variant="outline"
                          className="border-amber-500/40 text-amber-700 dark:text-amber-300"
                        >
                          {item.productType}
                          {item.size ? ` · ${item.size}` : ""}
                          {item.color ? ` · ${item.color}` : ""}
                          <span className="ml-1.5 font-semibold">×{item.quantity}</span>
                        </Badge>
                      ))}
                      {lowStock.length > 8 && (
                        <Badge variant="outline" className="border-amber-500/40 text-amber-700 dark:text-amber-300">
                          +{lowStock.length - 8} more
                        </Badge>
                      )}
                    </div>
                  </div>
                </div>
                <Link href="/inventory">
                  <Button size="sm" variant="outline" className="border-amber-500/40">
                    Open Inventory <ArrowRight className="w-4 h-4 ml-1" />
                  </Button>
                </Link>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-8">
          {/* 4. Priority Inbox */}
          <motion.div variants={itemVariants}>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-medium flex items-center gap-2">
                <AlertCircle className="w-5 h-5 text-destructive" />
                Priority Inbox
              </h3>
              <Link href="/inbox">
                <Button variant="ghost" size="sm" className="text-muted-foreground">View all <ArrowRight className="w-4 h-4 ml-1" /></Button>
              </Link>
            </div>
            <Card>
              <CardContent className="p-0 divide-y">
                {loadingEmails ? (
                  Array(3).fill(0).map((_, i) => <div key={i} className="p-4"><Skeleton className="h-12" /></div>)
                ) : emails?.urgent?.length || emails?.high?.length ? (
                  [...(emails?.urgent || []), ...(emails?.high || [])].slice(0, 5).map(email => (
                    <div key={email.id} className="p-4 flex items-start gap-4 hover:bg-muted/50 transition-colors">
                      <Badge variant={email.priority === 'urgent' ? 'destructive' : 'default'} className="mt-1">
                        {email.priority}
                      </Badge>
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-sm truncate">{email.fromName} <span className="text-muted-foreground font-normal">&lt;{email.fromEmail}&gt;</span></p>
                        <p className="text-sm font-medium truncate mt-0.5">{email.subject}</p>
                        {email.aiSummary && <p className="text-xs text-muted-foreground mt-1 line-clamp-1">{email.aiSummary}</p>}
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="p-8 text-center text-muted-foreground text-sm">No priority emails.</div>
                )}
              </CardContent>
            </Card>
          </motion.div>

          {/* 5. Daily Call Log */}
          <motion.div variants={itemVariants}>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-medium flex items-center gap-2">
                <Phone className="w-5 h-5 text-primary" />
                Today's Calls & Follow-ups
              </h3>
              <Link href="/calls">
                <Button variant="ghost" size="sm" className="text-muted-foreground">Call log <ArrowRight className="w-4 h-4 ml-1" /></Button>
              </Link>
            </div>
            <Card>
              <CardContent className="p-0 divide-y">
                {loadingCalls ? (
                  Array(3).fill(0).map((_, i) => <div key={i} className="p-4"><Skeleton className="h-12" /></div>)
                ) : calls?.length ? (
                  calls.slice(0, 5).map(call => (
                    <div key={call.id} className="p-4 flex items-center gap-4 hover:bg-muted/50 transition-colors">
                      <div className="p-2 bg-muted rounded-full">
                        {call.direction === 'missed' ? <PhoneMissed className="w-4 h-4 text-destructive" /> : 
                         call.direction === 'incoming' ? <PhoneIncoming className="w-4 h-4 text-primary" /> :
                         <PhoneOutgoing className="w-4 h-4 text-primary" />}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-sm truncate">{call.contactName}</p>
                        <p className="text-xs text-muted-foreground truncate">{call.phoneNumber}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-xs font-medium">{format(new Date(call.occurredAt), 'h:mm a')}</p>
                        <Badge variant="outline" className="text-[10px] px-1 mt-1 capitalize">{call.status}</Badge>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="p-8 text-center text-muted-foreground text-sm">No calls today.</div>
                )}
              </CardContent>
            </Card>
          </motion.div>
        </div>

        <div className="space-y-8">
          {/* 3. Today's Calendar */}
          <motion.div variants={itemVariants}>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-medium flex items-center gap-2">
                <CalendarIcon className="w-5 h-5 text-primary" />
                Schedule
              </h3>
              <Button size="sm" variant="ghost" className="h-8"><Plus className="w-4 h-4 mr-1" /> New</Button>
            </div>
            <Card>
              <CardContent className="p-0 divide-y">
                {loadingEvents ? (
                  Array(3).fill(0).map((_, i) => <div key={i} className="p-4"><Skeleton className="h-10" /></div>)
                ) : todayEvents?.length ? (
                  todayEvents.map(event => {
                    const isNext = new Date(event.startsAt) > new Date() && new Date(event.startsAt).getTime() - new Date().getTime() < 1000 * 60 * 60 * 2;
                    const src = calendarSourceInfo(event.calendarId, event.source);
                    return (
                      <div key={event.id} className={`p-4 flex gap-4 ${isNext ? 'bg-primary/5 relative overflow-hidden' : ''}`}>
                        {isNext && <div className="absolute left-0 top-0 bottom-0 w-1 bg-primary" />}
                        <div className="text-right shrink-0 w-16">
                          <p className="text-sm font-semibold">{format(new Date(event.startsAt), 'h:mm')}</p>
                          <p className="text-[10px] text-muted-foreground uppercase">{format(new Date(event.startsAt), 'a')}</p>
                        </div>
                        <div className="flex-1 min-w-0 pt-0.5">
                          <div className="flex items-center gap-2 min-w-0">
                            {src && (
                              <span
                                className={`shrink-0 w-2 h-2 rounded-full ${src.color}`}
                                title={src.label}
                                aria-label={src.label}
                              />
                            )}
                            <p className={`font-medium text-sm truncate ${isNext ? 'text-primary' : ''}`}>{event.title}</p>
                          </div>
                          {event.location && <p className="text-xs text-muted-foreground truncate mt-0.5">{event.location}</p>}
                        </div>
                      </div>
                    );
                  })
                ) : (
                  <div className="p-8 text-center text-muted-foreground text-sm">No events scheduled for today.</div>
                )}
              </CardContent>
            </Card>
          </motion.div>

          {/* 7. Quick AI Secretary */}
          <motion.div variants={itemVariants}>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-medium flex items-center gap-2">
                <MessageSquare className="w-5 h-5 text-primary" />
                Ask Secretary
              </h3>
            </div>
            <Card className="bg-primary/5 border-primary/20">
              <CardContent className="p-4 space-y-4">
                {lastReply && (
                  <div className="bg-card p-3 rounded-lg border text-sm text-foreground/90 leading-relaxed shadow-sm">
                    {lastReply}
                  </div>
                )}
                <div className="flex gap-2">
                  <Input 
                    placeholder="E.g., What's my next meeting?" 
                    value={askMsg} 
                    onChange={e => setAskMsg(e.target.value)}
                    onKeyDown={e => e.key === 'Enter' && handleAsk()}
                    className="bg-background"
                  />
                  <Button size="icon" onClick={handleAsk} disabled={askMutation.isPending || !askMsg.trim()}>
                    <Send className="w-4 h-4" />
                  </Button>
                </div>
                <div className="flex justify-between items-center px-1">
                  <span className="text-xs text-muted-foreground">Powered by Yellow Rose AI</span>
                  <Link href="/secretary" className="text-xs font-medium text-primary hover:underline">Full chat</Link>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        </div>
      </div>
    </motion.div>
  );
}

function Plus({ className }: { className?: string }) {
  return <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}><path d="M5 12h14"/><path d="M12 5v14"/></svg>;
}
