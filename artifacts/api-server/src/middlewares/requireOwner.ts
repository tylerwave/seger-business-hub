import { type Request, type Response, type NextFunction } from "express";

export const OWNER_EMAIL = (process.env["OWNER_EMAIL"] || "tbssystems001@gmail.com").toLowerCase();

export function requireOwner(req: Request, res: Response, next: NextFunction) {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Sign in required" });
    return;
  }
  const email = (req.user.email || "").toLowerCase();
  if (email !== OWNER_EMAIL) {
    res.status(403).json({ error: "This dashboard is private to its owner." });
    return;
  }
  next();
}
