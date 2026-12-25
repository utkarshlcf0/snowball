import { problemsRouter } from "./modules/problems/routes/index.js";
import { networkInterfaces } from "node:os";
import { topicsRouter } from "./modules/topics/routes/index.js";
import { dashboardRouter } from "./modules/dashboard/routes/index.js";
import { authRouter } from "./modules/auth/routes/index.js";
import express from "express";
import type { HealthResponse } from "@snowball/shared";

const app = express();
app.disable("x-powered-by");
app.use("/api/v1", authRouter);
app.use("/api/v1", dashboardRouter);
app.use("/api/v1", topicsRouter);
app.use("/api/v1", problemsRouter);
app.get("/health", (_request, response) => {
  response.json({ status: "ok" } satisfies HealthResponse);
});

function listen(host: string) {
  app.listen(3000, host, () => {
    console.log(`Snowball API listening at http://${host}:3000/health`);
  });
}

listen("127.0.0.1");
const wifiHost = process.env.DEV_WIFI_HOST;
if (process.env.NODE_ENV !== "production" && wifiHost) {
  const connected = Object.values(networkInterfaces()).some(addresses =>
    addresses?.some(entry => !entry.internal && entry.family === "IPv4" && entry.address === wifiHost)
  );
  if (connected) listen(wifiHost);
  else console.warn("DEV_WIFI_HOST is unavailable. Using loopback only.");
}
