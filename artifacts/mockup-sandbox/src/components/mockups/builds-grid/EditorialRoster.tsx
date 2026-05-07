import React from "react";
import { Plus, Search, ExternalLink, Activity, ArrowRight, Play, Archive, Wrench, Lightbulb } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import "./_group.css";

const projects = [
  {
    id: 1,
    name: "Tyler Business Hub",
    description: "Owner command center & AI secretary",
    status: "Live",
    progress: 92,
    nextAction: "Add Builds page",
    url: "tyler-business-hub.replit.app",
    touched: "2h ago",
    gradient: "from-[hsl(45_90%_55%)] to-[hsl(190_90%_50%)]",
  },
  {
    id: 2,
    name: "Voicebox AI",
    description: "AI receptionist for small businesses",
    status: "Building",
    progress: 45,
    nextAction: "Wire Twilio webhook",
    url: "voicebox-ai.replit.app",
    touched: "1d ago",
    gradient: "from-[hsl(190_90%_50%)] to-blue-800",
  },
  {
    id: 3,
    name: "Forge SEO",
    description: "Automated local-SEO audits",
    status: "Idea",
    progress: 8,
    nextAction: "Validate with 5 customers",
    url: "",
    touched: "3d ago",
    gradient: "from-slate-600 to-slate-800",
  },
  {
    id: 4,
    name: "Card Sorter",
    description: "Business card OCR → CRM",
    status: "Maintaining",
    progress: 100,
    nextAction: "Monitor uptime",
    url: "cards.tyler.ai",
    touched: "1w ago",
    gradient: "from-emerald-500 to-teal-800",
  },
  {
    id: 5,
    name: "Pulse Analytics",
    description: "Stripe revenue tracker",
    status: "Building",
    progress: 30,
    nextAction: "Build subscription cohort view",
    url: "pulse.tyler.ai",
    touched: "5h ago",
    gradient: "from-indigo-500 to-purple-800",
  },
  {
    id: 6,
    name: "Echo Notes",
    description: "Meeting transcripts → CRM notes",
    status: "Archived",
    progress: 60,
    nextAction: "—",
    url: "",
    touched: "Mar 12",
    gradient: "from-gray-700 to-gray-900",
  },
];

const getStatusColor = (status: string) => {
  switch (status) {
    case "Live": return "bg-[hsl(45_90%_55%)]";
    case "Building": return "bg-[hsl(190_90%_50%)]";
    case "Maintaining": return "bg-emerald-500";
    case "Idea": return "bg-slate-400";
    case "Archived": return "bg-gray-600";
    default: return "bg-gray-500";
  }
};

const getStatusIcon = (status: string) => {
  switch (status) {
    case "Live": return <Play className="w-3 h-3 text-[hsl(45_90%_55%)]" />;
    case "Building": return <Activity className="w-3 h-3 text-[hsl(190_90%_50%)]" />;
    case "Maintaining": return <Wrench className="w-3 h-3 text-emerald-500" />;
    case "Idea": return <Lightbulb className="w-3 h-3 text-slate-400" />;
    case "Archived": return <Archive className="w-3 h-3 text-gray-500" />;
    default: return null;
  }
};

