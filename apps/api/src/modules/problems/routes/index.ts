import { Router, json, type ErrorRequestHandler } from "express";
import { requireAuth } from "../../common/middleware/requireAuth/index.js";
import { getProblemDetail, logAttempt, searchProblems, updateStar } from "../controllers/index.js";

export const problemsRouter = Router();
problemsRouter.get("/problems/search", requireAuth, searchProblems);
problemsRouter.get("/problems/:id", requireAuth, getProblemDetail);
problemsRouter.put("/problems/:id/star", requireAuth, updateStar);
problemsRouter.delete("/problems/:id/star", requireAuth, updateStar);

const invalidBody: ErrorRequestHandler = (error, _req, res, next) => {
  if ([400, 413, 415].includes(error.status)) {
    return res.status(error.status).json({ error: "Invalid request body" });
  }
  return next(error);
};
problemsRouter.post("/problems/:id/attempts", requireAuth, json(), logAttempt, invalidBody);
