import { pgTable, text, serial, timestamp } from "drizzle-orm/pg-core";

export const profileTable = pgTable("profile", {
  id: serial("id").primaryKey(),
  ownerName: text("owner_name").notNull(),
  businessName: text("business_name").notNull(),
  email: text("email").notNull(),
  phone: text("phone").notNull(),
  location: text("location").notNull(),
  website: text("website").notNull(),
  defaultEmailClient: text("default_email_client").default("default").notNull(),
  timezone: text("timezone").default("America/New_York").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export type Profile = typeof profileTable.$inferSelect;