export function EditorialRoster() {
  return (
    <div className="editorial-roster min-h-screen bg-[hsl(var(--bg))] text-[hsl(var(--text))] font-sans p-6 md:p-12">
      <div className="max-w-6xl mx-auto space-y-12">
        {/* Header */}
        <header className="flex flex-col md:flex-row justify-between items-start md:items-end gap-6 border-b border-[hsl(var(--border))] pb-8">
          <div className="space-y-2">
            <h1 className="text-4xl md:text-5xl font-['Playfair_Display'] italic tracking-wide text-white">Builds</h1>
            <p className="text-[hsl(var(--muted))] text-sm uppercase tracking-[0.2em] font-['Space_Mono']">
              Portfolio & Ventures
            </p>
          </div>
          <div className="flex items-center gap-4 w-full md:w-auto">
            <div className="relative flex-1 md:w-64">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[hsl(var(--muted))]" />
              <Input 
                placeholder="Search back catalog..." 
                className="w-full bg-[hsl(var(--card))] border-[hsl(var(--border))] text-[hsl(var(--text))] placeholder:text-[hsl(var(--muted))] pl-9 h-10 font-['Space_Mono'] text-xs focus-visible:ring-[hsl(var(--accent-blue))]"
              />
            </div>
            <Button className="bg-[hsl(var(--accent-blue))] text-black hover:bg-[hsl(var(--accent-blue))/0.9] font-medium tracking-wide h-10 px-6 rounded-none">
              <Plus className="w-4 h-4 mr-2" />
              New Build
            </Button>
          </div>
        </header>

        {/* Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-x-12 gap-y-8">
          {projects.map((project) => (
            <div 
              key={project.id} 
              className="group relative flex bg-[hsl(var(--card))] border border-[hsl(var(--border))] overflow-hidden transition-all duration-300 hover:border-[hsl(var(--muted))]/40"
            >
              {/* Status Bar */}
              <div className={`w-1 ${getStatusColor(project.status)} shrink-0`} />

              <div className="flex flex-1 p-6 gap-6">
                {/* Thumbnail */}
                <div className={`w-24 h-24 shrink-0 bg-gradient-to-br ${project.gradient} opacity-80 group-hover:opacity-100 transition-opacity flex items-center justify-center`}>
                   <div className="w-full h-full bg-[hsl(var(--bg))]/20 backdrop-blur-[2px] flex items-center justify-center">
                     <span className="font-['Playfair_Display'] text-3xl font-bold text-white/50">{project.name.charAt(0)}</span>
                   </div>
                </div>

                {/* Content */}
                <div className="flex-1 min-w-0 flex flex-col justify-between space-y-4">
                  
                  {/* Top: Header & Status */}
                  <div>
                    <div className="flex justify-between items-start mb-1">
                      <h2 className="text-2xl font-['Playfair_Display'] font-semibold text-white truncate pr-4">
                        {project.name}
                      </h2>
                      <div className="flex items-center gap-2 mt-1.5 shrink-0">
                        {getStatusIcon(project.status)}
                        <span className="font-['Space_Mono'] text-[10px] uppercase tracking-wider text-[hsl(var(--muted))]">
                          {project.status}
                        </span>
                      </div>
                    </div>
                    <p className="text-sm text-[hsl(var(--text))]/80 truncate">
                      {project.description}
                    </p>
                  </div>

                  {/* Divider */}
                  <div className="h-px w-full bg-[hsl(var(--border))]"></div>

                  {/* Middle: Progress & URL */}
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <div className="flex justify-between items-center text-[10px] font-['Space_Mono'] text-[hsl(var(--muted))]">
                        <span>PROGRESS</span>
                        <span>{project.progress}%</span>
                      </div>
                      <Progress 
                        value={project.progress} 
                        className={`h-1 bg-[hsl(var(--bg))] ${project.status === "Live" ? "[&>div]:bg-[hsl(var(--accent-gold))]" : "[&>div]:bg-[hsl(var(--accent-blue))]"}`} 
                      />
                    </div>
                    
                    <div className="space-y-1">
                       <span className="block text-[10px] font-['Space_Mono'] text-[hsl(var(--muted))]">DEPLOYMENT</span>
                       {project.url ? (
                         <a href="#" className="flex items-center gap-1.5 text-sm text-[hsl(var(--text))]/90 hover:text-[hsl(var(--accent-blue))] transition-colors truncate">
                           <span className="truncate">{project.url}</span>
                           <ExternalLink className="w-3 h-3 shrink-0" />
                         </a>
                       ) : (
                         <span className="text-sm text-[hsl(var(--muted))]">—</span>
                       )}
                    </div>
                  </div>

                  {/* Bottom: Next Action & Meta */}
                  <div className="flex items-end justify-between pt-2">
                    <div className="flex-1 pr-4">
                      <div className="flex items-start gap-2">
                        <ArrowRight className="w-3.5 h-3.5 mt-0.5 text-[hsl(var(--accent-gold))]" />
                        <p className="text-sm text-[hsl(var(--text))] font-medium line-clamp-1">
                          {project.nextAction}
                        </p>
                      </div>
                    </div>
                    <div className="font-['Space_Mono'] text-[10px] text-[hsl(var(--muted))] shrink-0 whitespace-nowrap text-right">
                      {project.touched}
                    </div>
                  </div>

                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
