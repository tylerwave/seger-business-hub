import { useState } from "react";
import { format, startOfMonth, endOfMonth } from "date-fns";
import {
  useListCalendarEvents,
  useSyncGoogleCalendar,
  getListCalendarEventsQueryKey,
  getListUpcomingEventsQueryKey,
  getListTodaysEventsQueryKey,
  getGetDashboardSummaryQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Calendar as CalendarIcon, Clock, MapPin, Users, RefreshCw } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

export default function Calendar() {
  const [currentDate] = useState(new Date());

  const start = startOfMonth(currentDate).toISOString();
  const end = endOfMonth(currentDate).toISOString();

  const { data: events, isLoading } = useListCalendarEvents({ from: start, to: end });
  const syncMutation = useSyncGoogleCalendar();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const handleSync = () => {
    syncMutation.mutate(undefined, {
      onSuccess: (result) => {
        toast({
          title: "Calendar synced",
          description: `${result.imported} added, ${result.updated} updated.`,
        });
        queryClient.invalidateQueries({ queryKey: getListCalendarEventsQueryKey({ from: start, to: end }) });
        queryClient.invalidateQueries({ queryKey: getListUpcomingEventsQueryKey() });
        queryClient.invalidateQueries({ queryKey: getListTodaysEventsQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetDashboardSummaryQueryKey() });
      },
      onError: () => {
        toast({
          title: "Calendar sync failed",
          description: "Make sure the Google Calendar connection is active.",
          variant: "destructive",
        });
      },
    });
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-10">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-3xl font-bold tracking-tight">Calendar</h2>
          <p className="text-muted-foreground mt-1">{format(currentDate, "MMMM yyyy")}</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={handleSync} disabled={syncMutation.isPending}>
            <RefreshCw className={`w-4 h-4 mr-2 ${syncMutation.isPending ? "animate-spin" : ""}`} />
            {syncMutation.isPending ? "Syncing…" : "Sync Google Calendar"}
          </Button>
          <Button>
            <CalendarIcon className="w-4 h-4 mr-2" />
            New Event
          </Button>
        </div>
      </div>

      {isLoading ? (
        <div className="space-y-4">
          {[1, 2, 3].map(i => <Skeleton key={i} className="h-24 w-full" />)}
        </div>
      ) : events?.length === 0 ? (
        <div className="py-24 text-center border rounded-2xl bg-card">
          <CalendarIcon className="w-12 h-12 mx-auto text-muted-foreground mb-4 opacity-20" />
          <h3 className="text-lg font-medium text-foreground">No events scheduled</h3>
          <p className="text-muted-foreground mt-1">You have a clear schedule for this period.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {events?.map((event) => (
            <Card key={event.id}>
              <CardContent className="p-6 flex flex-col md:flex-row gap-6 items-start md:items-center">
                <div className="shrink-0 w-32 text-center md:text-right border-r pr-6 border-border/50">
                  <p className="text-sm font-semibold">{format(new Date(event.startsAt), "MMM d")}</p>
                  <p className="text-2xl font-bold text-primary mt-1">{format(new Date(event.startsAt), "h:mm")}</p>
                  <p className="text-xs text-muted-foreground uppercase">{format(new Date(event.startsAt), "a")}</p>
                </div>
                
                <div className="flex-1 space-y-2">
                  <h3 className="text-lg font-semibold">{event.title}</h3>
                  {event.description && <p className="text-sm text-muted-foreground line-clamp-2">{event.description}</p>}
                  
                  <div className="flex flex-wrap gap-4 text-sm text-muted-foreground pt-2">
                    <div className="flex items-center gap-1.5">
                      <Clock className="w-4 h-4" />
                      {format(new Date(event.startsAt), "h:mm a")} - {format(new Date(event.endsAt), "h:mm a")}
                    </div>
                    {event.location && (
                      <div className="flex items-center gap-1.5">
                        <MapPin className="w-4 h-4" />
                        {event.location}
                      </div>
                    )}
                    {event.attendees && (
                      <div className="flex items-center gap-1.5">
                        <Users className="w-4 h-4" />
                        {event.attendees}
                      </div>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
