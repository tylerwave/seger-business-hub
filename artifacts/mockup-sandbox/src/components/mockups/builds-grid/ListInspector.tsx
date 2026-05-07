import React, { useState } from "react";
import { Search, Plus, Terminal, Activity, GitCommit, Clock, ExternalLink, ChevronRight, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";

const projects = [
  {
    id: "tyler",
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
    id: "voicebox",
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
    id: "forge",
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
    id: "cards",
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
    id: "pulse",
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
    id: "echo",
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

const timeline = [
  { id: 1, text: "Pushed: fix Twilio webhook signature validation", time: "2h ago", type: "commit" },
  { id: 2, text: "Deployed to production (v1.0.42)", time: "5h ago", type: "deploy" },
  { id: 3, text: "Updated env vars for Twilio SID", time: "1d ago", type: "config" },
  { id: 4, text: "Added audio streaming feature flag", time: "2d ago", type: "commit" }
];

function Sparkline({ data, color, height = "h-8", preserve = "preserve-aspect-none" }: { data: number[]; color: string, height?: string, preserve?: string }) {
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
    <svg viewBox="0 0 100 100" className={`w-full ${height} ${preserve} overflow-visible`}>
      <defs>
        <linearGradient id={`grad-${color.replace(/[^a-zA-Z0-9]/g, '')}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.2" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <polyline points={`0,100 ${points} 100,100`} fill={`url(#grad-${color.replace(/[^a-zA-Z0-9]/g, '')})`} />
      <polyline points={points} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function ListInspector() {
  const [selectedId, setSelectedId] = useState("voicebox");
  const selected = projects.find(p => p.id === selectedId) || projects[1];

  return (
    <div className="h-screen bg-[#0a0f1a] text-slate-300 font-sans flex flex-col overflow-hidden selection:bg-[#00d0ff] selection:text-[#0a0f1a]">
      <link href="https://fonts.googleapis.com/css2?family=Space+Mono:ital,wght@0,400;0,700;1,400&family=Outfit:wght@300;400;500;600;700&display=swap" rel="stylesheet" />
      <style dangerouslySetInnerHTML={{ __html: `
        .font-mono { font-family: 'Space Mono', monospace; }
        .font-sans { font-family: 'Outfit', sans-serif; }
        .bg-grid { background-size: 40px 40px; background-image: linear-gradient(to right, rgba(255, 255, 255, 0.03) 1px, transparent 1px), linear-gradient(to bottom, rgba(255, 255, 255, 0.03) 1px, transparent 1px); }
        .crt-overlay::before { content: " "; display: block; position: fixed; top: 0; left: 0; bottom: 0; right: 0; background: linear-gradient(rgba(18, 16, 16, 0) 50%, rgba(0, 0, 0, 0.1) 50%), linear-gradient(90deg, rgba(255, 0, 0, 0.03), rgba(0, 255, 0, 0.01), rgba(0, 0, 255, 0.03)); z-index: 50; background-size: 100% 2px, 3px 100%; pointer-events: none; }
      `}} />

      <div className="crt-overlay fixed inset-0 pointer-events-none mix-blend-overlay opacity-30"></div>
      <div className="fixed inset-0 bg-grid pointer-events-none"></div>

      {/* Header */}
      <header className="flex items-center justify-between px-6 py-4 border-b border-slate-800 z-10 bg-[#0a0f1a]/80 backdrop-blur-md shrink-0">
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-3">
            <Terminal className="w-6 h-6 text-[#00d0ff]" />
            <h1 className="text-xl font-bold text-white uppercase tracking-widest">Builds</h1>
            <Badge variant="outline" className="font-mono bg-slate-900 border-slate-700 text-[#00d0ff] px-2 py-0.5 rounded-sm ml-2">SYS_OK</Badge>
          </div>
          <div className="h-6 w-px bg-slate-800 mx-2"></div>
          <p className="text-slate-500 font-mono text-xs tracking-wide uppercase hidden sm:block">Command Center / Inspector</p>
        </div>
        
        <div className="flex items-center gap-4">
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
            <Input 
              placeholder="QUERY BUILDS..." 
              className="pl-9 bg-slate-900/50 border-slate-700 text-white font-mono placeholder:text-slate-600 focus-visible:ring-[#00d0ff] w-48 lg:w-64 h-9 rounded-sm"
            />
          </div>
          <Button className="bg-[#00d0ff] hover:bg-[#00a8cc] text-[#0a0f1a] font-bold font-mono tracking-wider h-9 px-4 rounded-sm">
            <Plus className="w-4 h-4 mr-2" />
            INIT
          </Button>
        </div>
      </header>

      {/* Main Content */}
      <div className="flex flex-1 overflow-hidden relative z-10">
        
        {/* Left Rail - List */}
        <div className="w-72 md:w-80 border-r border-slate-800 flex flex-col bg-[#0a0f1a]/95 backdrop-blur shrink-0 overflow-y-auto no-scrollbar">
          <div className="p-3 border-b border-slate-800/50">
            <div className="text-[10px] font-mono text-slate-500 uppercase tracking-widest pl-2">Active Projects ({projects.length})</div>
          </div>
          <div className="flex-1 p-2 space-y-1">
            {projects.map((project) => {
              const isSelected = project.id === selectedId;
              return (
                <button
                  key={project.id}
                  onClick={() => setSelectedId(project.id)}
                  className={`w-full text-left p-3 rounded-sm transition-all duration-200 border flex flex-col gap-2 ${
                    isSelected 
                      ? 'bg-slate-800/80 border-[#00d0ff]/50 shadow-[0_0_15px_rgba(0,208,255,0.1)]' 
                      : 'bg-transparent border-transparent hover:bg-slate-900/50 hover:border-slate-800'
                  }`}
                >
                  <div className="flex items-start justify-between w-full">
                    <div className="flex items-center gap-2 truncate">
                      <span className="relative flex h-2 w-2 shrink-0">
                        {project.status === "Live" || project.status === "Building" ? (
                          <span className="animate-ping absolute inline-flex h-full w-full rounded-full opacity-75" style={{ backgroundColor: project.color }}></span>
                        ) : null}
                        <span className="relative inline-flex rounded-full h-2 w-2" style={{ backgroundColor: project.color }}></span>
                      </span>
                      <span className={`font-semibold truncate ${isSelected ? 'text-white' : 'text-slate-300'}`}>
                        {project.name}
                      </span>
                    </div>
                    <span className="text-[10px] font-mono text-slate-500 whitespace-nowrap shrink-0">{project.progress}%</span>
                  </div>
                  <div className="flex items-center justify-between w-full pl-4">
                    <span className="text-xs text-slate-500 font-mono truncate">{project.touched}</span>
                    <div className="w-12 h-3 opacity-50">
                      <Sparkline data={project.sparkline} color={isSelected ? '#00d0ff' : project.color} />
                    </div>
                  </div>
                </button>
              )
            })}
          </div>
        </div>

        {/* Right Pane - Detail */}
        <div className="flex-1 overflow-y-auto bg-gradient-to-b from-[#0d1424] to-[#0a0f1a] relative">
          
          {/* Large Cover Gradient */}
          <div className="h-48 w-full relative">
            <div className="absolute inset-0 bg-gradient-to-br from-slate-900 via-slate-900 to-black overflow-hidden">
              <div className="absolute inset-0 opacity-20" style={{
                background: `radial-gradient(circle at 70% 30%, ${selected.color}, transparent 60%)`
              }}></div>
              <div className="absolute inset-0 bg-grid opacity-30"></div>
            </div>
            <div className="absolute bottom-0 left-0 w-full h-24 bg-gradient-to-t from-[#0d1424] to-transparent"></div>
            
            <div className="absolute bottom-0 left-8 translate-y-1/3">
              <div className="w-20 h-20 bg-slate-900 border border-slate-700 rounded-xl flex items-center justify-center shadow-xl shadow-black/50">
                <div className="w-12 h-12 rounded bg-gradient-to-tr from-slate-800 to-slate-700 flex items-center justify-center border border-slate-600">
                  <Terminal className="w-6 h-6 text-slate-400" />
                </div>
              </div>
            </div>
          </div>

          <div className="px-8 pt-16 pb-12 max-w-4xl">
            {/* Header section */}
            <div className="flex flex-col md:flex-row md:items-start justify-between gap-6 mb-10">
              <div>
                <div className="flex items-center gap-3 mb-2">
                  <h2 className="text-4xl font-bold text-white tracking-tight">{selected.name}</h2>
                  <Badge variant="outline" className="font-mono bg-slate-900 border border-slate-700 uppercase tracking-wider px-2 py-0.5 rounded-sm" style={{ color: selected.color, borderColor: `${selected.color}40` }}>
                    {selected.status}
                  </Badge>
                </div>
                <p className="text-lg text-slate-400 max-w-2xl">{selected.description}</p>
                <div className="text-[10px] font-mono text-slate-600 mt-2 uppercase tracking-widest">
                  ID: {selected.name.substring(0,3).toUpperCase()}-{selected.progress.toString().padStart(3,'0')} // LOC: EU-WEST
                </div>
              </div>

              {selected.url && (
                <a href="#" className="inline-flex items-center gap-2 bg-slate-900 hover:bg-slate-800 text-white border border-slate-700 px-4 py-2 rounded-sm font-mono text-sm transition-colors group whitespace-nowrap">
                  <span className="group-hover:text-[#00d0ff] transition-colors">{selected.url}</span>
                  <ExternalLink className="w-4 h-4 text-slate-500 group-hover:text-[#00d0ff] transition-colors" />
                </a>
              )}
            </div>

            {/* Sparkline & Progress */}
            <div className="bg-slate-900/30 border border-slate-800 rounded-sm p-6 mb-8 backdrop-blur-sm relative overflow-hidden">
              <div className="absolute top-0 right-0 w-64 h-64 bg-[#00d0ff] opacity-[0.02] blur-3xl rounded-full"></div>
              
              <div className="flex justify-between items-end mb-4">
                <div>
                  <h3 className="text-xs font-mono text-slate-500 uppercase tracking-widest mb-1">Momentum</h3>
                  <div className="text-2xl font-mono text-white flex items-baseline gap-2">
                    {selected.progress}% <span className="text-sm text-slate-500">COMPLETED</span>
                  </div>
                </div>
              </div>
              
              <div className="h-2 w-full bg-slate-900 rounded-full overflow-hidden mb-6 border border-slate-800">
                <div className="h-full rounded-full transition-all duration-1000" style={{ width: `${selected.progress}%`, backgroundColor: selected.color }}></div>
              </div>

              <div className="h-32 w-full">
                <Sparkline data={selected.sparkline} color={selected.color} height="h-32" preserve="none" />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
              {/* KPI Grid */}
              <div className="md:col-span-2 grid grid-cols-2 gap-4">
                <div className="bg-slate-900/30 border border-slate-800 rounded-sm p-5 flex flex-col justify-center">
                  <div className="text-[10px] text-slate-500 font-mono uppercase mb-2 flex items-center gap-1.5"><GitCommit className="w-3.5 h-3.5" /> Commits</div>
                  <div className="text-3xl font-mono text-white">{selected.commits}</div>
                </div>
                <div className="bg-slate-900/30 border border-slate-800 rounded-sm p-5 flex flex-col justify-center">
                  <div className="text-[10px] text-slate-500 font-mono uppercase mb-2 flex items-center gap-1.5"><Clock className="w-3.5 h-3.5" /> Hours Logged</div>
                  <div className="text-3xl font-mono text-white">{selected.hours.toFixed(1)}</div>
                </div>
                <div className="col-span-2 bg-slate-900/30 border border-slate-800 rounded-sm p-5 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-slate-800 flex items-center justify-center border border-slate-700">
                      <Activity className="w-5 h-5 text-[#00d0ff]" />
                    </div>
                    <div>
                      <div className="text-[10px] text-slate-500 font-mono uppercase mb-1">Last Touched</div>
                      <div className="text-sm font-mono text-slate-300">{selected.touched}</div>
                    </div>
                  </div>
                  <Button variant="outline" className="font-mono text-xs h-8 border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-300 rounded-sm">
                    VIEW LOGS
                  </Button>
                </div>
              </div>

              {/* Next Action Callout */}
              <div className="bg-slate-900/80 border border-slate-700 shadow-[0_0_30px_rgba(0,0,0,0.5)] rounded-sm p-6 flex flex-col">
                <div className="text-[10px] text-slate-500 font-mono uppercase tracking-widest mb-4">Focus Target</div>
                {selected.nextAction ? (
                  <>
                    <div className="flex-1 flex flex-col justify-center">
                      <p className="text-lg text-white font-medium mb-6 leading-snug border-l-2 pl-4" style={{ borderColor: 'hsl(45 90% 55%)' }}>
                        {selected.nextAction}
                      </p>
                    </div>
                    <Button className="w-full bg-[hsl(45,90%,55%)] hover:bg-[hsl(45,90%,50%)] text-black font-bold font-mono rounded-sm tracking-wider h-10">
                      <CheckCircle2 className="w-4 h-4 mr-2" />
                      EXECUTE
                    </Button>
                  </>
                ) : (
                  <div className="flex-1 flex flex-col justify-center items-center text-center opacity-50">
                    <CheckCircle2 className="w-8 h-8 text-slate-500 mb-2" />
                    <p className="text-sm text-slate-400 font-mono">No pending actions.</p>
                  </div>
                )}
              </div>
            </div>

            {/* Timeline */}
            <div>
              <h3 className="text-xs font-mono text-slate-500 uppercase tracking-widest mb-4">Recent Activity</h3>
              <div className="space-y-4">
                {timeline.map((item, i) => (
                  <div key={item.id} className="flex gap-4 group">
                    <div className="flex flex-col items-center">
                      <div className={`w-2 h-2 rounded-full mt-1.5 border-2 ${
                        item.type === 'deploy' ? 'bg-[#00d0ff] border-[#00d0ff]' : 
                        item.type === 'config' ? 'bg-[hsl(45,90%,55%)] border-[hsl(45,90%,55%)]' : 
                        'bg-slate-800 border-slate-600 group-hover:border-slate-400'
                      }`}></div>
                      {i !== timeline.length - 1 && <div className="w-px h-full bg-slate-800 mt-2"></div>}
                    </div>
                    <div className="pb-4 flex-1">
                      <div className="bg-slate-900/30 border border-slate-800/50 rounded-sm px-4 py-3 flex items-center justify-between">
                        <span className="text-sm text-slate-300 font-mono">{item.text}</span>
                        <span className="text-xs font-mono text-slate-500 shrink-0">{item.time}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

          </div>
        </div>
      </div>
    </div>
  );
}
