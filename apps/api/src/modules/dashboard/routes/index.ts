import { Router } from "express";
import { requireAuth } from "../../common/middleware/requireAuth/index.js";
import { dashboard, dayActivity } from "../controllers/index.js";

export const dashboardRouter = Router();
dashboardRouter.get("/dashboard", requireAuth, dashboard);
dashboardRouter.get("/dashboard/activity", requireAuth, dayActivity);
