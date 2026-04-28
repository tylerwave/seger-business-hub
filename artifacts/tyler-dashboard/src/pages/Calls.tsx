import { useListCallLogs } from "@workspace/api-client-react";
import { format } from "date-fns";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { PhoneMissed, PhoneIncoming, PhoneOutgoing, Clock, FileText } from "lucide-react";
import { Badge } from "@/components/ui/badge";

export default function Calls() {
  const { data: calls, isLoading } = useListCallLogs({ limit: 50 });

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-10">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-3xl font-bold tracking-tight">Call Log</h2>
          <p className="text-muted-foreground mt-1">History of all communications</p>
        </div>
      </div>

      <Card>
        <CardContent className="p-0 divide-y">
          {isLoading ? (
            Array(5).fill(0).map((_, i) => <div key={i} className="p-6"><Skeleton className="h-12 w-full" /></div>)
          ) : calls?.length === 0 ? (
            <div className="p-12 text-center text-muted-foreground">No call logs found.</div>
          ) : (
            calls?.map((call) => (
              <div key={call.id} className="p-6 flex flex-col md:flex-row md:items-center gap-6 hover:bg-muted/30 transition-colors">
                <div className="flex items-center gap-4 min-w-[200px]">
                  <div className={`p-3 rounded-full ${
                    call.direction === 'missed' ? 'bg-destructive/10 text-destructive' : 
                    'bg-primary/10 text-primary'
                  }`}>
                    {call.direction === 'missed' ? <PhoneMissed className="w-5 h-5" /> : 
                     call.direction === 'incoming' ? <PhoneIncoming className="w-5 h-5" /> :
                     <PhoneOutgoing className="w-5 h-5" />}
                  </div>
                  <div>
                    <p className="font-semibold text-foreground">{call.contactName}</p>
                    <p className="text-sm text-muted-foreground">{call.phoneNumber}</p>
                  </div>
                </div>

                <div className="flex-1 grid grid-cols-2 md:grid-cols-4 gap-4 items-center text-sm">
                  <div className="space-y-1">
                    <p className="text-muted-foreground text-xs uppercase tracking-wider font-medium">Time</p>
                    <p className="font-medium">{format(new Date(call.occurredAt), "MMM d, h:mm a")}</p>
                  </div>
                  
                  <div className="space-y-1">
                    <p className="text-muted-foreground text-xs uppercase tracking-wider font-medium">Duration</p>
                    <p className="flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5" />
                      {Math.floor(call.durationSeconds / 60)}m {call.durationSeconds % 60}s
                    </p>
                  </div>

                  <div className="space-y-1">
                    <p className="text-muted-foreground text-xs uppercase tracking-wider font-medium">Status</p>
                    <Badge variant="outline" className="capitalize">{call.status}</Badge>
                  </div>

                  {call.followUpRequired && (
                    <div className="space-y-1">
                      <p className="text-muted-foreground text-xs uppercase tracking-wider font-medium">Follow Up</p>
                      <Badge variant="secondary" className="text-primary bg-primary/10 border-primary/20">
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
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
