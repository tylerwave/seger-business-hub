import { useState, useRef, useEffect } from "react";
import { useGetProjectFolderTree, useListNotes, useGetNote, useUpdateNote } from "@workspace/api-client-react";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Folder, FileText, ChevronRight, Save } from "lucide-react";

export default function Projects() {
  const { data: tree, isLoading: loadingTree } = useGetProjectFolderTree();
  const [selectedFolderId, setSelectedFolderId] = useState<number | undefined>();
  const [selectedNoteId, setSelectedNoteId] = useState<number | undefined>();

  const { data: notes, isLoading: loadingNotes } = useListNotes({ folderId: selectedFolderId });
  const { data: note, isLoading: loadingNote } = useGetNote(selectedNoteId || 0, {
    query: { enabled: !!selectedNoteId, queryKey: ["note", selectedNoteId] as const },
  });

  return (
    <div className="h-[calc(100vh-6rem)] flex flex-col md:flex-row gap-6 pb-6">
      {/* Folders */}
      <Card className="w-full md:w-64 flex flex-col overflow-hidden shrink-0 border-r-0 md:border-r rounded-none md:rounded-xl bg-card/50">
        <div className="p-4 border-b font-medium flex items-center gap-2">
          <Folder className="w-4 h-4 text-primary" /> Folders
        </div>
        <div className="flex-1 overflow-y-auto p-2">
          {loadingTree ? <Skeleton className="h-40 w-full m-2" /> : (
            <div className="space-y-1">
              <div 
                className={`flex items-center gap-2 px-3 py-2 rounded-md text-sm cursor-pointer transition-colors ${!selectedFolderId ? 'bg-primary/10 text-primary font-medium' : 'hover:bg-muted'}`}
                onClick={() => { setSelectedFolderId(undefined); setSelectedNoteId(undefined); }}
              >
                <Folder className="w-4 h-4" /> All Projects
              </div>
              {tree?.map(node => (
                <div key={node.id} 
                  className={`flex items-center gap-2 px-3 py-2 rounded-md text-sm cursor-pointer transition-colors ${selectedFolderId === node.id ? 'bg-primary/10 text-primary font-medium' : 'hover:bg-muted'}`}
                  onClick={() => { setSelectedFolderId(node.id); setSelectedNoteId(undefined); }}
                >
                  <ChevronRight className="w-3 h-3 text-muted-foreground" />
                  <Folder className="w-4 h-4 text-muted-foreground" />
                  <span className="truncate">{node.name}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </Card>

      {/* Notes List */}
      <Card className="w-full md:w-80 flex flex-col overflow-hidden shrink-0 rounded-none md:rounded-xl">
        <div className="p-4 border-b">
          <Input placeholder="Search notes..." className="h-8 bg-muted/50" />
        </div>
        <div className="flex-1 overflow-y-auto divide-y">
          {loadingNotes ? <Skeleton className="h-40 w-full m-2" /> : notes?.length === 0 ? (
            <div className="p-8 text-center text-muted-foreground text-sm">No notes here.</div>
          ) : (
            notes?.map(n => (
              <div key={n.id}
                className={`p-4 cursor-pointer transition-colors ${selectedNoteId === n.id ? 'bg-primary/5 border-l-2 border-l-primary' : 'hover:bg-muted/50 border-l-2 border-l-transparent'}`}
                onClick={() => setSelectedNoteId(n.id)}
              >
                <h4 className={`font-medium truncate text-sm ${selectedNoteId === n.id ? 'text-primary' : ''}`}>{n.title || "Untitled Note"}</h4>
                <p className="text-xs text-muted-foreground mt-1 truncate">{n.content.replace(/<[^>]*>?/gm, '')}</p>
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
          <div className="p-8 space-y-4"><Skeleton className="h-8 w-1/3" /><Skeleton className="h-64 w-full" /></div>
        ) : note ? (
          <Editor note={note} />
        ) : null}
      </Card>
    </div>
  );
}

function Editor({ note }: { note: any }) {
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
      updateMutation.mutate({ id: note.id, data: { title: newTitle, content: newContent } }, {
        onSuccess: () => setIsSaving(false),
        onError: () => setIsSaving(false)
      });
    }, 1500);
  };

  return (
    <div className="flex flex-col h-full">
      <div className="p-4 border-b flex items-center justify-between bg-muted/20">
        <div className="flex items-center gap-4">
          <Input 
            value={title}
            onChange={(e) => { setTitle(e.target.value); handleSave(e.target.value, content); }}
            className="text-lg font-semibold border-none bg-transparent hover:bg-white/50 focus-visible:ring-1 h-auto py-1 px-2 -ml-2 w-[300px]"
          />
        </div>
        <div className="text-xs text-muted-foreground flex items-center gap-2">
          {isSaving ? <span className="animate-pulse">Saving...</span> : <span className="flex items-center gap-1"><Save className="w-3 h-3" /> Saved</span>}
        </div>
      </div>
      <div className="flex-1 p-6 overflow-y-auto">
        <textarea 
          value={content}
          onChange={(e) => { setContent(e.target.value); handleSave(title, e.target.value); }}
          className="w-full h-full min-h-[500px] resize-none outline-none bg-transparent text-base leading-relaxed"
          placeholder="Start writing..."
        />
      </div>
    </div>
  );
}
