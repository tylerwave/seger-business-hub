import { pgTable, text, serial, timestamp, integer, jsonb } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const documentsTable = pgTable("documents", {
  id: serial("id").primaryKey(),
  filename: text("filename").notNull(),
  contentType: text("content_type").notNull(),
  sizeBytes: integer("size_bytes").notNull().default(0),
  objectPath: text("object_path").notNull(),
  description: text("description"),
  tags: jsonb("tags").$type<string[]>().notNull().default([]),
  aiSummary: text("ai_summary"),
  aiDocType: text("ai_doc_type"),
  aiParties: text("ai_parties"),
  aiAmount: text("ai_amount"),
  aiDate: text("ai_date"),
  aiAnalyzedAt: timestamp("ai_analyzed_at", { withTimezone: true }),
  contactId: integer("contact_id"),
  buildId: integer("build_id"),
  projectFolderId: integer("project_folder_id"),
  callId: integer("call_id"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  deletedAt: timestamp("deleted_at", { withTimezone: true }),
});

export const insertDocumentSchema = createInsertSchema(documentsTable).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
  deletedAt: true,
  aiAnalyzedAt: true,
});
export type InsertDocument = z.infer<typeof insertDocumentSchema>;
export type Document = typeof documentsTable.$inferSelect;
