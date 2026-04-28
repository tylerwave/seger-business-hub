import { ReplitConnectors } from "@replit/connectors-sdk";
import { db, integrationSyncTable, type InsertIntegrationSync } from "@workspace/db";
import { eq, sql } from "drizzle-orm";

export const connectors: ReplitConnectors = new ReplitConnectors();

export async function isConnectorAvailable(name: string): Promise<boolean> {
  try {
    const r: Response = await connectors.proxy(name, "/", { method: "GET" });
    return r.status !== 401 && r.status !== 403;
  } catch {
    return false;
  }
}

export async function getSyncState(provider: string) {
  const [row] = await db
    .select()
    .from(integrationSyncTable)
    .where(eq(integrationSyncTable.provider, provider));
  return row;
}

export async function setSyncState(values: InsertIntegrationSync) {
  await db
    .insert(integrationSyncTable)
    .values({ ...values, lastSyncedAt: new Date() })
    .onConflictDoUpdate({
      target: integrationSyncTable.provider,
      set: {
        cursor: values.cursor ?? sql`${integrationSyncTable.cursor}`,
        lastSyncedAt: new Date(),
      },
    });
}
