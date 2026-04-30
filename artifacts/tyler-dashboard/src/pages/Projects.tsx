import { useState, useRef, useEffect } from "react";
import {
  useGetProjectFolderTree,
  useListNotes,
  useGetNote,
  useUpdateNote,
  useDeleteNote,
  useDeleteProjectFolder,
  useCreateProjectFolder,
  useCreateNote,
  getGetProjectFolderTreeQueryKey,
  getListNotesQueryKey,
  getGetDashboardSummaryQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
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
import { Folder, FileText, ChevronRight, Save, Trash2, Plus, FolderPlus } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

type PendingDelete =
  | { kind: "folder"; id: number; name: string }
  | { kind: "note"; id: number; folderId: number | undefined; title: string };

export default function Projects() {
  const { data: tree, isLoading: loadingTree } = useGetProjectFolderTree();
  const [selectedFolderId, setSelectedFolderId] = useState<number | undefined>();
  const [selectedNoteId, setSelectedNoteId] = useState<number | undefined>();

  const { data: notes, isLoading: loadingNotes } = useListNotes({ folderId: selectedFolderId });
  const { data: note, isLoading: loadingNote } = useGetNote(selectedNoteId || 0, {
    query: { enabled: !!selectedNoteId, queryKey: ["note", selectedNoteId] as const },
  });

  const deleteFolderMutation = useDeleteProjectFolder();
  const deleteNoteMutation = useDeleteNote();
  const createFolderMutation = useCreateProjectFolder();
  const createNoteMutation = useCreateNote();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const handleCreateFolder = () => {
    createFolderMutation.mutate(
      { data: { name: "New Project" } },
      {
        onSuccess: (folder) => {
          queryClient.invalidateQueries({ queryKey: getGetProjectFolderTreeQueryKey() });
          queryClient.invalidateQueries({ queryKey: getGetDashboardSummaryQueryKey() });
          setSelectedFolderId(folder.id);
          // Immediately create a starter note inside the new project so the editor opens.
          createNoteMutation.mutate(
            {
              data: {
                folderId: folder.id,
                title: "Untitled Note",
                content: "",
              },
            },
            {
              onSuccess: (newNote) => {
                queryClient.invalidateQueries({
                  queryKey: getListNotesQueryKey({ folderId: folder.id }),
                });
                queryClient.invalidateQueries({ queryKey: getListNotesQueryKey() });
                queryClient.invalidateQueries({ queryKey: getGetDashboardSummaryQueryKey() });
                setSelectedNoteId(newNote.id);
              },
              onError: () => {
                toast({
                  title: "Project created, but couldn't add a note",
                  description: "Click 'New Note' to add one manually.",
                  variant: "destructive",
                });
              },
            },
          );
        },
        onError: () => {
          toast({
            title: "Couldn't create project",
            description: "Please try again.",
            variant: "destructive",
          });
        },
      },
    );
  };

  const handleCreateNote = () => {
    createNoteMutation.mutate(
      {
        data: {
          folderId: selectedFolderId ?? null,
          title: "Untitled Note",
          content: "",
        },
      },
      {
        onSuccess: (newNote) => {
          queryClient.invalidateQueries({
            queryKey: getListNotesQueryKey({ folderId: selectedFolderId }),
          });
          queryClient.invalidateQueries({ queryKey: getListNotesQueryKey() });
          queryClient.invalidateQueries({ queryKey: getGetDashboardSummaryQueryKey() });
          setSelectedNoteId(newNote.id);
        },
        onError: () => {
          toast({
            title: "Couldn't create note",
            description: "Please try again.",
            variant: "destructive",
          });
        },
      },
    );
  };

  const [pendingDelete, setPendingDelete] = useState<PendingDelete | null>(null);
  const isDeleting = deleteFolderMutation.isPending || deleteNoteMutation.isPending;

  const handleDelete = () => {
    if (!pendingDelete) return;
    if (pendingDelete.kind === "folder") {
      const { id, name } = pendingDelete;
      deleteFolderMutation.mutate(
        { id },
        {
          onSuccess: () => {
            toast({
              title: "Folder moved to Recycle Bin",
              description: `"${name}" and everything inside it can be restored from Recycle Bin.`,
            });
            queryClient.invalidateQueries({ queryKey: getGetProjectFolderTreeQueryKey() });
            queryClient.invalidateQueries({ queryKey: getListNotesQueryKey({ folderId: id }) });
            queryClient.invalidateQueries({ queryKey: getListNotesQueryKey() });
            queryClient.invalidateQueries({ queryKey: getGetDashboardSummaryQueryKey() });
            if (selectedFolderId === id) {
              setSelectedFolderId(undefined);
              setSelectedNoteId(undefined);
            }
            setPendingDelete(null);
          },
          onError: () => {
            toast({
              title: "Couldn't delete folder",
              description: "Please try again.",
              variant: "destructive",
            });
          },
        },
      );
    } else {
      const { id, folderId, title } = pendingDelete;
      deleteNoteMutation.mutate(
        { id },
        {
          onSuccess: () => {
            toast({
              title: "Note moved to Recycle Bin",
              description: `"${title}" can be restored from Recycle Bin.`,
            });
            queryClient.invalidateQueries({ queryKey: getListNotesQueryKey({ folderId }) });
            queryClient.invalidateQueries({ queryKey: getListNotesQueryKey() });
            queryClient.invalidateQueries({ queryKey: getGetDashboardSummaryQueryKey() });
            if (selectedNoteId === id) setSelectedNoteId(undefined);
            setPendingDelete(null);
          },
          onError: () => {
            toast({
              title: "Couldn't delete note",
              description: "Please try again.",
              variant: "destructive",
            });
          },
        },
      );
    }
  };

  return (
    <div className="h-[calc(100vh-6rem)] flex flex-col md:flex-row gap-6 pb-6">
      {/* Folders */}
      <Card className="w-full md:w-64 flex flex-col overflow-hidden shrink-0 border-r-0 md:border-r rounded-none md:rounded-xl bg-card/50">
        <div className="p-4 border-b font-medium flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Folder className="w-4 h-4 text-primary" /> Folders
          </div>
          <Button
            size="sm"
            variant="ghost"
            className="h-7 px-2 text-xs"
            onClick={handleCreateFolder}
            disabled={createFolderMutation.isPending}
            data-testid="button-new-project"
            aria-label="New project folder"
          >
            <FolderPlus className="w-3.5 h-3.5 mr-1" />
            New Project
          </Button>
        </div>
        <div className="flex-1 overflow-y-auto p-2">
          {loadingTree ? (
            <Skeleton className="h-40 w-full m-2" />
          ) : (
            <div className="space-y-1">
              <div
                className={`flex items-center gap-2 px-3 py-2 rounded-md text-sm cursor-pointer transition-colors ${!selectedFolderId ? "bg-primary/10 text-primary font-medium" : "hover:bg-muted"}`}
                onClick={() => {
                  setSelectedFolderId(undefined);
                  setSelectedNoteId(undefined);
                }}
              >
                <Folder className="w-4 h-4" /> All Projects
              </div>
              {tree?.map((node) => (
                <div
                  key={node.id}
                  className={`group flex items-center gap-2 px-3 py-2 rounded-md text-sm cursor-pointer transition-colors ${selectedFolderId === node.id ? "bg-primary/10 text-primary font-medium" : "hover:bg-muted"}`}
                  onClick={() => {
                    setSelectedFolderId(node.id);
                    setSelectedNoteId(undefined);
                  }}
                >
                  <ChevronRight className="w-3 h-3 text-muted-foreground" />
                  <Folder className="w-4 h-4 text-muted-foreground" />
                  <span className="truncate flex-1">{node.name}</span>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-6 w-6 text-muted-foreground hover:text-destructive opacity-0 group-hover:opacity-100 transition-opacity"
                    onClick={(e) => {
                      e.stopPropagation();
                      setPendingDelete({ kind: "folder", id: node.id, name: node.name });
                    }}
                    aria-label={`Delete folder ${node.name}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </Button>
                </div>
              ))}
            </div>
          )}
        </div>
      </Card>

      {/* Notes List */}
      <Card className="w-full md:w-80 flex flex-col overflow-hidden shrink-0 rounded-none md:rounded-xl">
        <div className="p-4 border-b space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-medium text-muted-foreground">
              {selectedFolderId
                ? tree?.find((n) => n.id === selectedFolderId)?.name ?? "Notes"
                : "All Notes"}
            </span>
            <Button
              size="sm"
              variant="ghost"
              className="h-7 px-2 text-xs"
              onClick={handleCreateNote}
              disabled={createNoteMutation.isPending}
              data-testid="button-new-note"
              aria-label="New note"
            >
              <Plus className="w-3.5 h-3.5 mr-1" />
              New Note
            </Button>
          </div>
          <Input placeholder="Search notes..." className="h-8 bg-muted/50" />
        </div>
        <div className="flex-1 overflow-y-auto divide-y">
          {loadingNotes ? (
            <Skeleton className="h-40 w-full m-2" />
          ) : notes?.length === 0 ? (
            <div className="p-8 text-center text-muted-foreground text-sm">No notes here.</div>
          ) : (
            notes?.map((n) => (
              <div
                key={n.id}
                className={`group p-4 cursor-pointer transition-colors flex items-start gap-2 ${selectedNoteId === n.id ? "bg-primary/5 border-l-2 border-l-primary" : "hover:bg-muted/50 border-l-2 border-l-transparent"}`}
                onClick={() => setSelectedNoteId(n.id)}
              >
                <div className="flex-1 min-w-0">
                  <h4
                    className={`font-medium truncate text-sm ${selectedNoteId === n.id ? "text-primary" : ""}`}
                  >
                    {n.title || "Untitled Note"}
                  </h4>
                  <p className="text-xs text-muted-foreground mt-1 truncate">
                    {n.content.replace(/<[^>]*>?/gm, "")}
                  </p>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7 text-muted-foreground hover:text-destructive opacity-0 group-hover:opacity-100 transition-opacity shrink-0"
                  onClick={(e) => {
                    e.stopPropagation();
                    setPendingDelete({
                      kind: "note",
                      id: n.id,
                      folderId: selectedFolderId,
                      title: n.title || "Untitled Note",
                    });
                  }}
                  aria-label="Delete note"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </Button>
              </div>
            ))
          )}
        </div>
      </Card>

      {/* Editor */}
      <Card className="flex-1 flex flex-col overflow-hidden rounded-none md:rounded-xl">
        {!selectedNoteId ? (
          <div className="flex-1 flex items-center justify-center text-muted-foreground">
            <div className="text-center">
              <FileText className="w-12 h-12 mx-auto mb-4 opacity-20" />
              <p>Select a note to view or edit</p>
            </div>
          </div>
        ) : loadingNote ? (
          <div className="p-8 space-y-4">
            <Skeleton className="h-8 w-1/3" />
            <Skeleton className="h-64 w-full" />
          </div>
        ) : note ? (
          <Editor
            note={note}
            onDelete={() =>
              setPendingDelete({
                kind: "note",
                id: note.id,
                folderId: selectedFolderId,
                title: note.title || "Untitled Note",
              })
            }
          />
        ) : null}
      </Card>

      <AlertDialog open={!!pendingDelete} onOpenChange={(o) => !o && setPendingDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {pendingDelete?.kind === "folder"
                ? "Move folder to Recycle Bin?"
                : "Move note to Recycle Bin?"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {pendingDelete?.kind === "folder"
                ? `"${pendingDelete.name}" — along with every sub-folder and note inside it — will be moved to the Recycle Bin. You can restore them from there.`
                : pendingDelete
                  ? `"${pendingDelete.title}" will be hidden. You can restore it from the Recycle Bin.`
                  : ""}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                handleDelete();
              }}
              disabled={isDeleting}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {isDeleting ? "Deleting…" : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function Editor({ note, onDelete }: { note: any; onDelete: () => void }) {
  const updateMutation = useUpdateNote();
  const [title, setTitle] = useState(note.title);
  const [content, setContent] = useState(note.content);
  const [isSaving, setIsSaving] = useState(false);

  const timeoutRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    setTitle(note.title);
    setContent(note.content);
  }, [note.id]);

  const handleSave = (newTitle: string, newContent: string) => {
    setIsSaving(true);
    if (timeoutRef.current) clearTimeout(timeoutRef.current);

    timeoutRef.current = setTimeout(() => {
      updateMutation.mutate(
        { id: note.id, data: { title: newTitle, content: newContent } },
        {
          onSuccess: () => setIsSaving(false),
          onError: () => setIsSaving(false),
        },
      );
    }, 1500);
  };

  return (
    <div className="flex flex-col h-full">
      <div className="p-4 border-b flex items-center justify-between bg-muted/20">
        <div className="flex items-center gap-4 flex-1 min-w-0">
          <Input
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              handleSave(e.target.value, content);
            }}
            className="text-lg font-semibold border-none bg-transparent hover:bg-white/50 focus-visible:ring-1 h-auto py-1 px-2 -ml-2 w-[300px]"
          />
        </div>
        <div className="text-xs text-muted-foreground flex items-center gap-3">
          {isSaving ? (
            <span className="animate-pulse">Saving...</span>
          ) : (
            <span className="flex items-center gap-1">
              <Save className="w-3 h-3" /> Saved
            </span>
          )}
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 text-muted-foreground hover:text-destructive"
            onClick={onDelete}
            aria-label="Delete this note"
          >
            <Trash2 className="w-4 h-4" />
          </Button>
        </div>
      </div>
      <div className="flex-1 p-6 overflow-y-auto">
        <textarea
          value={content}
          onChange={(e) => {
            setContent(e.target.value);
            handleSave(title, e.target.value);
          }}
          className="w-full h-full min-h-[500px] resize-none outline-none bg-transparent text-base leading-relaxed"
          placeholder="Start writing..."
        />
      </div>
    </div>
  );
}
