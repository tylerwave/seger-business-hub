import { useState } from "react";
import {
  useListContacts,
  useDeleteContact,
  useGetProfile,
  getListContactsQueryKey,
  getGetDashboardSummaryQueryKey,
  type Contact,
} from "@workspace/api-client-react";
import { profileToClient, openExternalMail } from "@/lib/externalMail";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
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
import { Search, Phone, Mail, Building, MapPin, UserPlus, Trash2, Globe, Image as ImageIcon, Pencil, Smartphone, Printer } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import QuickAddDialogs, { type QuickAddKind } from "@/components/layout/QuickAddDialogs";
import { ContactFormDialog } from "@/components/layout/QuickAddDialogs";

export default function Contacts() {
  const [search, setSearch] = useState("");
  const { data: contacts, isLoading } = useListContacts({ search });
  const { data: profile } = useGetProfile();
  const deleteMutation = useDeleteContact();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [pendingDelete, setPendingDelete] = useState<{ id: number; name: string } | null>(null);
  const [quickAdd, setQuickAdd] = useState<QuickAddKind>(null);
  const [cardPreview, setCardPreview] = useState<{ url: string; name: string } | null>(null);
  const [editingContact, setEditingContact] = useState<Contact | null>(null);

  const handleDelete = () => {
    if (!pendingDelete) return;
    const { id, name } = pendingDelete;
    deleteMutation.mutate(
      { id },
      {
        onSuccess: () => {
          toast({
            title: "Moved to Recycle Bin",
            description: `${name} can be restored from Recycle Bin.`,
          });
          queryClient.invalidateQueries({ queryKey: getListContactsQueryKey({ search }) });
          queryClient.invalidateQueries({ queryKey: getGetDashboardSummaryQueryKey() });
          setPendingDelete(null);
        },
        onError: () => {
          toast({
            title: "Couldn't delete contact",
            description: "Please try again.",
            variant: "destructive",
          });
        },
      },
    );
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-10">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-3xl font-bold tracking-tight">Contacts</h2>
          <p className="text-muted-foreground mt-1">Directory of clients and partners</p>
        </div>

        <div className="flex items-center gap-4 w-full sm:w-auto">
          <div className="relative flex-1 sm:w-64">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search contacts..."
              className="pl-9"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <Button onClick={() => setQuickAdd("contact")} data-testid="contacts-add">
            <UserPlus className="w-4 h-4 mr-2" />
            Add
          </Button>
        </div>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <Skeleton key={i} className="h-40 w-full" />
          ))}
        </div>
      ) : contacts?.length === 0 ? (
        <div className="py-24 text-center border rounded-2xl bg-card">
          <Users className="w-12 h-12 mx-auto text-muted-foreground mb-4 opacity-20" />
          <h3 className="text-lg font-medium text-foreground">No contacts found</h3>
          <p className="text-muted-foreground mt-1">
            Try adjusting your search or add a new contact.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {contacts?.map((contact) => (
            <Card key={contact.id} className="hover:border-primary/50 transition-colors group">
              <CardContent className="p-6">
                <div className="flex items-start gap-4">
                  <div className="w-12 h-12 rounded-full bg-primary/10 text-primary flex items-center justify-center font-semibold text-lg shrink-0">
                    {contact.name.charAt(0)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className="font-semibold text-lg truncate">{contact.name}</h3>
                    {contact.title && (
                      <div className="text-sm text-muted-foreground truncate">
                        {contact.title}
                      </div>
                    )}
                    {contact.company && (
                      <div className="flex items-center gap-1.5 text-sm text-muted-foreground mt-1">
                        <Building className="w-3.5 h-3.5" />
                        <span className="truncate">{contact.company}</span>
                      </div>
                    )}
                  </div>
                  <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="text-muted-foreground hover:text-primary"
                      onClick={() => setEditingContact(contact)}
                      aria-label={`Edit ${contact.name}`}
                      data-testid={`contact-edit-${contact.id}`}
                    >
                      <Pencil className="w-4 h-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="text-muted-foreground hover:text-destructive"
                      onClick={() => setPendingDelete({ id: contact.id, name: contact.name })}
                      aria-label={`Delete ${contact.name}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </div>

                <div className="mt-6 space-y-2.5">
                  {contact.phone && (
                    <a
                      href={`tel:${contact.phone}`}
                      className="flex items-center gap-2.5 text-sm text-foreground/80 hover:text-primary transition-colors group"
                    >
                      <div className="p-1.5 bg-muted rounded-md group-hover:bg-primary/10 transition-colors">
                        <Phone className="w-3.5 h-3.5" />
                      </div>
                      {contact.phone}
                    </a>
                  )}
                  {contact.cell && (
                    <a
                      href={`tel:${contact.cell}`}
                      className="flex items-center gap-2.5 text-sm text-foreground/80 hover:text-primary transition-colors group"
                    >
                      <div className="p-1.5 bg-muted rounded-md group-hover:bg-primary/10 transition-colors">
                        <Smartphone className="w-3.5 h-3.5" />
                      </div>
                      <span className="truncate">{contact.cell}<span className="text-muted-foreground"> · cell</span></span>
                    </a>
                  )}
                  {contact.fax && (
                    <div className="flex items-center gap-2.5 text-sm text-foreground/80">
                      <div className="p-1.5 bg-muted rounded-md">
                        <Printer className="w-3.5 h-3.5" />
                      </div>
                      <span className="truncate">{contact.fax}<span className="text-muted-foreground"> · fax</span></span>
                    </div>
                  )}
                  {contact.email && (
                    <button
                      type="button"
                      onClick={() => {
                        const client = profileToClient(profile?.defaultEmailClient);
                        openExternalMail(client, { to: contact.email! });
                      }}
                      className="flex items-center gap-2.5 text-sm text-foreground/80 hover:text-primary transition-colors group w-full text-left"
                    >
                      <div className="p-1.5 bg-muted rounded-md group-hover:bg-primary/10 transition-colors">
                        <Mail className="w-3.5 h-3.5" />
                      </div>
                      <span className="truncate">{contact.email}</span>
                    </button>
                  )}
                  {contact.address && (
                    <div className="flex items-center gap-2.5 text-sm text-foreground/80">
                      <div className="p-1.5 bg-muted rounded-md">
                        <MapPin className="w-3.5 h-3.5" />
                      </div>
                      <span className="truncate">{contact.address}</span>
                    </div>
                  )}
                  {contact.website && (
                    <a
                      href={
                        contact.website.startsWith("http")
                          ? contact.website
                          : `https://${contact.website}`
                      }
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-2.5 text-sm text-foreground/80 hover:text-primary transition-colors group"
                    >
                      <div className="p-1.5 bg-muted rounded-md group-hover:bg-primary/10 transition-colors">
                        <Globe className="w-3.5 h-3.5" />
                      </div>
                      <span className="truncate">{contact.website}</span>
                    </a>
                  )}
                  {contact.businessCardUrl && (
                    <button
                      type="button"
                      onClick={() =>
                        setCardPreview({
                          url: `/api/storage${contact.businessCardUrl}`,
                          name: contact.name,
                        })
                      }
                      className="flex items-center gap-2.5 text-sm text-foreground/80 hover:text-primary transition-colors group w-full text-left"
                    >
                      <div className="p-1.5 bg-muted rounded-md group-hover:bg-primary/10 transition-colors">
                        <ImageIcon className="w-3.5 h-3.5" />
                      </div>
                      <span className="truncate">View business card</span>
                    </button>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <AlertDialog open={!!pendingDelete} onOpenChange={(o) => !o && setPendingDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Move contact to Recycle Bin?</AlertDialogTitle>
            <AlertDialogDescription>
              {pendingDelete?.name} will be hidden from this list. You can restore them anytime
              from the Recycle Bin.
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

      <QuickAddDialogs open={quickAdd} onClose={() => setQuickAdd(null)} />

      <ContactFormDialog
        open={!!editingContact}
        onClose={() => setEditingContact(null)}
        contact={editingContact}
      />

      <AlertDialog
        open={!!cardPreview}
        onOpenChange={(o) => !o && setCardPreview(null)}
      >
        <AlertDialogContent className="max-w-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle>Business card · {cardPreview?.name}</AlertDialogTitle>
            <AlertDialogDescription>
              Scanned business card uploaded for this contact.
            </AlertDialogDescription>
          </AlertDialogHeader>
          {cardPreview && (
            <div className="flex justify-center">
              <img
                src={cardPreview.url}
                alt={`Business card for ${cardPreview.name}`}
                className="max-h-[70vh] w-auto rounded border"
              />
            </div>
          )}
          <AlertDialogFooter>
            <AlertDialogCancel>Close</AlertDialogCancel>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function Users({ className }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
      <path d="M16 3.13a4 4 0 0 1 0 7.75" />
    </svg>
  );
}
