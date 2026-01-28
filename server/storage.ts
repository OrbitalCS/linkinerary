import { nanoid } from "nanoid";
import { eq, asc } from "drizzle-orm";
import { db } from "./db";
import {
  plans,
  activities,
  type Plan,
  type Activity,
  type InsertPlan,
  type InsertActivity,
} from "@shared/schema";

export interface IStorage {
  // Plans
  createPlan(data: InsertPlan): Promise<{ planId: string; editSecret: string }>;
  getPlan(id: string): Promise<Plan | undefined>;
  getPlanWithActivities(
    id: string
  ): Promise<{ plan: Omit<Plan, "editSecret">; activities: Activity[] } | undefined>;
  verifyEditSecret(planId: string, editSecret: string): Promise<boolean>;

  // Activities
  createActivity(
    planId: string,
    data: InsertActivity
  ): Promise<Activity>;
  updateActivity(
    id: string,
    data: Partial<InsertActivity>
  ): Promise<Activity | undefined>;
  deleteActivity(id: string): Promise<boolean>;
  getActivity(id: string): Promise<Activity | undefined>;
}

export class DatabaseStorage implements IStorage {
  async createPlan(
    data: InsertPlan
  ): Promise<{ planId: string; editSecret: string }> {
    const planId = nanoid(10);
    const editSecret = nanoid(24);

    await db.insert(plans).values({
      id: planId,
      title: data.title,
      startDate: data.startDate,
      endDate: data.endDate,
      editSecret,
    });

    return { planId, editSecret };
  }

  async getPlan(id: string): Promise<Plan | undefined> {
    const result = await db.select().from(plans).where(eq(plans.id, id));
    return result[0];
  }

  async getPlanWithActivities(
    id: string
  ): Promise<{ plan: Omit<Plan, "editSecret">; activities: Activity[] } | undefined> {
    const plan = await this.getPlan(id);
    if (!plan) return undefined;

    const planActivities = await db
      .select()
      .from(activities)
      .where(eq(activities.planId, id))
      .orderBy(asc(activities.date), asc(activities.time));

    const { editSecret, ...planWithoutSecret } = plan;
    return {
      plan: planWithoutSecret,
      activities: planActivities,
    };
  }

  async verifyEditSecret(planId: string, editSecret: string): Promise<boolean> {
    const plan = await this.getPlan(planId);
    return plan?.editSecret === editSecret;
  }

  async createActivity(
    planId: string,
    data: InsertActivity
  ): Promise<Activity> {
    const id = nanoid(10);
    const now = new Date();

    const result = await db
      .insert(activities)
      .values({
        id,
        planId,
        date: data.date,
        time: data.time,
        place: data.place,
        notes: data.notes || null,
        createdAt: now,
        updatedAt: now,
      })
      .returning();

    return result[0];
  }

  async updateActivity(
    id: string,
    data: Partial<InsertActivity>
  ): Promise<Activity | undefined> {
    const result = await db
      .update(activities)
      .set({
        ...data,
        updatedAt: new Date(),
      })
      .where(eq(activities.id, id))
      .returning();

    return result[0];
  }

  async deleteActivity(id: string): Promise<boolean> {
    const result = await db
      .delete(activities)
      .where(eq(activities.id, id))
      .returning();
    return result.length > 0;
  }

  async getActivity(id: string): Promise<Activity | undefined> {
    const result = await db
      .select()
      .from(activities)
      .where(eq(activities.id, id));
    return result[0];
  }
}

export const storage = new DatabaseStorage();
