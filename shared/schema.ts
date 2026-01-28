import { sql } from "drizzle-orm";
import { pgTable, text, date, timestamp, real } from "drizzle-orm/pg-core";
import { createInsertSchema, createSelectSchema } from "drizzle-zod";
import { z } from "zod";

export const plans = pgTable("plans", {
  id: text("id").primaryKey(),
  title: text("title").notNull(),
  startDate: date("start_date").notNull(),
  endDate: date("end_date").notNull(),
  editSecret: text("edit_secret").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

export const activities = pgTable("activities", {
  id: text("id").primaryKey(),
  planId: text("plan_id")
    .notNull()
    .references(() => plans.id, { onDelete: "cascade" }),
  date: date("date").notNull(),
  time: text("time").notNull(),
  place: text("place").notNull(),
  placeId: text("place_id"),
  latitude: real("latitude"),
  longitude: real("longitude"),
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertPlanSchema = createInsertSchema(plans).pick({
  title: true,
  startDate: true,
  endDate: true,
});

export const insertActivitySchema = createInsertSchema(activities).pick({
  date: true,
  time: true,
  place: true,
  placeId: true,
  latitude: true,
  longitude: true,
  notes: true,
});

export type Plan = typeof plans.$inferSelect;
export type InsertPlan = z.infer<typeof insertPlanSchema>;
export type Activity = typeof activities.$inferSelect;
export type InsertActivity = z.infer<typeof insertActivitySchema>;

// API response types
export interface PlanWithActivities {
  plan: Omit<Plan, "editSecret">;
  activities: Activity[];
}

export interface CreatePlanResponse {
  planId: string;
  editSecret: string;
}
