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

const production = process.env.NODE_ENV === "production";
const port = production ? Number(process.env.PORT ?? 3000) : 3000;
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error("PORT must be an integer between 1 and 65535");
}

function listen(host: string) {
  app.listen(port, host, () => {
    console.log(`Snowball API listening at http://${host}:${port}/health`);
  });
}

listen(production ? "0.0.0.0" : "127.0.0.1");
const wifiHost = process.env.DEV_WIFI_HOST;
if (!production && wifiHost) {
  const connected = Object.values(networkInterfaces()).some(addresses =>
    addresses?.some(entry => !entry.internal && entry.family === "IPv4" && entry.address === wifiHost)
  );
  if (connected) listen(wifiHost);
  else console.warn("DEV_WIFI_HOST is unavailable. Using loopback only.");
}
