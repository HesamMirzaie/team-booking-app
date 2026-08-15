import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import postgres from "postgres";

const connectionString = process.env.DATABASE_URL;
if (!connectionString) throw new Error("DATABASE_URL is required");

const client = postgres(connectionString, { max: 1 });
const migrationsDirectory = path.join(process.cwd(), "drizzle");

try {
  await client`CREATE TABLE IF NOT EXISTS app_migrations (
    name text PRIMARY KEY,
    applied_at timestamptz NOT NULL DEFAULT now()
  )`;
  const migrations = (await readdir(migrationsDirectory)).filter((name) => name.endsWith(".sql")).sort();
  for (const name of migrations) {
    const [applied] = await client<{ name: string }[]>`SELECT name FROM app_migrations WHERE name = ${name}`;
    if (applied) {
      console.info(`${name} already applied`);
      continue;
    }
    const migration = await readFile(path.join(migrationsDirectory, name), "utf8");
    await client.begin(async (transaction) => {
      await transaction.unsafe(migration);
      await transaction`INSERT INTO app_migrations (name) VALUES (${name})`;
    });
    console.info(`Applied ${name}`);
  }
} finally {
  await client.end();
}
