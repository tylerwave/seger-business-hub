import { pgTable, text, serial, timestamp, uniqueIndex } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const integrationSyncTable = pgTable(
  "integration_sync",
  {
    id: serial("id").primaryKey(),
    provider: text("provider").notNull(),
    cursor: text("cursor"),
    lastSyncedAt: timestamp("last_synced_at", { withTimezone: true }).defaultNow().notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [uniqueIndex("integration_sync_provider_unique").on(t.provider)],
);

export const insertIntegrationSyncSchema = createInsertSchema(integrationSyncTable).omit({
  id: true,
  createdAt: true,
});
export type InsertIntegrationSync = z.infer<typeof insertIntegrationSyncSchema>;
export type IntegrationSync = typeof integrationSyncTable.$inferSelect;
