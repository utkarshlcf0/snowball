import { Router } from "express";
import { requireAuth } from "../../common/middleware/requireAuth/index.js";
import { listTopicProblems, listTopics } from "../controllers/index.js";

export const topicsRouter = Router();
topicsRouter.get("/topics", requireAuth, listTopics);
topicsRouter.get("/topics/:id/problems", requireAuth, listTopicProblems);
