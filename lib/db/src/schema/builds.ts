import { pgTable, text, serial, timestamp, integer, real, jsonb } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const buildsTable = pgTable("builds", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  description: text("description"),
  status: text("status").notNull().default("Idea"),
  progress: integer("progress").notNull().default(0),
  nextAction: text("next_action"),
  url: text("url"),
  color: text("color").notNull().default("hsl(190 90% 50%)"),
  commits: integer("commits").notNull().default(0),
  hours: real("hours").notNull().default(0),
  sparkline: jsonb("sparkline").$type<number[]>().notNull().default([]),
  sortOrder: integer("sort_order").notNull().default(0),
  lastTouchedAt: timestamp("last_touched_at", { withTimezone: true }).defaultNow().notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  deletedAt: timestamp("deleted_at", { withTimezone: true }),
});

export const insertBuildSchema = createInsertSchema(buildsTable).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
  deletedAt: true,
});
export type InsertBuild = z.infer<typeof insertBuildSchema>;
export type Build = typeof buildsTable.$inferSelect;
