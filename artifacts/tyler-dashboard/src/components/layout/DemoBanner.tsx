import { Sparkles } from "lucide-react";

export function DemoBanner() {
  return (
    <div className="w-full bg-gradient-to-r from-amber-500 to-amber-600 text-amber-950 text-sm font-semibold px-4 py-2 flex items-center justify-center gap-2 shadow-sm">
      <Sparkles className="w-4 h-4" />
      <span>
        DEMO MODE — this is a sandbox copy. Data is fake and outgoing emails / calendar events are not actually sent.
      </span>
    </div>
  );
}
