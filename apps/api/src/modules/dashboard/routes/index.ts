import { Router } from "express";
import { requireAuth } from "../../common/middleware/requireAuth/index.js";
import { dashboard } from "../controllers/index.js";

export const dashboardRouter = Router();
dashboardRouter.get("/dashboard", requireAuth, dashboard);
