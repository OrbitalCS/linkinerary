import type { Express, Request, Response } from "express";
import { createServer, type Server } from "node:http";
import { storage } from "./storage";
import { insertPlanSchema, insertActivitySchema } from "@shared/schema";

export async function registerRoutes(app: Express): Promise<Server> {
  // Create a new plan
  app.post("/api/plans", async (req: Request, res: Response) => {
    try {
      const parsed = insertPlanSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: parsed.error.message });
      }

      const { startDate, endDate } = parsed.data;
      if (new Date(endDate) < new Date(startDate)) {
        return res.status(400).json({ error: "End date must be after start date" });
      }

      const result = await storage.createPlan(parsed.data);
      return res.json(result);
    } catch (error) {
      console.error("Error creating plan:", error);
      return res.status(500).json({ error: "Failed to create plan" });
    }
  });

  // Get a plan with activities
  app.get("/api/plans/:planId", async (req: Request, res: Response) => {
    try {
      const { planId } = req.params;
      const result = await storage.getPlanWithActivities(planId);

      if (!result) {
        return res.status(404).json({ error: "Plan not found" });
      }

      return res.json(result);
    } catch (error) {
      console.error("Error fetching plan:", error);
      return res.status(500).json({ error: "Failed to fetch plan" });
    }
  });

  // Add activity to a plan
  app.post("/api/plans/:planId/activities", async (req: Request, res: Response) => {
    try {
      const { planId } = req.params;
      const editSecret = req.query.edit as string;

      if (!editSecret) {
        return res.status(401).json({ error: "Edit token required" });
      }

      const isValid = await storage.verifyEditSecret(planId, editSecret);
      if (!isValid) {
        return res.status(403).json({ error: "Invalid edit token" });
      }

      const parsed = insertActivitySchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: parsed.error.message });
      }

      const activity = await storage.createActivity(planId, parsed.data);
      return res.json(activity);
    } catch (error) {
      console.error("Error creating activity:", error);
      return res.status(500).json({ error: "Failed to create activity" });
    }
  });

  // Update an activity
  app.put("/api/activities/:activityId", async (req: Request, res: Response) => {
    try {
      const { activityId } = req.params;
      const editSecret = req.query.edit as string;

      if (!editSecret) {
        return res.status(401).json({ error: "Edit token required" });
      }

      const activity = await storage.getActivity(activityId);
      if (!activity) {
        return res.status(404).json({ error: "Activity not found" });
      }

      const isValid = await storage.verifyEditSecret(activity.planId, editSecret);
      if (!isValid) {
        return res.status(403).json({ error: "Invalid edit token" });
      }

      const parsed = insertActivitySchema.partial().safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: parsed.error.message });
      }

      const updated = await storage.updateActivity(activityId, parsed.data);
      return res.json(updated);
    } catch (error) {
      console.error("Error updating activity:", error);
      return res.status(500).json({ error: "Failed to update activity" });
    }
  });

  // Delete an activity
  app.delete("/api/activities/:activityId", async (req: Request, res: Response) => {
    try {
      const { activityId } = req.params;
      const editSecret = req.query.edit as string;

      if (!editSecret) {
        return res.status(401).json({ error: "Edit token required" });
      }

      const activity = await storage.getActivity(activityId);
      if (!activity) {
        return res.status(404).json({ error: "Activity not found" });
      }

      const isValid = await storage.verifyEditSecret(activity.planId, editSecret);
      if (!isValid) {
        return res.status(403).json({ error: "Invalid edit token" });
      }

      await storage.deleteActivity(activityId);
      return res.json({ ok: true });
    } catch (error) {
      console.error("Error deleting activity:", error);
      return res.status(500).json({ error: "Failed to delete activity" });
    }
  });

  // Export plan as .txt
  app.get("/api/plans/:planId/export.txt", async (req: Request, res: Response) => {
    try {
      const { planId } = req.params;
      const result = await storage.getPlanWithActivities(planId);

      if (!result) {
        return res.status(404).json({ error: "Plan not found" });
      }

      const { plan, activities } = result;

      // Group activities by date
      const byDate: Record<string, typeof activities> = {};
      for (const activity of activities) {
        const dateKey = activity.date;
        if (!byDate[dateKey]) {
          byDate[dateKey] = [];
        }
        byDate[dateKey].push(activity);
      }

      let text = `${plan.title}\n`;
      text += `${formatDate(plan.startDate)} - ${formatDate(plan.endDate)}\n\n`;

      const sortedDates = Object.keys(byDate).sort();
      for (const date of sortedDates) {
        text += `${formatDateLong(date)}\n`;
        for (const activity of byDate[date]) {
          text += `  ${activity.time} - ${activity.place}`;
          if (activity.notes) {
            text += ` (${activity.notes})`;
          }
          text += "\n";
        }
        text += "\n";
      }

      res.setHeader("Content-Type", "text/plain; charset=utf-8");
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="${plan.title.replace(/[^a-zA-Z0-9]/g, "_")}.txt"`
      );
      return res.send(text);
    } catch (error) {
      console.error("Error exporting txt:", error);
      return res.status(500).json({ error: "Failed to export" });
    }
  });

  // Export plan as .ics
  app.get("/api/plans/:planId/export.ics", async (req: Request, res: Response) => {
    try {
      const { planId } = req.params;
      const result = await storage.getPlanWithActivities(planId);

      if (!result) {
        return res.status(404).json({ error: "Plan not found" });
      }

      const { plan, activities } = result;

      let ics = `BEGIN:VCALENDAR\r\n`;
      ics += `VERSION:2.0\r\n`;
      ics += `PRODID:-//Linkinerary//EN\r\n`;
      ics += `CALSCALE:GREGORIAN\r\n`;
      ics += `METHOD:PUBLISH\r\n`;
      ics += `X-WR-CALNAME:${escapeIcs(plan.title)}\r\n`;

      for (const activity of activities) {
        const dtstart = formatIcsDateTime(activity.date, activity.time);
        const dtend = formatIcsDateTime(activity.date, activity.time, 60);

        ics += `BEGIN:VEVENT\r\n`;
        ics += `UID:${activity.id}@linkinerary\r\n`;
        ics += `DTSTAMP:${formatIcsNow()}\r\n`;
        ics += `DTSTART:${dtstart}\r\n`;
        ics += `DTEND:${dtend}\r\n`;
        ics += `SUMMARY:${escapeIcs(activity.place)}\r\n`;
        ics += `LOCATION:${escapeIcs(activity.place)}\r\n`;
        if (activity.notes) {
          ics += `DESCRIPTION:${escapeIcs(activity.notes)}\r\n`;
        }
        ics += `END:VEVENT\r\n`;
      }

      ics += `END:VCALENDAR\r\n`;

      res.setHeader("Content-Type", "text/calendar; charset=utf-8");
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="${plan.title.replace(/[^a-zA-Z0-9]/g, "_")}.ics"`
      );
      return res.send(ics);
    } catch (error) {
      console.error("Error exporting ics:", error);
      return res.status(500).json({ error: "Failed to export" });
    }
  });

  // Google Places API Proxy - Autocomplete
  app.get("/api/places/autocomplete", async (req: Request, res: Response) => {
    try {
      const input = req.query.input as string;
      if (!input || input.length < 2) {
        return res.json({ predictions: [] });
      }

      const apiKey = process.env.GOOGLE_PLACES_API_KEY;
      if (!apiKey) {
        console.error("GOOGLE_PLACES_API_KEY not configured");
        return res.status(500).json({ error: "Places API not configured" });
      }

      const url = new URL("https://maps.googleapis.com/maps/api/place/autocomplete/json");
      url.searchParams.set("input", input);
      url.searchParams.set("key", apiKey);
      url.searchParams.set("types", "establishment|point_of_interest|tourist_attraction|restaurant|lodging");

      const response = await fetch(url.toString());
      const data = await response.json();

      if (data.status !== "OK" && data.status !== "ZERO_RESULTS") {
        console.error("Places Autocomplete error:", data.status, data.error_message);
        return res.status(500).json({ error: "Places API error" });
      }

      return res.json({
        predictions: (data.predictions || []).map((p: {
          place_id: string;
          description: string;
          structured_formatting?: {
            main_text?: string;
            secondary_text?: string;
          };
        }) => ({
          placeId: p.place_id,
          description: p.description,
          mainText: p.structured_formatting?.main_text || p.description,
          secondaryText: p.structured_formatting?.secondary_text || "",
        })),
      });
    } catch (error) {
      console.error("Error in places autocomplete:", error);
      return res.status(500).json({ error: "Failed to fetch places" });
    }
  });

  // Google Places API Proxy - Place Details
  app.get("/api/places/details", async (req: Request, res: Response) => {
    try {
      const placeId = req.query.place_id as string;
      if (!placeId) {
        return res.status(400).json({ error: "place_id is required" });
      }

      const apiKey = process.env.GOOGLE_PLACES_API_KEY;
      if (!apiKey) {
        console.error("GOOGLE_PLACES_API_KEY not configured");
        return res.status(500).json({ error: "Places API not configured" });
      }

      const url = new URL("https://maps.googleapis.com/maps/api/place/details/json");
      url.searchParams.set("place_id", placeId);
      url.searchParams.set("key", apiKey);
      url.searchParams.set("fields", "name,formatted_address,geometry");

      const response = await fetch(url.toString());
      const data = await response.json();

      if (data.status !== "OK") {
        console.error("Places Details error:", data.status, data.error_message);
        return res.status(500).json({ error: "Places API error" });
      }

      const result = data.result;
      return res.json({
        name: result.name,
        address: result.formatted_address,
        latitude: result.geometry?.location?.lat,
        longitude: result.geometry?.location?.lng,
      });
    } catch (error) {
      console.error("Error in places details:", error);
      return res.status(500).json({ error: "Failed to fetch place details" });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}

// Helper functions
function formatDate(dateStr: string): string {
  const date = new Date(dateStr);
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function formatDateLong(dateStr: string): string {
  const date = new Date(dateStr);
  return date.toLocaleDateString("en-US", {
    weekday: "long",
    month: "short",
    day: "numeric",
  });
}

function escapeIcs(str: string): string {
  return str
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\n/g, "\\n");
}

function formatIcsDateTime(
  dateStr: string,
  timeStr: string,
  addMinutes: number = 0
): string {
  const [hours, minutes] = timeStr.split(":").map(Number);
  const date = new Date(dateStr);
  date.setHours(hours, minutes + addMinutes, 0, 0);

  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  const hour = String(date.getHours()).padStart(2, "0");
  const min = String(date.getMinutes()).padStart(2, "0");

  return `${year}${month}${day}T${hour}${min}00`;
}

function formatIcsNow(): string {
  const now = new Date();
  const year = now.getUTCFullYear();
  const month = String(now.getUTCMonth() + 1).padStart(2, "0");
  const day = String(now.getUTCDate()).padStart(2, "0");
  const hour = String(now.getUTCHours()).padStart(2, "0");
  const min = String(now.getUTCMinutes()).padStart(2, "0");
  const sec = String(now.getUTCSeconds()).padStart(2, "0");

  return `${year}${month}${day}T${hour}${min}${sec}Z`;
}
