import { join } from "node:path";
import express from "express";
import type { HealthResponse } from "@snowball/shared";
import { authRouter } from "../modules/auth/routes/index.js";
import { dashboardRouter } from "../modules/dashboard/routes/index.js";
import { problemsRouter } from "../modules/problems/routes/index.js";
import { topicsRouter } from "../modules/topics/routes/index.js";

export function createApp(webRoot?: string) {
  const app = express();
  app.disable("x-powered-by");
  app.use("/api/v1", authRouter, dashboardRouter, topicsRouter, problemsRouter);
  app.get("/health", (_request, response) => {
    response.json({ status: "ok" } satisfies HealthResponse);
  });

  if (webRoot) {
    // Vite fingerprints generated assets. Revalidate the HTML and public icons on each visit.
    app.use("/assets", express.static(join(webRoot, "assets"), {
      immutable: true, maxAge: "1y", redirect: false,
    }));
    app.use(express.static(webRoot, {
      redirect: false,
      setHeaders(response) {
        response.setHeader("Cache-Control", "no-cache");
      },
    }));
  }
  return app;
}
