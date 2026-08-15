import { and, desc, eq, lt } from "drizzle-orm";
import type { Database } from "@/server/db";
import { auditLogs } from "@/server/db/schema";

export class AuditRepository {
  constructor(private readonly db: Database) {}

  record(values: typeof auditLogs.$inferInsert) {
    return this.db.insert(auditLogs).values(values);
  }

  list(organizationId: string, cursor?: Date) {
    const conditions = [eq(auditLogs.organizationId, organizationId)];
    if (cursor) conditions.push(lt(auditLogs.createdAt, cursor));
    return this.db.select().from(auditLogs).where(and(...conditions)).orderBy(desc(auditLogs.createdAt)).limit(100);
  }
}
