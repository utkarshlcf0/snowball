import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { loadEnvFile } from "node:process";
import { defineConfig } from "prisma/config";

const envFile = resolve(import.meta.dirname, "../../.env");
if (!process.env.DATABASE_URL && existsSync(envFile)) loadEnvFile(envFile);

export default defineConfig({
  schema: "prisma/schema.prisma",
  datasource: { url: process.env.DATABASE_URL },
});
