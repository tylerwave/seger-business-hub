import React from "react";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ExternalLink, Clock, Play, ArrowRight, Search, Plus, Activity, SearchIcon, Rocket, ShieldCheck, Archive } from "lucide-react";

interface Project {
  id: string;
  name: string;
  description: string;
  status: "Idea" | "Building" | "Live" | "Maintaining" | "Archived";
  progress: number;
  nextAction: string;
  url: string;
  lastTouched: string;
  gradient: string;
  momentum: "high" | "medium" | "low" | "none";
}

const projects: Project[] = [
  {
    id: "1",
    name: "Tyler Business Hub",
    description: "Owner command center & AI secretary",
    status: "Live",
    progress: 92,
    nextAction: "Add Builds page",
    url: "tyler-business-hub.replit.app",
    lastTouched: "2h ago",
    gradient: "from-blue-600 to-indigo-900",
    momentum: "high",
  },
  {
    id: "2",
    name: "Voicebox AI",
    description: "AI receptionist for small businesses",
    status: "Building",
    progress: 45,
    nextAction: "Wire Twilio webhook",
    url: "voicebox-ai.replit.app",
    lastTouched: "1d ago",
    gradient: "from-emerald-500 to-teal-900",
    momentum: "medium",
  },
  {
    id: "3",
    name: "Forge SEO",
    description: "Automated local-SEO audits",
    status: "Idea",
    progress: 8,
    nextAction: "Validate with 5 customers",
    url: "",
    lastTouched: "3d ago",
    gradient: "from-purple-500 to-fuchsia-900",
    momentum: "medium",
  },
  {
    id: "4",
    name: "Card Sorter",
    description: "Business card OCR → CRM",
    status: "Maintaining",
    progress: 100,
    nextAction: "Monitor uptime",
    url: "cards.tyler.ai",
    lastTouched: "1w ago",
    gradient: "from-slate-600 to-slate-900",
    momentum: "low",
  },
  {
    id: "5",
    name: "Pulse Analytics",
    description: "Stripe revenue tracker",
    status: "Building",
    progress: 30,
    nextAction: "Build subscription cohort view",
    url: "pulse.tyler.ai",
    lastTouched: "5h ago",
    gradient: "from-rose-500 to-red-900",
    momentum: "high",
  },
  {
    id: "6",
    name: "Echo Notes",
    description: "Meeting transcripts → CRM notes",
    status: "Archived",
    progress: 60,
    nextAction: "",
    url: "",
    lastTouched: "Mar 12",
    gradient: "from-neutral-700 to-neutral-900",
    momentum: "none",
  },
];

const statusConfig = {
  Idea: { icon: Rocket, color: "bg-purple-500/20 text-purple-300 border-purple-500/30" },
  Building: { icon: Activity, color: "bg-[#00c3ff]/20 text-[#00c3ff] border-[#00c3ff]/30" },
  Live: { icon: Play, color: "bg-emerald-500/20 text-emerald-300 border-emerald-500/30" },
  Maintaining: { icon: ShieldCheck, color: "bg-slate-500/20 text-slate-300 border-slate-500/30" },
  Archived: { icon: Archive, color: "bg-neutral-500/20 text-neutral-400 border-neutral-500/30" },
};

const momentumColors = {
  high: "bg-[#00c3ff] shadow-[0_0_10px_#00c3ff]",
  medium: "bg-emerald-400",
  low: "bg-slate-400",
  none: "bg-transparent",
};

