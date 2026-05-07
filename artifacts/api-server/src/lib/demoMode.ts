// Single source of truth for demo-mode detection. Set DEMO_MODE=true on the
// forked demo deployment to soft-disable outbound integrations (Gmail send,
// Google Calendar push) so a guest tester can click around freely without
// touching anyone's real inbox or calendar.
export function isDemoMode(): boolean {
  const v = (process.env["DEMO_MODE"] || "").toLowerCase();
  return v === "true" || v === "1" || v === "yes";
}
