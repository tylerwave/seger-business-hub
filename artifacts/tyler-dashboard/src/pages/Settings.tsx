import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { useGetProfile, useUpdateProfile } from "@workspace/api-client-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { Skeleton } from "@/components/ui/skeleton";
import { Building2, Mail, MapPin, Phone, User } from "lucide-react";

const profileSchema = z.object({
  ownerName: z.string().min(2),
  businessName: z.string().min(2),
  email: z.string().email(),
  phone: z.string(),
  location: z.string(),
  website: z.string().url(),
  defaultEmailClient: z.enum(["System default (mailto)", "Gmail in browser", "Outlook web"]),
});

export default function Settings() {
  const { data: profile, isLoading } = useGetProfile();
  const updateMutation = useUpdateProfile();
  const { toast } = useToast();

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
      onSuccess: () => {
        toast({ title: "Settings saved", description: "Your profile has been updated successfully." });
      }
    });
  };

  if (isLoading) {
    return <div className="space-y-6 max-w-3xl mx-auto p-6"><Skeleton className="h-64 w-full" /></div>;
  }

  return (
    <div className="space-y-8 max-w-3xl mx-auto pb-10">
      <div>
        <h2 className="text-3xl font-bold tracking-tight">Settings</h2>
        <p className="text-muted-foreground mt-1">Manage your Tyler AI dashboard preferences</p>
      </div>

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
                      When you click "Reply" on an email, it will open in this client.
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
