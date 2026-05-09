import { useMemo, useState } from "react";
import {
  useListBuilds,
  useCreateBuild,
  useUpdateBuild,
  useDeleteBuild,
  getListBuildsQueryKey,
  type Build,
  type BuildInput,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
import {
  Search,
  Plus,
  Terminal,
  ExternalLink,
  ChevronRight,
  Pencil,
  Trash2,
  Hammer,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";

const STATUSES = ["Idea", "Building", "Live", "Maintaining", "Archived"] as const;

const STATUS_COLORS: Record<string, string> = {
  Idea: "hsl(220 50% 60%)",
  Building: "hsl(45 90% 55%)",
  Live: "hsl(190 90% 50%)",
  Maintaining: "hsl(150 60% 50%)",
  Archived: "hsl(220 20% 40%)",
};

function formatTouched(iso: string): string {
  const then = new Date(iso).getTime();
  const now = Date.now();
  const diff = Math.max(0, now - then);
  const m = Math.floor(diff / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  if (d < 7) return `${d}d ago`;
  const w = Math.floor(d / 7);
  if (w < 5) return `${w}w ago`;
  return new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function Sparkline({ data, color }: { data: number[]; color: string }) {
  const safeData = data.length > 0 ? data : [0, 0];
  const max = Math.max(...safeData, 100);
  const min = 0;
  const points = safeData
    .map((val, i) => {
      const x = (i / Math.max(1, safeData.length - 1)) * 100;
      const y = 100 - ((val - min) / Math.max(1, max - min)) * 100;
      return `${x},${y}`;
    })
    .join(" ");
  const safeId = color.replace(/[^\w\d]/g, "");

  return (
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="w-full h-12 overflow-visible">
      <defs>
        <linearGradient id={`grad-build-${safeId}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.25" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <polyline points={`0,100 ${points} 100,100`} fill={`url(#grad-build-${safeId})`} />
      <polyline
        points={points}
        fill="none"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

interface FormState {
  name: string;
  description: string;
  status: string;
  progress: number;
  nextAction: string;
  url: string;
  commits: number;
  hours: number;
}

function emptyForm(): FormState {
  return {
    name: "",
    description: "",
    status: "Idea",
    progress: 0,
    nextAction: "",
    url: "",
    commits: 0,
    hours: 0,
  };
}

function fromBuild(b: Build): FormState {
  return {
    name: b.name,
    description: b.description ?? "",
    status: b.status,
    progress: b.progress,
    nextAction: b.nextAction ?? "",
    url: b.url ?? "",
    commits: b.commits,
    hours: b.hours,
  };
}

function nextSparkline(prev: number[], progress: number): number[] {
  const trimmed = prev.slice(-8);
  return [...trimmed, progress];
}

export default function Builds() {
  const [search, setSearch] = useState("");
  const { data: builds, isLoading } = useListBuilds();
  const createMutation = useCreateBuild();
  const updateMutation = useUpdateBuild();
  const deleteMutation = useDeleteBuild();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Build | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [pendingDelete, setPendingDelete] = useState<Build | null>(null);

  const filtered = useMemo(() => {
    if (!builds) return [];
    const q = search.trim().toLowerCase();
    if (!q) return builds;
    return builds.filter(
      (b) =>
        b.name.toLowerCase().includes(q) ||
        (b.description ?? "").toLowerCase().includes(q) ||
        (b.nextAction ?? "").toLowerCase().includes(q),
    );
  }, [builds, search]);

  const openNew = () => {
    setEditing(null);
    setForm(emptyForm());
    setDialogOpen(true);
  };

  const openEdit = (b: Build) => {
    setEditing(b);
    setForm(fromBuild(b));
    setDialogOpen(true);
  };

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: getListBuildsQueryKey() });
  };

  const handleSave = () => {
    if (!form.name.trim()) {
      toast({ title: "Name is required", variant: "destructive" });
      return;
    }
    const color = STATUS_COLORS[form.status] ?? STATUS_COLORS["Idea"]!;
    const baseSparkline = editing?.sparkline ?? [];
    const payload: BuildInput = {
      name: form.name.trim(),
      description: form.description.trim() || null,
      status: form.status,
      progress: Math.max(0, Math.min(100, Math.round(form.progress))),
      nextAction: form.nextAction.trim() || null,
      url: form.url.trim() || null,
      color,
      commits: Math.max(0, Math.round(form.commits)),
      hours: Math.max(0, form.hours),
      sparkline: nextSparkline(baseSparkline, Math.max(0, Math.min(100, Math.round(form.progress)))),
    };

    if (editing) {
      updateMutation.mutate(
        { id: editing.id, data: payload },
        {
          onSuccess: () => {
            toast({ title: "Build updated" });
            invalidate();
            setDialogOpen(false);
          },
          onError: () => toast({ title: "Couldn't save", variant: "destructive" }),
        },
      );
    } else {
      createMutation.mutate(
        { data: payload },
        {
          onSuccess: () => {
            toast({ title: "Build added" });
            invalidate();
            setDialogOpen(false);
          },
          onError: () => toast({ title: "Couldn't save", variant: "destructive" }),
        },
      );
    }
  };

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
          invalidate();
          setPendingDelete(null);
        },
        onError: () => toast({ title: "Couldn't delete", variant: "destructive" }),
      },
    );
  };

  return (
    <div className="min-h-screen bg-[#0a0f1a] text-slate-300 -m-6 p-8 overflow-x-hidden selection:bg-[#00d0ff] selection:text-[#0a0f1a]">
      <link
        href="https://fonts.googleapis.com/css2?family=Space+Mono:ital,wght@0,400;0,700;1,400&family=Outfit:wght@300;400;500;600;700&display=swap"
        rel="stylesheet"
      />
      <style
        dangerouslySetInnerHTML={{
          __html: `
        .builds-mono { font-family: 'Space Mono', monospace; }
        .builds-sans { font-family: 'Outfit', sans-serif; }
        .builds-grid-bg { background-size: 40px 40px; background-image: linear-gradient(to right, rgba(255, 255, 255, 0.03) 1px, transparent 1px), linear-gradient(to bottom, rgba(255, 255, 255, 0.03) 1px, transparent 1px); }
      `,
        }}
      />

      <div className="builds-grid-bg fixed inset-0 pointer-events-none" />

      <div className="builds-sans max-w-6xl mx-auto relative z-10">
        <header className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-12 border-b border-slate-800 pb-6">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <Terminal className="w-6 h-6 text-[#00d0ff]" />
              <h1 className="text-3xl font-bold text-white tracking-widest uppercase">Builds</h1>
              <Badge
                variant="outline"
                className="builds-mono bg-slate-900 border-slate-700 text-[#00d0ff] px-2 py-0.5 rounded-sm"
              >
                SYS_OK
              </Badge>
            </div>
            <p className="text-slate-400 builds-mono text-sm tracking-wide uppercase">
              Command Center / Portfolios / Active Ventures
            </p>
          </div>

          <div className="flex items-center gap-4">
            <div className="relative">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="QUERY BUILDS..."
                className="pl-9 bg-slate-900/50 border-slate-700 text-white builds-mono placeholder:text-slate-600 focus-visible:ring-[#00d0ff] w-64 h-10 rounded-sm"
              />
            </div>
            <Button
              onClick={openNew}
              className="bg-[#00d0ff] hover:bg-[#00a8cc] text-[#0a0f1a] font-bold builds-mono tracking-wider h-10 px-6 rounded-sm border-t border-r border-white/25"
            >
              <Plus className="w-4 h-4 mr-2" />
              INIT BUILD
            </Button>
          </div>
        </header>

        {isLoading ? (
          <div className="text-slate-500 builds-mono text-sm">LOADING...</div>
        ) : filtered.length === 0 ? (
          <div className="border border-dashed border-slate-800 rounded-sm p-16 text-center">
            <Hammer className="w-10 h-10 text-slate-700 mx-auto mb-4" />
            <h2 className="text-white text-lg mb-2">No builds yet</h2>
            <p className="text-slate-500 text-sm mb-6">
              Track every project you're working on — from idea to live.
            </p>
            <Button
              onClick={openNew}
              className="bg-[#00d0ff] hover:bg-[#00a8cc] text-[#0a0f1a] font-bold builds-mono tracking-wider"
            >
              <Plus className="w-4 h-4 mr-2" />
              INIT FIRST BUILD
            </Button>
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            {filtered.map((project) => {
              const color = project.color || STATUS_COLORS[project.status] || "hsl(190 90% 50%)";
              const isActive = project.status === "Live" || project.status === "Building";
              return (
                <div
                  key={project.id}
                  className="group relative bg-[#0d1424]/80 backdrop-blur-sm border border-slate-800 hover:border-[#00d0ff]/50 transition-colors duration-300 rounded-sm overflow-hidden flex flex-col"
                >
                  <div className="flex flex-col md:flex-row items-stretch md:items-center p-4 gap-6">
                    <div
                      className="shrink-0 w-20 h-20 rounded shadow-inner flex items-center justify-center border border-white/10"
                      style={{ background: `linear-gradient(135deg, ${color}33, #0a0f1a)` }}
                    >
                      <Terminal className="w-8 h-8 opacity-50" style={{ color }} />
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-3 mb-1">
                        <h2 className="text-xl font-bold text-white group-hover:text-[#00d0ff] transition-colors truncate">
                          {project.name}
                        </h2>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <span className="relative flex h-2 w-2">
                            {isActive && (
                              <span
                                className="animate-ping absolute inline-flex h-full w-full rounded-full opacity-75"
                                style={{ backgroundColor: color }}
                              />
                            )}
                            <span
                              className="relative inline-flex rounded-full h-2 w-2"
                              style={{ backgroundColor: color }}
                            />
                          </span>
                          <span
                            className="builds-mono text-[10px] uppercase tracking-wider"
                            style={{ color }}
                          >
                            {project.status}
                          </span>
                        </div>
                      </div>
                      {project.description && (
                        <p className="text-slate-400 text-sm truncate">{project.description}</p>
                      )}
                      {project.url ? (
                        <a
                          href={
                            project.url.startsWith("http") ? project.url : `https://${project.url}`
                          }
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 mt-2 text-[10px] builds-mono text-slate-500 hover:text-white transition-colors"
                        >
                          {project.url} <ExternalLink className="w-3 h-3" />
                        </a>
                      ) : (
                        <div className="inline-flex items-center gap-1 mt-2 text-[10px] builds-mono text-slate-600">
                          NO_URL_ASSIGNED
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-6 bg-slate-900/50 rounded-sm p-3 border border-slate-800/50">
                      <div className="flex flex-col items-center">
                        <div className="text-[10px] text-slate-500 builds-mono uppercase mb-1">CMTS</div>
                        <div className="text-sm builds-mono text-slate-200">{project.commits}</div>
                      </div>
                      <div className="flex flex-col items-center">
                        <div className="text-[10px] text-slate-500 builds-mono uppercase mb-1">HRS</div>
                        <div className="text-sm builds-mono text-slate-200">{project.hours}</div>
                      </div>
                      <div className="flex flex-col items-center">
                        <div className="text-[10px] text-slate-500 builds-mono uppercase mb-1">L_ACT</div>
                        <div className="text-sm builds-mono text-slate-200">
                          {formatTouched(project.lastTouchedAt)}
                        </div>
                      </div>
                      <div className="flex flex-col items-center border-l border-slate-700 pl-6">
                        <div className="text-[10px] text-slate-500 builds-mono uppercase mb-1">COMP</div>
                        <div className="text-sm builds-mono text-white flex items-center gap-2">
                          {project.progress}%
                          <div className="w-8 h-1 bg-slate-800 rounded-full overflow-hidden inline-block">
                            <div
                              className="h-full rounded-full"
                              style={{ width: `${project.progress}%`, backgroundColor: color }}
                            />
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="w-32 md:w-48 shrink-0 flex items-center">
                      <Sparkline data={project.sparkline} color={color} />
                    </div>

                    <div className="flex md:flex-col items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => openEdit(project)}
                        className="h-8 w-8 text-slate-400 hover:text-white hover:bg-slate-800"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => setPendingDelete(project)}
                        className="h-8 w-8 text-slate-400 hover:text-red-400 hover:bg-slate-800"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  </div>

                  {project.nextAction ? (
                    <div className="border-t border-slate-800 bg-[#161a22] px-4 py-2 flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <ChevronRight className="w-3.5 h-3.5 text-[hsl(45_90%_55%)] shrink-0" />
                        <div className="text-[10px] text-[hsl(45_90%_55%)] builds-mono uppercase shrink-0">
                          NEXT_ACTION
                        </div>
                        <div className="text-xs text-slate-300">{project.nextAction}</div>
                      </div>
                      <div className="text-[10px] builds-mono text-slate-600 border border-slate-800 px-1.5 py-0.5 rounded">
                        ID: {project.name.substring(0, 3).toUpperCase()}-
                        {project.progress.toString().padStart(3, "0")}
                      </div>
                    </div>
                  ) : (
                    <div className="border-t border-slate-800/50 bg-[#0d1424] px-4 py-2 flex items-center justify-end">
                      <div className="text-[10px] builds-mono text-slate-600 border border-slate-800 px-1.5 py-0.5 rounded">
                        ID: {project.name.substring(0, 3).toUpperCase()}-
                        {project.progress.toString().padStart(3, "0")}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{editing ? "Edit build" : "New build"}</DialogTitle>
            <DialogDescription>
              Track a project from idea to live. Status sets the color and pulse.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-2">
            <div className="grid gap-1.5">
              <Label htmlFor="b-name">Name *</Label>
              <Input
                id="b-name"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Yellow Rose Storefront"
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="b-desc">One-liner</Label>
              <Input
                id="b-desc"
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="Owner command center & AI secretary"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-1.5">
                <Label htmlFor="b-status">Status</Label>
                <Select
                  value={form.status}
                  onValueChange={(v) => setForm({ ...form, status: v })}
                >
                  <SelectTrigger id="b-status">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {STATUSES.map((s) => (
                      <SelectItem key={s} value={s}>
                        {s}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="b-progress">Progress (0-100)</Label>
                <Input
                  id="b-progress"
                  type="number"
                  min={0}
                  max={100}
                  value={form.progress}
                  onChange={(e) =>
                    setForm({ ...form, progress: Number(e.target.value) || 0 })
                  }
                />
              </div>
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="b-next">Next action</Label>
              <Textarea
                id="b-next"
                value={form.nextAction}
                onChange={(e) => setForm({ ...form, nextAction: e.target.value })}
                placeholder="Wire Twilio webhook"
                rows={2}
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="b-url">Live URL</Label>
              <Input
                id="b-url"
                value={form.url}
                onChange={(e) => setForm({ ...form, url: e.target.value })}
                placeholder="yellow-rose-swag.replit.app"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-1.5">
                <Label htmlFor="b-commits">Commits</Label>
                <Input
                  id="b-commits"
                  type="number"
                  min={0}
                  value={form.commits}
                  onChange={(e) =>
                    setForm({ ...form, commits: Number(e.target.value) || 0 })
                  }
                />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="b-hours">Hours invested</Label>
                <Input
                  id="b-hours"
                  type="number"
                  min={0}
                  step={0.5}
                  value={form.hours}
                  onChange={(e) =>
                    setForm({ ...form, hours: Number(e.target.value) || 0 })
                  }
                />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleSave}
              disabled={createMutation.isPending || updateMutation.isPending}
            >
              {editing ? "Save changes" : "Add build"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={!!pendingDelete}
        onOpenChange={(open) => !open && setPendingDelete(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Move to Recycle Bin?</AlertDialogTitle>
            <AlertDialogDescription>
              "{pendingDelete?.name}" can be restored from Recycle Bin.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete}>Move to bin</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
