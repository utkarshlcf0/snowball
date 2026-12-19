import express from "express";
import type { HealthResponse } from "@snowball/shared";

const app = express();
app.disable("x-powered-by");
app.get("/health", (_request, response) => {
  response.json({ status: "ok" } satisfies HealthResponse);
});

app.listen(3000, "127.0.0.1", () => {
  console.log("Snowball API listening at http://127.0.0.1:3000/health");
});
