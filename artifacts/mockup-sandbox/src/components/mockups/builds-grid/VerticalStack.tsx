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
    <svg viewBox="0 0 100 100" className="w-full h-12 preserve-aspect-none overflow-visible">
      <defs>
        <linearGradient id={`grad-stack-${color.replace(/[^\w\d]/g, '')}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.2" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <polyline points={`0,100 ${points} 100,100`} fill={`url(#grad-stack-${color.replace(/[^\w\d]/g, '')})`} />
      <polyline points={points} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function VerticalStack() {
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

      <div className="max-w-6xl mx-auto relative z-10">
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

        <div className="flex flex-col gap-4">
          {projects.map((project, idx) => (
            <div key={idx} className="group relative bg-[#0d1424]/80 backdrop-blur-sm border border-slate-800 hover:border-[#00d0ff]/50 transition-colors duration-300 rounded-sm overflow-hidden flex flex-col">
              
              <div className="flex flex-col md:flex-row items-stretch md:items-center p-4 gap-6">
                {/* Far left: cover thumbnail */}
                <div 
                  className="shrink-0 w-20 h-20 rounded shadow-inner flex items-center justify-center border border-white/10"
                  style={{ background: `linear-gradient(135deg, ${project.color}33, #0a0f1a)` }}
                >
                  <Terminal className="w-8 h-8 opacity-50" style={{ color: project.color }} />
                </div>
                
                {/* Middle column: project name + one-liner + status dot */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-3 mb-1">
                    <h2 className="text-xl font-bold text-white group-hover:text-[#00d0ff] transition-colors truncate">{project.name}</h2>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="relative flex h-2 w-2">
                        {project.status === "Live" || project.status === "Building" ? (
                          <span className="animate-ping absolute inline-flex h-full w-full rounded-full opacity-75" style={{ backgroundColor: project.color }}></span>
                        ) : null}
                        <span className="relative inline-flex rounded-full h-2 w-2" style={{ backgroundColor: project.color }}></span>
                      </span>
                      <span className="font-mono text-[10px] uppercase tracking-wider" style={{ color: project.color }}>{project.status}</span>
                    </div>
                  </div>
                  <p className="text-slate-400 text-sm truncate">{project.description}</p>
                  
                  {project.url ? (
                    <a href="#" className="inline-flex items-center gap-1 mt-2 text-[10px] font-mono text-slate-500 hover:text-white transition-colors">
                      {project.url} <ExternalLink className="w-3 h-3" />
                    </a>
                  ) : (
                    <div className="inline-flex items-center gap-1 mt-2 text-[10px] font-mono text-slate-600">NO_URL_ASSIGNED</div>
                  )}
                </div>

                {/* Center-right column: mini-metrics */}
                <div className="flex items-center gap-6 bg-slate-900/50 rounded-sm p-3 border border-slate-800/50">
                  <div className="flex flex-col items-center">
                    <div className="text-[10px] text-slate-500 font-mono uppercase mb-1">CMTS</div>
                    <div className="text-sm font-mono text-slate-200">{project.commits}</div>
                  </div>
                  <div className="flex flex-col items-center">
                    <div className="text-[10px] text-slate-500 font-mono uppercase mb-1">HRS</div>
                    <div className="text-sm font-mono text-slate-200">{project.hours}</div>
                  </div>
                  <div className="flex flex-col items-center">
                    <div className="text-[10px] text-slate-500 font-mono uppercase mb-1">L_ACT</div>
                    <div className="text-sm font-mono text-slate-200">{project.touched}</div>
                  </div>
                  <div className="flex flex-col items-center border-l border-slate-700 pl-6">
                    <div className="text-[10px] text-slate-500 font-mono uppercase mb-1">COMP</div>
                    <div className="text-sm font-mono text-white flex items-center gap-2">
                      {project.progress}%
                      <div className="w-8 h-1 bg-slate-800 rounded-full overflow-hidden inline-block">
                        <div className="h-full rounded-full" style={{ width: `${project.progress}%`, backgroundColor: project.color }}></div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Right: sparkline */}
                <div className="w-32 md:w-48 shrink-0 flex items-center">
                  <Sparkline data={project.sparkline} color={project.color} />
                </div>
              </div>
              
              {/* Thin gold strip for Next action */}
              {project.nextAction && (
                <div className="border-t border-slate-800 bg-[#161a22] px-4 py-2 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <ChevronRight className="w-3.5 h-3.5 text-[hsl(45_90%_55%)] shrink-0" />
                    <div className="text-[10px] text-[hsl(45_90%_55%)] font-mono uppercase shrink-0">NEXT_ACTION</div>
                    <div className="text-xs text-slate-300 font-sans">{project.nextAction}</div>
                  </div>
                  <div className="text-[10px] font-mono text-slate-600 border border-slate-800 px-1.5 py-0.5 rounded">
                    ID: {project.name.substring(0,3).toUpperCase()}-{project.progress.toString().padStart(3,'0')}
                  </div>
                </div>
              )}
              {!project.nextAction && (
                <div className="border-t border-slate-800/50 bg-[#0d1424] px-4 py-2 flex items-center justify-end">
                  <div className="text-[10px] font-mono text-slate-600 border border-slate-800 px-1.5 py-0.5 rounded">
                    ID: {project.name.substring(0,3).toUpperCase()}-{project.progress.toString().padStart(3,'0')}
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
