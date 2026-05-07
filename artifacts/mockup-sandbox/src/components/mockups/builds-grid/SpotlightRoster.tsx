import React from "react";
import { Search, Plus, Terminal, Activity, GitCommit, Clock, ExternalLink, ChevronRight, BarChart3, Radio, Database } from "lucide-react";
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

  const colorId = color.replace(/[^a-zA-Z0-9]/g, "");

  return (
    <svg viewBox="0 0 100 100" className="w-full h-full preserve-aspect-none overflow-visible" preserveAspectRatio="none">
      <defs>
        <linearGradient id={`grad-${colorId}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.25" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <polyline points={`0,100 ${points} 100,100`} fill={`url(#grad-${colorId})`} />
      <polyline points={points} fill="none" stroke={color} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function SpotlightRoster() {
  const spotlightProject = projects[0];
  const rosterProjects = projects.slice(1);

  return (
    <div className="min-h-screen bg-[#0a0f1a] text-slate-300 font-sans p-8 overflow-x-hidden selection:bg-[#00d0ff] selection:text-[#0a0f1a]">
      <link href="https://fonts.googleapis.com/css2?family=Space+Mono:ital,wght@0,400;0,700;1,400&family=Outfit:wght@300;400;500;600;700&display=swap" rel="stylesheet" />
      <style dangerouslySetInnerHTML={{ __html: `
        .font-mono { font-family: 'Space Mono', monospace; }
        .font-sans { font-family: 'Outfit', sans-serif; }
        .bg-grid { background-size: 40px 40px; background-image: linear-gradient(to right, rgba(255, 255, 255, 0.03) 1px, transparent 1px), linear-gradient(to bottom, rgba(255, 255, 255, 0.03) 1px, transparent 1px); }
        .crt-overlay::before { content: " "; display: block; position: fixed; top: 0; left: 0; bottom: 0; right: 0; background: linear-gradient(rgba(18, 16, 16, 0) 50%, rgba(0, 0, 0, 0.1) 50%), linear-gradient(90deg, rgba(255, 0, 0, 0.03), rgba(0, 255, 0, 0.01), rgba(0, 0, 255, 0.03)); z-index: 50; background-size: 100% 2px, 3px 100%; pointer-events: none; }
        .spotlight-gradient { background: radial-gradient(circle at top right, rgba(0, 208, 255, 0.15) 0%, transparent 60%); }
      `}} />

      <div className="crt-overlay fixed inset-0 pointer-events-none mix-blend-overlay opacity-30"></div>
      <div className="fixed inset-0 bg-grid pointer-events-none"></div>

      <div className="max-w-7xl mx-auto relative z-10">
        <header className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8 border-b border-slate-800 pb-6">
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

        {/* SPOTLIGHT HERO */}
        <div className="mb-10">
          <div className="flex items-center gap-2 mb-4">
            <Activity className="w-4 h-4 text-[#00d0ff] animate-pulse" />
            <h2 className="text-sm font-mono text-[#00d0ff] uppercase tracking-widest">Priority 0 / Active Focus</h2>
          </div>
          
          <div className="relative bg-[#0d1424] border border-[#00d0ff]/40 shadow-[0_0_40px_rgba(0,208,255,0.08)] rounded-sm overflow-hidden flex flex-col lg:flex-row">
            <div className="absolute inset-0 spotlight-gradient pointer-events-none"></div>
            
            <div className="lg:w-5/12 p-8 flex flex-col border-b lg:border-b-0 lg:border-r border-slate-800 relative z-10 bg-[#0d1424]/60 backdrop-blur-sm">
              <div className="flex items-center justify-between mb-6">
                <Badge variant="outline" className="font-mono bg-[#00d0ff]/10 text-[#00d0ff] border-[#00d0ff]/30 uppercase tracking-widest text-xs py-1">
                  <span className="relative flex h-2 w-2 mr-2">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 bg-[#00d0ff]"></span>
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-[#00d0ff]"></span>
                  </span>
                  {spotlightProject.status}
                </Badge>
                <div className="text-xs font-mono text-slate-500 uppercase flex items-center gap-1">
                  <Radio className="w-3 h-3" />
                  ID: {spotlightProject.name.substring(0,3).toUpperCase()}-092
                </div>
              </div>
              
              <h2 className="text-3xl font-bold text-white mb-2 leading-tight">{spotlightProject.name}</h2>
              <p className="text-slate-400 mb-8">{spotlightProject.description}</p>
              
              <div className="grid grid-cols-2 gap-4 mb-auto">
                <div className="bg-slate-900/60 border border-slate-800 p-4 rounded-sm">
                  <div className="text-xs text-slate-500 font-mono uppercase mb-2 flex items-center gap-1.5">
                    <GitCommit className="w-3.5 h-3.5 text-[#00d0ff]" /> CMTS_VOL
                  </div>
                  <div className="text-2xl font-mono text-white">{spotlightProject.commits}</div>
                </div>
                <div className="bg-slate-900/60 border border-slate-800 p-4 rounded-sm">
                  <div className="text-xs text-slate-500 font-mono uppercase mb-2 flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-[#00d0ff]" /> T_LOGGED
                  </div>
                  <div className="text-2xl font-mono text-white">{spotlightProject.hours}<span className="text-sm text-slate-500 ml-1">HRS</span></div>
                </div>
                <div className="col-span-2 bg-slate-900/60 border border-slate-800 p-4 rounded-sm">
                  <div className="text-xs text-slate-500 font-mono uppercase mb-2 flex items-center gap-1.5">
                    <Database className="w-3.5 h-3.5 text-[#00d0ff]" /> L_TOUCHED
                  </div>
                  <div className="text-lg font-mono text-slate-300">{spotlightProject.touched}</div>
                </div>
              </div>
            </div>

            <div className="lg:w-7/12 p-8 flex flex-col relative">
              <div className="flex justify-between items-center mb-6">
                <div className="text-sm font-mono text-slate-400 uppercase tracking-widest">Telemetry / Momentum</div>
                <div className="flex items-center gap-3">
                  <span className="font-mono text-4xl font-bold text-white">{spotlightProject.progress}%</span>
                </div>
              </div>

              <div className="h-1 w-full bg-slate-900 rounded-none overflow-hidden mb-8 border-b border-slate-800/50">
                <div className="h-full bg-[#00d0ff] relative" style={{ width: `${spotlightProject.progress}%` }}>
                  <div className="absolute top-0 right-0 bottom-0 w-10 bg-white/30 blur-[2px]"></div>
                </div>
              </div>

              <div className="h-32 mb-8">
                <Sparkline data={spotlightProject.sparkline} color={spotlightProject.color} />
              </div>

              <div className="mt-auto">
                <div className="bg-[#453715]/30 border border-[#b38a22]/50 p-4 rounded-sm flex items-center gap-4 relative overflow-hidden group hover:bg-[#453715]/40 transition-colors">
                  <div className="absolute left-0 top-0 bottom-0 w-1 bg-[#b38a22]"></div>
                  <ChevronRight className="w-6 h-6 text-[#b38a22]" />
                  <div className="flex-1">
                    <div className="text-xs text-[#b38a22] font-mono uppercase tracking-widest mb-1 font-bold">NEXT_ACTION_REQ</div>
                    <div className="text-lg text-white">{spotlightProject.nextAction}</div>
                  </div>
                  <Button variant="ghost" className="text-[#b38a22] hover:text-[#ffd966] hover:bg-transparent font-mono tracking-widest text-xs uppercase opacity-0 group-hover:opacity-100 transition-opacity">
                    Execute <ExternalLink className="w-3 h-3 ml-2" />
                  </Button>
                </div>
              </div>
              
              {spotlightProject.url && (
                <div className="absolute top-8 right-8 text-xs font-mono border border-slate-800 bg-slate-900/50 px-3 py-1.5 rounded-sm hover:border-[#00d0ff]/50 transition-colors">
                  <a href="#" className="flex items-center gap-2 text-slate-300 hover:text-white">
                    {spotlightProject.url} <ExternalLink className="w-3 h-3 text-[#00d0ff]" />
                  </a>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* ROSTER / BENCH */}
        <div>
          <div className="flex items-center gap-2 mb-4 px-1">
            <h2 className="text-sm font-mono text-slate-500 uppercase tracking-widest">Fleet Roster / Background Tasks</h2>
            <div className="h-px bg-slate-800 flex-1 ml-4"></div>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-4">
            {rosterProjects.map((project, idx) => (
              <div key={idx} className="group bg-[#0d1424] border border-slate-800 hover:border-slate-600 transition-colors duration-300 rounded-sm overflow-hidden flex flex-col h-full">
                <div className="h-1 w-full" style={{ backgroundColor: project.color }}></div>
                
                <div className="p-4 flex flex-col flex-1">
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex items-center gap-1.5">
                      <span className="relative flex h-2 w-2">
                        {project.status === "Building" ? (
                          <span className="animate-ping absolute inline-flex h-full w-full rounded-full opacity-75" style={{ backgroundColor: project.color }}></span>
                        ) : null}
                        <span className="relative inline-flex rounded-full h-2 w-2" style={{ backgroundColor: project.color }}></span>
                      </span>
                      <h3 className="font-bold text-white text-sm truncate group-hover:text-white/90 transition-colors" title={project.name}>{project.name}</h3>
                    </div>
                  </div>
                  
                  <div className="text-xs font-mono text-slate-400 mb-4 flex items-center justify-between">
                    <span className="uppercase" style={{ color: project.color }}>{project.status}</span>
                    <span className="text-white">{project.progress}%</span>
                  </div>
                  
                  <div className="h-10 mb-4 opacity-50 group-hover:opacity-100 transition-opacity">
                    <Sparkline data={project.sparkline} color={project.color} />
                  </div>
                  
                  <div className="mt-auto pt-3 border-t border-slate-800/50">
                    <div className="text-[10px] text-slate-500 font-mono uppercase mb-1 flex items-center justify-between">
                      <span>NEXT_ACT</span>
                      <span className="text-slate-600">{project.touched}</span>
                    </div>
                    <div className="text-xs text-slate-300 line-clamp-1 group-hover:text-white transition-colors" title={project.nextAction || 'None'}>
                      {project.nextAction || <span className="italic opacity-50">None pending</span>}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
