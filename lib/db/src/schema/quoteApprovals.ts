import { pgTable, serial, integer, text, timestamp, jsonb, index } from "drizzle-orm/pg-core";

// Retain the sent offer independently of later invoice edits.
export const quoteApprovalsTable = pgTable("quote_approvals", {
  id: serial("id").primaryKey(),
  // No cascading FK: evidence must survive an owner's permanent invoice deletion.
  invoiceId: integer("invoice_id").notNull(),
  tokenHash: text("token_hash").notNull().unique(),
  recipient: text("recipient").notNull(),
  snapshot: jsonb("snapshot").$type<Record<string, unknown>>().notNull(),
  offerHash: text("offer_hash").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  revokedAt: timestamp("revoked_at", { withTimezone: true }),
  acceptedAt: timestamp("accepted_at", { withTimezone: true }),
  signerName: text("signer_name"),
  acceptanceText: text("acceptance_text"),
  acceptedIp: text("accepted_ip"),
  acceptedUserAgent: text("accepted_user_agent"),
  acceptedInvoiceNumber: text("accepted_invoice_number"),
}, table => [index("quote_approvals_invoice_id_idx").on(table.invoiceId)]);
