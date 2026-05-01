export interface CalendarSourceInfo {
  label: string;
  color: string;
  bg: string;
  text: string;
}

const KNOWN: Record<string, { label: string; tone: string }> = {
  "tyleraisolutions@gmail.com": { label: "Tyler AI", tone: "amber" },
  "anthonytyler63@gmail.com": { label: "Personal", tone: "blue" },
};

const TONES: Record<string, { color: string; bg: string; text: string }> = {
  blue: { color: "bg-blue-500", bg: "bg-blue-500/10", text: "text-blue-700 dark:text-blue-300" },
  amber: { color: "bg-amber-500", bg: "bg-amber-500/10", text: "text-amber-700 dark:text-amber-300" },
  emerald: {
    color: "bg-emerald-500",
    bg: "bg-emerald-500/10",
    text: "text-emerald-700 dark:text-emerald-300",
  },
  rose: { color: "bg-rose-500", bg: "bg-rose-500/10", text: "text-rose-700 dark:text-rose-300" },
  violet: {
    color: "bg-violet-500",
    bg: "bg-violet-500/10",
    text: "text-violet-700 dark:text-violet-300",
  },
  slate: { color: "bg-slate-400", bg: "bg-slate-500/10", text: "text-slate-700 dark:text-slate-300" },
};

const FALLBACK_TONES: Array<keyof typeof TONES> = ["emerald", "rose", "violet", "slate"];
const fallbackAssignments = new Map<string, keyof typeof TONES>();

function deriveLabel(calendarId: string): string {
  if (calendarId.includes("@group.calendar.google.com")) return "Shared calendar";
  if (calendarId.includes("@")) return calendarId.split("@")[0];
  return calendarId;
}

function pickTone(calendarId: string): keyof typeof TONES {
  if (KNOWN[calendarId]) return KNOWN[calendarId].tone as keyof typeof TONES;
  if (!fallbackAssignments.has(calendarId)) {
    const tone = FALLBACK_TONES[fallbackAssignments.size % FALLBACK_TONES.length];
    fallbackAssignments.set(calendarId, tone);
  }
  return fallbackAssignments.get(calendarId)!;
}

export function calendarSourceInfo(
  calendarId: string | null | undefined,
  source?: string | null,
): CalendarSourceInfo | null {
  if (!calendarId) {
    if (source === "manual") return null;
    return null;
  }
  const tone = pickTone(calendarId);
  const palette = TONES[tone];
  const label = KNOWN[calendarId]?.label ?? deriveLabel(calendarId);
  return {
    label,
    color: palette.color,
    bg: palette.bg,
    text: palette.text,
  };
}
