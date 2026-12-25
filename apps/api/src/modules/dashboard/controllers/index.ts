import type { Request, Response } from "express";
import type { AuthLocals } from "../../common/middleware/requireAuth/index.js";
import { getDashboard } from "../services/index.js";

export async function dashboard(_req: Request, res: Response<unknown, AuthLocals>) {
  try {
    const data = await getDashboard(res.locals.userId);
    return res.set("Cache-Control", "no-store").json(data);
  } catch (error) {
    console.error("Dashboard query failed", error instanceof Error ? error.name : "Unknown error");
    return res.status(503).json({ error: "Dashboard unavailable" });
  }
}
