import React from "react";
import { Search, Plus, Terminal, Activity, GitCommit, Clock, ExternalLink, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";

const projects = [
  {
    name: "Tyler Business Hub",
    description: "Owner command center & AI secretary",
    status: "Live",
    progress: 92,
    nextAction: "Add Builds page",
    url: "tyler-business-hub.replit.app",
    touched: "2h ago",
    color: "hsl(190 90% 50%)", // electric blue
    sparkline: [20, 30, 40, 60, 50, 80, 90, 85, 92],
    commits: 14,
    hours: 32.5,
  },
  {
    name: "Voicebox AI",
    description: "AI receptionist for small businesses",
    status: "Building",
    progress: 45,
    nextAction: "Wire Twilio webhook",
    url: "voicebox-ai.replit.app",
    touched: "1d ago",
    color: "hsl(45 90% 55%)", // warm gold
    sparkline: [10, 15, 12, 25, 30, 35, 40, 42, 45],
    commits: 8,
    hours: 14.2,
  },
  {
    name: "Forge SEO",
    description: "Automated local-SEO audits",
    status: "Idea",
    progress: 8,
    nextAction: "Validate with 5 customers",
    url: "",
    touched: "3d ago",
    color: "hsl(220 50% 60%)",
    sparkline: [0, 0, 0, 5, 5, 8, 8, 8, 8],
    commits: 2,
    hours: 4.0,
  },
  {
    name: "Card Sorter",
    description: "Business card OCR → CRM",
    status: "Maintaining",
    progress: 100,
    nextAction: "Monitor uptime",
    url: "cards.tyler.ai",
    touched: "1w ago",
    color: "hsl(150 60% 50%)", // green
    sparkline: [95, 98, 100, 100, 100, 100, 100, 100, 100],
    commits: 1,
    hours: 0.5,
  },
  {
    name: "Pulse Analytics",
    description: "Stripe revenue tracker",
    status: "Building",
    progress: 30,
    nextAction: "Build subscription cohort view",
    url: "pulse.tyler.ai",
    touched: "5h ago",
    color: "hsl(45 90% 55%)",
    sparkline: [5, 10, 15, 20, 20, 25, 28, 30, 30],
    commits: 6,
    hours: 8.5,
  },
  {
    name: "Echo Notes",
    description: "Meeting transcripts → CRM notes",
    status: "Archived",
    progress: 60,
    nextAction: "",
    url: "",
    touched: "Mar 12",
    color: "hsl(220 20% 40%)",
    sparkline: [60, 60, 60, 60, 60, 60, 60, 60, 60],
    commits: 0,
    hours: 0,
  },
];

function Sparkline({ data, color }: { data: number[]; color: string }) {
  const max = Math.max(...data, 100);
  const min = 0;
  const points = data
    .map((val, i) => {
      const x = (i / (data.length - 1)) * 100;
      const y = 100 - ((val - min) / (max - min)) * 100;
      return `${x},${y}`;
    })
    .join(" ");

  return (
    <svg viewBox="0 0 100 100" className="w-full h-8 preserve-aspect-none overflow-visible">
      <defs>
        <linearGradient id={`grad-${color}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.2" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <polyline points={`0,100 ${points} 100,100`} fill={`url(#grad-${color})`} />
      <polyline points={points} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function MissionControl() {
  return (
    <div className="min-h-screen bg-[#0a0f1a] text-slate-300 font-sans p-8 overflow-x-hidden selection:bg-[#00d0ff] selection:text-[#0a0f1a]">
      <link href="https://fonts.googleapis.com/css2?family=Space+Mono:ital,wght@0,400;0,700;1,400&family=Outfit:wght@300;400;500;600;700&display=swap" rel="stylesheet" />
      <style dangerouslySetInnerHTML={{ __html: `
        .font-mono { font-family: 'Space Mono', monospace; }
        .font-sans { font-family: 'Outfit', sans-serif; }
        .bg-grid { background-size: 40px 40px; background-image: linear-gradient(to right, rgba(255, 255, 255, 0.03) 1px, transparent 1px), linear-gradient(to bottom, rgba(255, 255, 255, 0.03) 1px, transparent 1px); }
        .crt-overlay::before { content: " "; display: block; position: fixed; top: 0; left: 0; bottom: 0; right: 0; background: linear-gradient(rgba(18, 16, 16, 0) 50%, rgba(0, 0, 0, 0.1) 50%), linear-gradient(90deg, rgba(255, 0, 0, 0.03), rgba(0, 255, 0, 0.01), rgba(0, 0, 255, 0.03)); z-index: 50; background-size: 100% 2px, 3px 100%; pointer-events: none; }
      `}} />

      <div className="crt-overlay fixed inset-0 pointer-events-none mix-blend-overlay opacity-30"></div>
      <div className="fixed inset-0 bg-grid pointer-events-none"></div>

      <div className="max-w-7xl mx-auto relative z-10">
        <header className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-12 border-b border-slate-800 pb-6">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <Terminal className="w-6 h-6 text-[#00d0ff]" />
              <h1 className="text-3xl font-bold text-white tracking-tight uppercase tracking-widest">Builds</h1>
              <Badge variant="outline" className="font-mono bg-slate-900 border-slate-700 text-[#00d0ff] px-2 py-0.5 rounded-sm">SYS_OK</Badge>
            </div>
            <p className="text-slate-400 font-mono text-sm tracking-wide uppercase">Command Center / Portfolios / Active Ventures</p>
          </div>
          
          <div className="flex items-center gap-4">
            <div className="relative">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
              <Input 
                placeholder="QUERY BUILDS..." 
                className="pl-9 bg-slate-900/50 border-slate-700 text-white font-mono placeholder:text-slate-600 focus-visible:ring-[#00d0ff] w-64 h-10 rounded-sm rounded-tr-xl"
              />
            </div>
            <Button className="bg-[#00d0ff] hover:bg-[#00a8cc] text-[#0a0f1a] font-bold font-mono tracking-wider h-10 px-6 rounded-sm rounded-bl-xl border-t border-r border-[#ffffff40]">
              <Plus className="w-4 h-4 mr-2" />
              INIT BUILD
            </Button>
          </div>
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-6">
          {projects.map((project, idx) => (
            <div key={idx} className="group relative bg-[#0d1424] border border-slate-800 hover:border-[#00d0ff]/50 transition-colors duration-300 rounded-sm overflow-hidden flex flex-col">
              {/* Top Accent Line */}
              <div className="h-1 w-full" style={{ backgroundColor: project.color }}></div>
              
              <div className="p-5 flex-1 flex flex-col">
                {/* Header */}
                <div className="flex justify-between items-start mb-4">
                  <div>
                    <h2 className="text-xl font-bold text-white mb-1 group-hover:text-[#00d0ff] transition-colors">{project.name}</h2>
                    <p className="text-slate-400 text-sm">{project.description}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="relative flex h-2.5 w-2.5">
                      {project.status === "Live" || project.status === "Building" ? (
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full opacity-75" style={{ backgroundColor: project.color }}></span>
                      ) : null}
                      <span className="relative inline-flex rounded-full h-2.5 w-2.5" style={{ backgroundColor: project.color }}></span>
                    </span>
                    <span className="font-mono text-xs uppercase tracking-wider" style={{ color: project.color }}>{project.status}</span>
                  </div>
                </div>

                {/* Metrics Row */}
                <div className="grid grid-cols-3 gap-2 mb-6 bg-slate-900/50 rounded-sm p-3 border border-slate-800/50">
                  <div>
                    <div className="text-[10px] text-slate-500 font-mono uppercase mb-1 flex items-center gap-1"><GitCommit className="w-3 h-3" /> CMTS</div>
                    <div className="text-sm font-mono text-slate-200">{project.commits}</div>
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-500 font-mono uppercase mb-1 flex items-center gap-1"><Clock className="w-3 h-3" /> HRS</div>
                    <div className="text-sm font-mono text-slate-200">{project.hours}</div>
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-500 font-mono uppercase mb-1 flex items-center gap-1"><Activity className="w-3 h-3" /> L_ACT</div>
                    <div className="text-sm font-mono text-slate-200">{project.touched}</div>
                  </div>
                </div>

                {/* Progress & Sparkline */}
                <div className="mb-6 flex-1">
                  <div className="flex justify-between items-center mb-2">
                    <span className="text-xs font-mono text-slate-500 uppercase tracking-wider">Completion</span>
                    <span className="text-xs font-mono text-white">{project.progress}%</span>
                  </div>
                  <div className="h-1.5 w-full bg-slate-900 rounded-full overflow-hidden mb-4 border border-slate-800">
                    <div className="h-full rounded-full" style={{ width: `${project.progress}%`, backgroundColor: project.color }}></div>
                  </div>
                  <div className="h-10 opacity-70 group-hover:opacity-100 transition-opacity">
                    <Sparkline data={project.sparkline} color={project.color} />
                  </div>
                </div>

                {/* Next Action Callout */}
                <div className="mt-auto">
                  <div className="bg-slate-900/80 border-l-2 border-slate-700 p-3 flex items-start gap-3">
                    <ChevronRight className="w-4 h-4 text-[#00d0ff] mt-0.5 shrink-0" />
                    <div>
                      <div className="text-[10px] text-slate-500 font-mono uppercase mb-0.5">NEXT_ACTION</div>
                      <div className="text-sm text-slate-200">{project.nextAction || <span className="text-slate-600 italic">None pending</span>}</div>
                    </div>
                  </div>
                </div>
              </div>
              
              {/* Footer */}
              <div className="px-5 py-3 bg-slate-900/30 border-t border-slate-800 flex justify-between items-center">
                {project.url ? (
                  <a href="#" className="flex items-center gap-1.5 text-xs font-mono text-slate-400 hover:text-white transition-colors">
                    {project.url} <ExternalLink className="w-3 h-3" />
                  </a>
                ) : (
                  <span className="text-xs font-mono text-slate-600">NO_URL_ASSIGNED</span>
                )}
                <div className="text-[10px] font-mono text-slate-600 border border-slate-800 px-1.5 py-0.5 rounded">ID: {project.name.substring(0,3).toUpperCase()}-{project.progress.toString().padStart(3,'0')}</div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
