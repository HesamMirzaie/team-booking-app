import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import * as schema from "./schema";

const globalDatabase = globalThis as typeof globalThis & {
  bookingSql?: ReturnType<typeof postgres>;
};

const connectionString =
  process.env.DATABASE_URL ?? "postgresql://postgres:postgres@localhost:5432/team_booking";

export const sqlClient =
  globalDatabase.bookingSql ?? postgres(connectionString, { max: process.env.NODE_ENV === "test" ? 4 : 10 });

if (process.env.NODE_ENV !== "production") globalDatabase.bookingSql = sqlClient;

export const db = drizzle(sqlClient, { schema });
export type Database = typeof db;
