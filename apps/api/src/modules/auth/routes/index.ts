import { Router, json, type ErrorRequestHandler } from "express";
import { requireAuth } from "../../common/middleware/requireAuth/index.js";
import { googleSignIn, logout, me, refresh } from "../controllers/index.js";

export const authRouter = Router();

const handleAuthError: ErrorRequestHandler = (error, _req, res, _next) => {
  if (error.status === 400 || error.status === 413 || error.status === 415) {
    return res.status(error.status).json({ error: "Invalid request body" });
  }
  // Provider errors can include the submitted credential.
  console.error("Authentication failed", error.name);
  return res.status(503).json({ error: "Authentication unavailable" });
};

// Only explicitly marked same-origin requests may set or consume browser cookies.
authRouter.use("/auth", (req, res, next) => {
  if (req.get("X-Loop-Client") === "web") {
    const protocol = process.env.NODE_ENV === "production" ? "https" : "http";
    if (req.get("Origin") !== `${protocol}://${req.get("Host")}`) {
      return res.status(403).json({ error: "Invalid origin" });
    }
  }
  return next();
});

authRouter.post("/auth/google", json({ limit: "16kb" }), googleSignIn, handleAuthError);
authRouter.post("/auth/refresh", json({ limit: "16kb" }), refresh, handleAuthError);
authRouter.post("/auth/logout", json({ limit: "16kb" }), logout, handleAuthError);
authRouter.get("/me", requireAuth, me, handleAuthError);
