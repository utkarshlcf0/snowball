import { prisma } from "../modules/common/database/index.js";

try {
  const [database] = await prisma.$queryRaw<{ name: string }[]>`SELECT current_database() AS name`;
  if (database?.name !== "snowball") throw new Error("Unexpected database");
  console.log("Connected to PostgreSQL database snowball through Prisma");
} finally {
  await prisma.$disconnect();
}
