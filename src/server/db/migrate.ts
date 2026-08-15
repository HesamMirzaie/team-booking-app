import { readFile } from "node:fs/promises";
import path from "node:path";
import postgres from "postgres";

const connectionString = process.env.DATABASE_URL;
if (!connectionString) throw new Error("DATABASE_URL is required");

const client = postgres(connectionString, { max: 1 });
const migrationName = "0000_initial.sql";

try {
  await client`CREATE TABLE IF NOT EXISTS app_migrations (
    name text PRIMARY KEY,
    applied_at timestamptz NOT NULL DEFAULT now()
  )`;
  const [applied] = await client<{ name: string }[]>`
    SELECT name FROM app_migrations WHERE name = ${migrationName}
  `;
  if (!applied) {
    const migration = await readFile(path.join(process.cwd(), "drizzle", migrationName), "utf8");
    await client.begin(async (transaction) => {
      await transaction.unsafe(migration);
      await transaction`INSERT INTO app_migrations (name) VALUES (${migrationName})`;
    });
    console.info(`Applied ${migrationName}`);
  } else {
    console.info(`${migrationName} already applied`);
  }
} finally {
  await client.end();
}
