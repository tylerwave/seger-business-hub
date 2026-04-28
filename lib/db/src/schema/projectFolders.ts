import { pgTable, text, serial, timestamp, integer } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const projectFoldersTable = pgTable("project_folders", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  parentId: integer("parent_id"),
  color: text("color"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  deletedAt: timestamp("deleted_at", { withTimezone: true }),
});

export const insertProjectFolderSchema = createInsertSchema(projectFoldersTable).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});
export type InsertProjectFolder = z.infer<typeof insertProjectFolderSchema>;
export type ProjectFolder = typeof projectFoldersTable.$inferSelect;
