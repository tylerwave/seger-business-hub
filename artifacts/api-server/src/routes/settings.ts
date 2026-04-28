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
  businessName: "Tyler AI Business Solutions",
  email: "tbssystems001@gmail.com",
  phone: "803-795-8942",
  location: "Elgin, SC",
  website: "http://tyler-buisness-solutions.replit.app",
  defaultEmailClient: "System default (mailto)",
};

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
    ] as const) {
      if (typeof req.body?.[key] === "string") data[key] = req.body[key];
    }
    if (typeof data["defaultEmailClient"] === "string") {
      data["defaultEmailClient"] = normalizeClient(data["defaultEmailClient"] as string);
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
    });
  } catch (e) {
    next(e);
  }
});

export default router;
