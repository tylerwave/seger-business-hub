import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod/v3";
import { format } from "date-fns";
import {
  useGetProfile,
  useUpdateProfile,
  useGetIntegrationsStatus,
  getGetProfileQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@workspace/replit-auth-web";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { Skeleton } from "@/components/ui/skeleton";
import { Building2, Clock, Mail, MapPin, Phone, User, CheckCircle2, XCircle, LogOut } from "lucide-react";

const profileSchema = z.object({
  ownerName: z.string().min(2),
  businessName: z.string().min(2),
  email: z.string().email(),
  phone: z.string(),
  location: z.string(),
  website: z.string().url(),
  defaultEmailClient: z.enum(["System default (mailto)", "Gmail in browser", "Outlook web"]),
  timezone: z.string().min(1),
});

const TIMEZONE_OPTIONS: { value: string; label: string }[] = [
  { value: "America/New_York", label: "Eastern Time — New York" },
  { value: "America/Chicago", label: "Central Time — Chicago" },
  { value: "America/Denver", label: "Mountain Time — Denver" },
  { value: "America/Phoenix", label: "Arizona (no DST) — Phoenix" },
  { value: "America/Los_Angeles", label: "Pacific Time — Los Angeles" },
  { value: "America/Anchorage", label: "Alaska Time — Anchorage" },
  { value: "Pacific/Honolulu", label: "Hawaii Time — Honolulu" },
  { value: "America/Halifax", label: "Atlantic Time — Halifax" },
  { value: "America/St_Johns", label: "Newfoundland — St. John's" },
  { value: "America/Mexico_City", label: "Mexico City" },
  { value: "America/Sao_Paulo", label: "São Paulo" },
  { value: "Europe/London", label: "London (GMT/BST)" },
  { value: "Europe/Paris", label: "Paris / Berlin / Madrid" },
  { value: "Europe/Athens", label: "Athens / Helsinki" },
  { value: "Africa/Johannesburg", label: "Johannesburg" },
  { value: "Asia/Dubai", label: "Dubai" },
  { value: "Asia/Kolkata", label: "India — Kolkata" },
  { value: "Asia/Singapore", label: "Singapore" },
  { value: "Asia/Tokyo", label: "Tokyo" },
  { value: "Australia/Sydney", label: "Sydney" },
  { value: "Pacific/Auckland", label: "Auckland" },
  { value: "UTC", label: "UTC" },
];

export default function Settings() {
  const { data: profile, isLoading } = useGetProfile();
  const updateMutation = useUpdateProfile();
  const { data: integrations } = useGetIntegrationsStatus();
  const { user, logout } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const form = useForm<z.infer<typeof profileSchema>>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      ownerName: "",
      businessName: "",
      email: "",
      phone: "",
      location: "",
      website: "",
      defaultEmailClient: "System default (mailto)",
      timezone: "America/New_York",
    },
  });

  useEffect(() => {
    if (profile) {
      const allowed = ["System default (mailto)", "Gmail in browser", "Outlook web"] as const;
      const client = (allowed as readonly string[]).includes(profile.defaultEmailClient)
        ? (profile.defaultEmailClient as (typeof allowed)[number])
        : "System default (mailto)";
      form.reset({ ...profile, defaultEmailClient: client });
    }
  }, [profile, form]);

  const onSubmit = (data: z.infer<typeof profileSchema>) => {
    updateMutation.mutate({ data }, {
      onSuccess: (updated) => {
        // Push the freshly-saved profile straight into the React Query cache
        // and also invalidate, so other pages (Dashboard hero, Inbox reply
        // dialog, Contacts) reflect the new email-client preference
        // immediately — no hard refresh, no race with refetch latency.
        queryClient.setQueryData(getGetProfileQueryKey(), updated);
        queryClient.invalidateQueries({ queryKey: getGetProfileQueryKey() });
        toast({ title: "Settings saved", description: "Your profile has been updated successfully." });
      }
    });
  };

  if (isLoading) {
    return <div className="space-y-6 max-w-3xl mx-auto p-6"><Skeleton className="h-64 w-full" /></div>;
  }

  return (
    <div className="space-y-8 max-w-3xl mx-auto pb-10">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-3xl font-bold tracking-tight">Settings</h2>
          <p className="text-muted-foreground mt-1">Manage your Yellow Rose Swag & Design dashboard preferences</p>
        </div>
        {user && (
          <div className="flex items-center gap-3 text-right">
            <div className="text-sm">
              <p className="font-medium">{user.email}</p>
              <p className="text-xs text-muted-foreground">Signed in via Replit</p>
            </div>
            <Button variant="outline" size="sm" onClick={logout}>
              <LogOut className="w-4 h-4 mr-2" />
              Sign out
            </Button>
          </div>
        )}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Connected Services</CardTitle>
          <CardDescription>Live data sources powering your dashboard.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {(["gmail", "googleCalendar", "twilio"] as const).map((key) => {
            const labels = {
              gmail: "Gmail (send-only)",
              googleCalendar: "Google Calendar",
              twilio: "Twilio",
            };
            const subtitles: Record<string, string> = {
              gmail:
                "Used to send replies from your Gmail account. Inbox reading isn't available with the current Replit Gmail connector.",
              googleCalendar: "Two-way sync with your primary calendar.",
              twilio: "Imports your Twilio call log.",
            };
            const lastKeyMap = {
              gmail: integrations?.lastEmailSync,
              googleCalendar: integrations?.lastCalendarSync,
              twilio: integrations?.lastTwilioSync,
            };
            const connected = integrations?.[key];
            const last = lastKeyMap[key];
            return (
              <div
                key={key}
                className="flex items-start justify-between border rounded-xl px-4 py-3 gap-4"
              >
                <div className="flex items-start gap-3">
                  {connected ? (
                    <CheckCircle2 className="w-5 h-5 text-green-600 mt-0.5" />
                  ) : (
                    <XCircle className="w-5 h-5 text-muted-foreground mt-0.5" />
                  )}
                  <div>
                    <p className="font-medium">{labels[key]}</p>
                    <p className="text-xs text-muted-foreground">{subtitles[key]}</p>
                    <p className="text-xs text-muted-foreground mt-1">
                      {connected
                        ? last
                          ? `Last activity ${format(new Date(last), "PPp")}`
                          : "Connected"
                        : "Not connected"}
                    </p>
                  </div>
                </div>
              </div>
            );
          })}
        </CardContent>
      </Card>

      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">
          
          <Card>
            <CardHeader>
              <CardTitle>Email Preferences</CardTitle>
              <CardDescription>Choose how email links behave throughout the dashboard.</CardDescription>
            </CardHeader>
            <CardContent>
              <FormField
                control={form.control}
                name="defaultEmailClient"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Default Email Client</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                      <FormControl>
                        <SelectTrigger className="w-full md:w-[300px]">
                          <SelectValue placeholder="Select email client" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="System default (mailto)">System default (Apple Mail, etc)</SelectItem>
                        <SelectItem value="Gmail in browser">Gmail in Browser</SelectItem>
                        <SelectItem value="Outlook web">Outlook Web</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormDescription>
                      Used by the "Open in…" buttons on the dashboard, Inbox reply
                      dialog, and Contacts page. The in-app composer (Send via Gmail)
                      always uses your connected Gmail account regardless of this
                      setting.
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Business Profile</CardTitle>
              <CardDescription>Your public contact information for templates and signatures.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <FormField
                  control={form.control}
                  name="ownerName"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="flex items-center gap-2"><User className="w-4 h-4" /> Owner Name</FormLabel>
                      <FormControl><Input {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="businessName"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="flex items-center gap-2"><Building2 className="w-4 h-4" /> Business Name</FormLabel>
                      <FormControl><Input {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="email"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="flex items-center gap-2"><Mail className="w-4 h-4" /> Contact Email</FormLabel>
                      <FormControl><Input {...field} type="email" /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="phone"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="flex items-center gap-2"><Phone className="w-4 h-4" /> Phone Number</FormLabel>
                      <FormControl><Input {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="location"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="flex items-center gap-2"><MapPin className="w-4 h-4" /> Location</FormLabel>
                      <FormControl><Input {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="website"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="flex items-center gap-2">Website</FormLabel>
                      <FormControl><Input {...field} type="url" /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="timezone"
                  render={({ field }) => {
                    const isCustom =
                      !!field.value &&
                      !TIMEZONE_OPTIONS.some((o) => o.value === field.value);
                    return (
                      <FormItem>
                        <FormLabel className="flex items-center gap-2">
                          <Clock className="w-4 h-4" /> Time Zone
                        </FormLabel>
                        <Select
                          onValueChange={field.onChange}
                          value={field.value}
                        >
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue placeholder="Select your time zone" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {isCustom && (
                              <SelectItem value={field.value}>
                                {field.value} (custom)
                              </SelectItem>
                            )}
                            {TIMEZONE_OPTIONS.map((tz) => (
                              <SelectItem key={tz.value} value={tz.value}>
                                {tz.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormDescription>
                          Drives the dashboard clock and the AI greeting. Pick the
                          zone you actually live in.
                        </FormDescription>
                        <FormMessage />
                      </FormItem>
                    );
                  }}
                />
              </div>
            </CardContent>
          </Card>

          <div className="flex justify-end">
            <Button type="submit" size="lg" disabled={updateMutation.isPending}>
              {updateMutation.isPending ? "Saving..." : "Save Changes"}
            </Button>
          </div>
        </form>
      </Form>
    </div>
  );
}
