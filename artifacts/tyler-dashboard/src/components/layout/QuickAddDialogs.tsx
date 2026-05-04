import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import {
  useCreateCalendarEvent,
  useCreateContact,
  useUpdateContact,
  useCreateCallLog,
  useCreateNote,
  useGetProjectFolderTree,
  getListCalendarEventsQueryKey,
  getListUpcomingEventsQueryKey,
  getListContactsQueryKey,
  getListCallLogsQueryKey,
  getListNotesQueryKey,
  getGetDashboardSummaryQueryKey,
  type Contact,
} from "@workspace/api-client-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";

export type QuickAddKind = "event" | "contact" | "call" | "note" | null;

export default function QuickAddDialogs({
  open,
  onClose,
}: {
  open: QuickAddKind;
  onClose: () => void;
}) {
  return (
    <>
      <NewEventDialog open={open === "event"} onClose={onClose} />
      <ContactFormDialog open={open === "contact"} onClose={onClose} />
      <NewCallDialog open={open === "call"} onClose={onClose} />
      <NewNoteDialog open={open === "note"} onClose={onClose} />
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Helpers                                                            */
/* ------------------------------------------------------------------ */

function toLocalInputValue(d: Date): string {
  // yyyy-MM-ddTHH:mm in local time, what <input type="datetime-local"> wants.
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/* ------------------------------------------------------------------ */
/* New Event                                                          */
/* ------------------------------------------------------------------ */

function NewEventDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const create = useCreateCalendarEvent();

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [location, setLocationField] = useState("");
  const [startsAt, setStartsAt] = useState("");
  const [endsAt, setEndsAt] = useState("");

  useEffect(() => {
    if (open) {
      const now = new Date();
      now.setMinutes(0, 0, 0);
      now.setHours(now.getHours() + 1);
      const later = new Date(now);
      later.setHours(later.getHours() + 1);
      setTitle("");
      setDescription("");
      setLocationField("");
      setStartsAt(toLocalInputValue(now));
      setEndsAt(toLocalInputValue(later));
    }
  }, [open]);

  const canSubmit =
    title.trim().length > 0 && startsAt.length > 0 && endsAt.length > 0 && !create.isPending;

  const handleSubmit = () => {
    create.mutate(
      {
        data: {
          title: title.trim(),
          description: description.trim() || null,
          location: location.trim() || null,
          startsAt: new Date(startsAt).toISOString(),
          endsAt: new Date(endsAt).toISOString(),
          allDay: false,
        },
      },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListCalendarEventsQueryKey() });
          queryClient.invalidateQueries({ queryKey: getListUpcomingEventsQueryKey() });
          queryClient.invalidateQueries({ queryKey: getGetDashboardSummaryQueryKey() });
          toast({
            title: "Event added",
            description: "The new event was added to your calendar.",
          });
          onClose();
          setLocation("/calendar");
        },
        onError: () => {
          toast({
            title: "Couldn't add event",
            description: "Please try again.",
            variant: "destructive",
          });
        },
      },
    );
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>New Event</DialogTitle>
          <DialogDescription>
            Add an appointment to your calendar. It will also push to Google Calendar.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1">
            <Label htmlFor="event-title">Title</Label>
            <Input
              id="event-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Lunch with Maria"
              autoFocus
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label htmlFor="event-start">Starts</Label>
              <Input
                id="event-start"
                type="datetime-local"
                value={startsAt}
                onChange={(e) => setStartsAt(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="event-end">Ends</Label>
              <Input
                id="event-end"
                type="datetime-local"
                value={endsAt}
                onChange={(e) => setEndsAt(e.target.value)}
              />
            </div>
          </div>
          <div className="space-y-1">
            <Label htmlFor="event-location">Location (optional)</Label>
            <Input
              id="event-location"
              value={location}
              onChange={(e) => setLocationField(e.target.value)}
              placeholder="e.g. Zoom or 123 Main St."
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="event-description">Notes (optional)</Label>
            <Textarea
              id="event-description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Agenda, link, etc."
              rows={3}
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={create.isPending}>
            Cancel
          </Button>
          <Button onClick={handleSubmit} disabled={!canSubmit}>
            {create.isPending ? "Adding…" : "Add Event"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* ------------------------------------------------------------------ */
/* New Contact                                                        */
/* ------------------------------------------------------------------ */

export function ContactFormDialog({
  open,
  onClose,
  contact,
}: {
  open: boolean;
  onClose: () => void;
  contact?: Contact | null;
}) {
  const isEdit = !!contact;
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const create = useCreateContact();
  const update = useUpdateContact();

  const [name, setName] = useState("");
  const [title, setTitle] = useState("");
  const [company, setCompany] = useState("");
  const [address, setAddress] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [cell, setCell] = useState("");
  const [fax, setFax] = useState("");
  const [website, setWebsite] = useState("");
  const [notes, setNotes] = useState("");
  const [businessCardUrl, setBusinessCardUrl] = useState<string | null>(null);
  const [uploadingCard, setUploadingCard] = useState(false);

  useEffect(() => {
    if (open) {
      setName(contact?.name ?? "");
      setTitle(contact?.title ?? "");
      setCompany(contact?.company ?? "");
      setAddress(contact?.address ?? "");
      setEmail(contact?.email ?? "");
      setPhone(contact?.phone ?? "");
      setCell(contact?.cell ?? "");
      setFax(contact?.fax ?? "");
      setWebsite(contact?.website ?? "");
      setNotes(contact?.notes ?? "");
      setBusinessCardUrl(contact?.businessCardUrl ?? null);
      setUploadingCard(false);
    }
  }, [open, contact]);

  const handleCardUpload = async (file: File) => {
    if (!file.type.startsWith("image/")) {
      toast({
        title: "Image required",
        description: "Please choose a JPG, PNG, or other image file.",
        variant: "destructive",
      });
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      toast({
        title: "File too large",
        description: "Business card images must be under 10 MB.",
        variant: "destructive",
      });
      return;
    }

    setUploadingCard(true);
    try {
      const reqRes = await fetch("/api/storage/uploads/request-url", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: file.name,
          size: file.size,
          contentType: file.type,
        }),
      });
      if (!reqRes.ok) throw new Error("request-url failed");
      const { uploadURL, objectPath } = (await reqRes.json()) as {
        uploadURL: string;
        objectPath: string;
      };

      const putRes = await fetch(uploadURL, {
        method: "PUT",
        headers: { "Content-Type": file.type },
        body: file,
      });
      if (!putRes.ok) throw new Error("upload failed");

      setBusinessCardUrl(objectPath);
    } catch {
      toast({
        title: "Upload failed",
        description: "Couldn't upload the business card. Try again.",
        variant: "destructive",
      });
    } finally {
      setUploadingCard(false);
    }
  };

  const isPending = create.isPending || update.isPending;
  const canSubmit = name.trim().length > 0 && !isPending && !uploadingCard;

  const handleSubmit = () => {
    const data = {
      name: name.trim(),
      title: title.trim() || null,
      company: company.trim() || null,
      address: address.trim() || null,
      email: email.trim() || null,
      phone: phone.trim() || null,
      cell: cell.trim() || null,
      fax: fax.trim() || null,
      website: website.trim() || null,
      businessCardUrl: businessCardUrl,
      notes: notes.trim() || null,
    };

    const onSuccess = () => {
      queryClient.invalidateQueries({ queryKey: getListContactsQueryKey() });
      queryClient.invalidateQueries({ queryKey: getGetDashboardSummaryQueryKey() });
      toast({
        title: isEdit ? "Contact updated" : "Contact added",
        description: isEdit
          ? `"${name.trim()}" was updated.`
          : `"${name.trim()}" was added to your contacts.`,
      });
      onClose();
      if (!isEdit) setLocation("/contacts");
    };
    const onError = () => {
      toast({
        title: isEdit ? "Couldn't update contact" : "Couldn't add contact",
        description: "Please try again.",
        variant: "destructive",
      });
    };

    if (isEdit && contact) {
      update.mutate({ id: contact.id, data }, { onSuccess, onError });
    } else {
      create.mutate({ data }, { onSuccess, onError });
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{isEdit ? "Edit Contact" : "New Contact"}</DialogTitle>
          <DialogDescription>
            {isEdit ? "Update this contact's details." : "Save someone to your CRM."}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1">
            <Label htmlFor="contact-name">Name</Label>
            <Input
              id="contact-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Maria Lopez"
              autoFocus
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="contact-title">Title (optional)</Label>
            <Input
              id="contact-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Director of Operations"
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="contact-company">Company (optional)</Label>
            <Input
              id="contact-company"
              value={company}
              onChange={(e) => setCompany(e.target.value)}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="contact-address">Address (optional)</Label>
            <Input
              id="contact-address"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="123 Main St, City, ST 12345"
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="contact-email">Email address (optional)</Label>
            <Input
              id="contact-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-1">
              <Label htmlFor="contact-phone">Phone (optional)</Label>
              <Input
                id="contact-phone"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="contact-cell">Cell (optional)</Label>
              <Input
                id="contact-cell"
                value={cell}
                onChange={(e) => setCell(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="contact-fax">Fax (optional)</Label>
              <Input
                id="contact-fax"
                value={fax}
                onChange={(e) => setFax(e.target.value)}
              />
            </div>
          </div>
          <div className="space-y-1">
            <Label htmlFor="contact-website">Website (optional)</Label>
            <Input
              id="contact-website"
              type="url"
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
              placeholder="https://example.com"
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="contact-card">Business card (optional)</Label>
            {businessCardUrl ? (
              <div className="flex items-center gap-3 rounded-md border p-2">
                <img
                  src={`/api/storage${businessCardUrl}`}
                  alt="Business card preview"
                  className="h-16 w-24 object-cover rounded border"
                />
                <div className="flex-1 text-sm text-muted-foreground">
                  Uploaded.
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setBusinessCardUrl(null)}
                >
                  Remove
                </Button>
              </div>
            ) : (
              <Input
                id="contact-card"
                type="file"
                accept="image/*"
                disabled={uploadingCard}
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void handleCardUpload(f);
                  e.target.value = "";
                }}
              />
            )}
            {uploadingCard && (
              <p className="text-xs text-muted-foreground">Uploading…</p>
            )}
          </div>
          <div className="space-y-1">
            <Label htmlFor="contact-notes">Notes (optional)</Label>
            <Textarea
              id="contact-notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={3}
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={isPending || uploadingCard}>
            Cancel
          </Button>
          <Button onClick={handleSubmit} disabled={!canSubmit}>
            {isPending
              ? "Saving…"
              : isEdit
                ? "Save Changes"
                : "Save Contact"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* ------------------------------------------------------------------ */
/* Log Call                                                           */
/* ------------------------------------------------------------------ */

function NewCallDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const create = useCreateCallLog();

  const [contactName, setContactName] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [direction, setDirection] = useState<"incoming" | "outgoing" | "missed">("outgoing");
  const [status, setStatus] = useState<"completed" | "missed" | "voicemail" | "scheduled">(
    "completed",
  );
  const [durationMin, setDurationMin] = useState<string>("0");
  const [notes, setNotes] = useState("");
  const [occurredAt, setOccurredAt] = useState("");

  useEffect(() => {
    if (open) {
      setContactName("");
      setPhoneNumber("");
      setDirection("outgoing");
      setStatus("completed");
      setDurationMin("0");
      setNotes("");
      setOccurredAt(toLocalInputValue(new Date()));
    }
  }, [open]);

  const canSubmit =
    contactName.trim().length > 0 &&
    phoneNumber.trim().length > 0 &&
    occurredAt.length > 0 &&
    !create.isPending;

  const handleSubmit = () => {
    const minutes = Math.max(0, parseInt(durationMin, 10) || 0);
    create.mutate(
      {
        data: {
          contactName: contactName.trim(),
          phoneNumber: phoneNumber.trim(),
          direction,
          status,
          durationSeconds: minutes * 60,
          notes: notes.trim() || null,
          followUpRequired: false,
          occurredAt: new Date(occurredAt).toISOString(),
        },
      },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListCallLogsQueryKey() });
          queryClient.invalidateQueries({ queryKey: getGetDashboardSummaryQueryKey() });
          toast({
            title: "Call logged",
            description: `Call with "${contactName.trim()}" was saved.`,
          });
          onClose();
          setLocation("/calls");
        },
        onError: () => {
          toast({
            title: "Couldn't log call",
            description: "Please try again.",
            variant: "destructive",
          });
        },
      },
    );
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Log a Call</DialogTitle>
          <DialogDescription>
            Record a phone conversation so it's tied to your contact history.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label htmlFor="call-name">Who you spoke with</Label>
              <Input
                id="call-name"
                value={contactName}
                onChange={(e) => setContactName(e.target.value)}
                autoFocus
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="call-phone">Phone number</Label>
              <Input
                id="call-phone"
                value={phoneNumber}
                onChange={(e) => setPhoneNumber(e.target.value)}
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label htmlFor="call-direction">Direction</Label>
              <Select
                value={direction}
                onValueChange={(v) => setDirection(v as typeof direction)}
              >
                <SelectTrigger id="call-direction">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="outgoing">Outgoing</SelectItem>
                  <SelectItem value="incoming">Incoming</SelectItem>
                  <SelectItem value="missed">Missed</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label htmlFor="call-status">Status</Label>
              <Select value={status} onValueChange={(v) => setStatus(v as typeof status)}>
                <SelectTrigger id="call-status">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="completed">Completed</SelectItem>
                  <SelectItem value="missed">Missed</SelectItem>
                  <SelectItem value="voicemail">Voicemail</SelectItem>
                  <SelectItem value="scheduled">Scheduled</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label htmlFor="call-when">When</Label>
              <Input
                id="call-when"
                type="datetime-local"
                value={occurredAt}
                onChange={(e) => setOccurredAt(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="call-duration">Duration (minutes)</Label>
              <Input
                id="call-duration"
                type="number"
                min={0}
                value={durationMin}
                onChange={(e) => setDurationMin(e.target.value)}
              />
            </div>
          </div>
          <div className="space-y-1">
            <Label htmlFor="call-notes">Notes (optional)</Label>
            <Textarea
              id="call-notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={3}
              placeholder="What was discussed, follow-ups, etc."
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={create.isPending}>
            Cancel
          </Button>
          <Button onClick={handleSubmit} disabled={!canSubmit}>
            {create.isPending ? "Saving…" : "Save Call"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* ------------------------------------------------------------------ */
/* New Note                                                           */
/* ------------------------------------------------------------------ */

function NewNoteDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const create = useCreateNote();
  const { data: tree } = useGetProjectFolderTree({
    query: { enabled: open, queryKey: ["projectFolderTreeQuickAdd"] as const },
  });

  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [folderId, setFolderId] = useState<string>("none");

  useEffect(() => {
    if (open) {
      setTitle("");
      setContent("");
      setFolderId("none");
    }
  }, [open]);

  const canSubmit = title.trim().length > 0 && !create.isPending;

  const handleSubmit = () => {
    const fid = folderId === "none" ? null : Number(folderId);
    create.mutate(
      {
        data: {
          folderId: fid,
          title: title.trim(),
          content,
        },
      },
      {
        onSuccess: (note) => {
          queryClient.invalidateQueries({ queryKey: getListNotesQueryKey() });
          queryClient.invalidateQueries({ queryKey: getGetDashboardSummaryQueryKey() });
          toast({
            title: "Note saved",
            description: `"${note.title}" was added to your notes.`,
          });
          onClose();
          setLocation("/projects");
        },
        onError: () => {
          toast({
            title: "Couldn't save note",
            description: "Please try again.",
            variant: "destructive",
          });
        },
      },
    );
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>New Note</DialogTitle>
          <DialogDescription>
            Jot something down — file it under a project or leave it unfiled.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1">
            <Label htmlFor="note-title">Title</Label>
            <Input
              id="note-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Follow-up ideas"
              autoFocus
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="note-folder">Project</Label>
            <Select value={folderId} onValueChange={setFolderId}>
              <SelectTrigger id="note-folder">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">— Unfiled —</SelectItem>
                {tree?.map((n) => (
                  <SelectItem key={n.id} value={String(n.id)}>
                    {n.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label htmlFor="note-content">Content (optional)</Label>
            <Textarea
              id="note-content"
              value={content}
              onChange={(e) => setContent(e.target.value)}
              rows={5}
              placeholder="Start writing…"
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={create.isPending}>
            Cancel
          </Button>
          <Button onClick={handleSubmit} disabled={!canSubmit}>
            {create.isPending ? "Saving…" : "Save Note"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
