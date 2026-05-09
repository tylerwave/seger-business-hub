import { Router, type IRouter } from "express";
import { db, profileTable } from "@workspace/db";
import { eq } from "drizzle-orm";

const router: IRouter = Router();

const VALID_CLIENTS = [
  "System default (mailto)",
  "Gmail in browser",
  "Outlook web",
] as const;

function normalizeClient(value: string | null | undefined): string {
  if (!value) return "System default (mailto)";
  return (VALID_CLIENTS as readonly string[]).includes(value)
    ? value
    : "System default (mailto)";
}

const DEFAULT_PROFILE = {
  ownerName: "Anthony R. Tyler",
  businessName: "Tyler AI Solutions, LLC",
  email: "tyleraisolutions@gmail.com",
  phone: "803-795-8942",
  location: "Elgin, SC",
  website: "http://tyler-buisness-solutions.replit.app",
  defaultEmailClient: "System default (mailto)",
  timezone: "America/New_York",
};

function isValidTimezone(tz: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

async function loadProfile() {
  const [row] = await db.select().from(profileTable).limit(1);
  if (row) return row;
  const [inserted] = await db.insert(profileTable).values(DEFAULT_PROFILE).returning();
  return inserted!;
}

router.get("/settings/profile", async (_req, res, next) => {
  try {
    const p = await loadProfile();
    res.json({
      ownerName: p.ownerName,
      businessName: p.businessName,
      email: p.email,
      phone: p.phone,
      location: p.location,
      website: p.website,
      defaultEmailClient: normalizeClient(p.defaultEmailClient),
      timezone: p.timezone || "America/New_York",
    });
  } catch (e) {
    next(e);
  }
});

router.patch("/settings/profile", async (req, res, next) => {
  try {
    const p = await loadProfile();
    const data: Record<string, unknown> = {};
    for (const key of [
      "ownerName",
      "businessName",
      "email",
      "phone",
      "location",
      "website",
      "defaultEmailClient",
      "timezone",
    ] as const) {
      if (typeof req.body?.[key] === "string") data[key] = req.body[key];
    }
    if (typeof data["defaultEmailClient"] === "string") {
      data["defaultEmailClient"] = normalizeClient(data["defaultEmailClient"] as string);
    }
    if (typeof data["timezone"] === "string" && !isValidTimezone(data["timezone"] as string)) {
      res.status(400).json({ error: { code: "invalid_timezone", message: "Unknown IANA timezone identifier." } });
      return;
    }
    const [updated] = await db
      .update(profileTable)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(profileTable.id, p.id))
      .returning();
    res.json({
      ownerName: updated!.ownerName,
      businessName: updated!.businessName,
      email: updated!.email,
      phone: updated!.phone,
      location: updated!.location,
      website: updated!.website,
      defaultEmailClient: normalizeClient(updated!.defaultEmailClient),
      timezone: updated!.timezone || "America/New_York",
    });
  } catch (e) {
    next(e);
  }
});

export default router;
