import type { AuthSession } from "@/server/auth";
import { auth } from "@/server/auth";
import { db, type Database } from "@/server/db";
import { createServices, type Services } from "@/server/services";

export type TRPCContext = {
  db: Database;
  session: AuthSession | null;
  services: Services;
};

export async function createTRPCContext(headers: Headers): Promise<TRPCContext> {
  const session = await auth.api.getSession({ headers });
  return { db, session, services: createServices(db) };
}
