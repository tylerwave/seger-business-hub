import { pgTable, text, serial, timestamp, integer, boolean } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const callLogsTable = pgTable("call_logs", {
  id: serial("id").primaryKey(),
  externalId: text("external_id").unique(),
  source: text("source").default("manual").notNull(),
  contactId: integer("contact_id"),
  contactName: text("contact_name").notNull(),
  phoneNumber: text("phone_number").notNull(),
  direction: text("direction").notNull(),
  status: text("status").notNull(),
  durationSeconds: integer("duration_seconds").default(0).notNull(),
  notes: text("notes"),
  followUpRequired: boolean("follow_up_required").default(false).notNull(),
  followUpAt: timestamp("follow_up_at", { withTimezone: true }),
  occurredAt: timestamp("occurred_at", { withTimezone: true }).defaultNow().notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  deletedAt: timestamp("deleted_at", { withTimezone: true }),
});

export const insertCallLogSchema = createInsertSchema(callLogsTable).omit({
  id: true,
  createdAt: true,
});
export type InsertCallLog = z.infer<typeof insertCallLogSchema>;
export type CallLog = typeof callLogsTable.$inferSelect;