export function CinematicCovers() {
  return (
    <div 
      className="min-h-screen text-slate-200 p-6 md:p-10 font-sans"
      style={{ backgroundColor: "hsl(220 50% 8%)" }}
    >
      <div className="max-w-6xl mx-auto space-y-8">
        {/* Header */}
        <header className="flex flex-col md:flex-row justify-between items-start md:items-end gap-6 border-b border-white/10 pb-6">
          <div className="space-y-2">
            <h1 className="text-4xl font-semibold tracking-tight text-white flex items-center gap-3">
              Builds
              <Badge variant="outline" className="bg-white/5 text-slate-300 border-white/10 text-xs px-2 py-0.5 rounded-full font-normal">
                {projects.length} Active
              </Badge>
            </h1>
            <p className="text-slate-400 text-lg font-light">
              Executive command center for Yellow Rose Swag & Design, LLC.
            </p>
          </div>
          <div className="flex items-center gap-4 w-full md:w-auto">
            <div className="relative flex-1 md:w-64">
              <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <Input 
                placeholder="Search builds..." 
                className="pl-9 bg-white/5 border-white/10 text-slate-200 placeholder:text-slate-500 focus-visible:ring-1 focus-visible:ring-[#00c3ff]/50 rounded-full h-10"
              />
            </div>
            <Button className="rounded-full bg-[#00c3ff] hover:bg-[#00a3d9] text-[#0a1128] font-medium h-10 px-5 transition-all shadow-[0_0_15px_rgba(0,195,255,0.2)] hover:shadow-[0_0_20px_rgba(0,195,255,0.4)]">
              <Plus className="w-4 h-4 mr-2" />
              New Build
            </Button>
          </div>
        </header>

        {/* Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {projects.map((project) => {
            const StatusIcon = statusConfig[project.status].icon;
            
            return (
              <div 
                key={project.id}
                className="group relative flex flex-col rounded-2xl overflow-hidden bg-white/[0.02] border border-white/10 hover:border-white/20 transition-all duration-300 shadow-2xl shadow-black/50"
              >
                {/* Cover Image Area */}
                <div className={`relative h-48 w-full bg-gradient-to-br ${project.gradient} overflow-hidden`}>
                  {/* Subtle noise/texture overlay */}
                  <div className="absolute inset-0 opacity-20 mix-blend-overlay bg-[url('https://grainy-gradients.vercel.app/noise.svg')]"></div>
                  
                  {/* Vignette bottom */}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent"></div>
                  
                  {/* Status Pill */}
                  <div className="absolute top-4 right-4 z-10">
                    <Badge variant="outline" className={`backdrop-blur-md px-3 py-1 font-medium text-xs flex items-center gap-1.5 rounded-full ${statusConfig[project.status].color}`}>
                      <StatusIcon className="w-3.5 h-3.5" />
                      {project.status}
                    </Badge>
                  </div>

                  {/* Project Name (Overlay) */}
                  <div className="absolute bottom-4 left-6 z-10">
                    <h2 className="text-3xl font-bold text-white tracking-tight drop-shadow-md">
                      {project.name}
                    </h2>
                  </div>
                </div>

                {/* Card Body */}
                <div className="p-6 flex flex-col flex-grow gap-5 relative">
                  
                  {/* Description & Link */}
                  <div className="flex justify-between items-start gap-4">
                    <p className="text-slate-300 font-medium text-base">
                      {project.description}
                    </p>
                    {project.url && (
                      <a href={`https://${project.url}`} target="_blank" rel="noreferrer" className="shrink-0 flex items-center gap-1.5 text-sm text-[#00c3ff] hover:text-white transition-colors bg-[#00c3ff]/10 hover:bg-[#00c3ff]/20 px-2.5 py-1 rounded-md">
                        {project.url}
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}
                  </div>

                  {/* Next Action Highlight */}
                  {project.nextAction ? (
                    <div className="bg-white/5 rounded-xl p-4 border border-[#e6b12c]/20 border-l-4 border-l-[#e6b12c] mt-auto">
                      <div className="flex items-start gap-3">
                        <ArrowRight className="w-5 h-5 text-[#e6b12c] shrink-0 mt-0.5" />
                        <div>
                          <div className="text-xs font-semibold tracking-wider text-[#e6b12c]/80 uppercase mb-1">Next Action</div>
                          <div className="text-[#e6b12c] font-medium text-base leading-snug">
                            {project.nextAction}
                          </div>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="mt-auto opacity-50 italic text-sm text-slate-500 py-4">No next action defined.</div>
                  )}

                  {/* Progress & Meta */}
                  <div className="flex items-center justify-between pt-2 border-t border-white/5">
                    <div className="flex items-center gap-6 w-full max-w-[60%]">
                      <div className="w-full space-y-1.5">
                        <div className="flex justify-between text-xs text-slate-400 font-medium">
                          <span>Progress</span>
                          <span>{project.progress}%</span>
                        </div>
                        <div className="h-1.5 bg-white/10 w-full rounded-full overflow-hidden">
                          <div 
                            className={`h-full transition-all duration-500 ${project.progress === 100 ? "bg-emerald-500" : "bg-[#00c3ff]"}`} 
                            style={{ width: `${project.progress}%` }} 
                          />
                        </div>
                      </div>
                    </div>
                    
                    <div className="flex items-center gap-4 text-xs font-medium text-slate-400 shrink-0">
                      <div className="flex items-center gap-1.5" title={`Momentum: ${project.momentum}`}>
                        <div className={`w-2 h-2 rounded-full ${momentumColors[project.momentum]}`} />
                        <span className="sr-only">Momentum</span>
                      </div>
                      <div className="flex items-center gap-1.5 bg-white/5 px-2 py-1 rounded">
                        <Clock className="w-3.5 h-3.5" />
                        {project.lastTouched}
                      </div>
                    </div>
                  </div>

                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
