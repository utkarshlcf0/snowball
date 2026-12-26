import type { Request, Response } from "express";
import type { AuthLocals } from "../../common/middleware/requireAuth/index.js";
import { getDashboard, getDayActivity } from "../services/index.js";

export async function dayActivity(req: Request, res: Response<unknown, AuthLocals>) {
  const date = req.query.date;
  if (typeof date !== "string" || !/^[1-9]\d{3}-\d{2}-\d{2}$/.test(date) ||
      !Number.isFinite(Date.parse(date)) || new Date(date).toISOString().slice(0, 10) !== date) {
    return res.status(400).json({ error: "Expected a valid YYYY-MM-DD date" });
  }

  try {
    const activity = await getDayActivity(res.locals.userId, date);
    return res.set("Cache-Control", "no-store").json(activity);
  } catch (error) {
    console.error("Day activity query failed", error instanceof Error ? error.name : "Unknown error");
    return res.status(503).json({ error: "Activity unavailable" });
  }
}

export async function dashboard(_req: Request, res: Response<unknown, AuthLocals>) {
  try {
    const data = await getDashboard(res.locals.userId);
    return res.set("Cache-Control", "no-store").json(data);
  } catch (error) {
    console.error("Dashboard query failed", error instanceof Error ? error.name : "Unknown error");
    return res.status(503).json({ error: "Dashboard unavailable" });
  }
}
