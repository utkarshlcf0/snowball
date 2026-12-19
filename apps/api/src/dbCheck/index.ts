import { Client } from "pg";

const client = new Client({ connectionString: process.env.DATABASE_URL });
await client.connect();
try {
  const result = await client.query("SELECT current_database() AS name");
  if (result.rows[0]?.name !== "snowball") throw new Error("Unexpected database");
  console.log("Connected to PostgreSQL database snowball");
} finally {
  await client.end();
}
