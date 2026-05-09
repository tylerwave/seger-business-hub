import { type Request, type Response, type NextFunction } from "express";

// Comma-separated list of emails allowed to sign in. Defaults to Seger's
// Yellow Rose Swag & Design Google account.
const DEFAULT_OWNER_EMAILS = "yellowroseswag@gmail.com";

export const OWNER_EMAILS: ReadonlySet<string> = new Set(
  (process.env["OWNER_EMAIL"] || DEFAULT_OWNER_EMAILS)
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean),
);

// Back-compat export for any code that imports the singular form.
export const OWNER_EMAIL: string = [...OWNER_EMAILS][0] ?? "";

export function requireOwner(req: Request, res: Response, next: NextFunction) {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Sign in required" });
    return;
  }
  const email = (req.user.email || "").toLowerCase();
  if (!OWNER_EMAILS.has(email)) {
    res.status(403).json({ error: "This dashboard is private to its owner." });
    return;
  }
  next();
}
