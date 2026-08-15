import { and, asc, eq, gt, inArray, lt } from "drizzle-orm";
import type { Database } from "@/server/db";
import { waitlistEntries } from "@/server/db/schema";

export class WaitlistRepository {
  constructor(private readonly db: Database) {}

  async create(values: typeof waitlistEntries.$inferInsert) {
    const [entry] = await this.db.insert(waitlistEntries).values(values).returning();
    return entry;
  }

  listMine(organizationId: string, userId: string) {
    return this.db.select().from(waitlistEntries).where(and(
      eq(waitlistEntries.organizationId, organizationId),
      eq(waitlistEntries.userId, userId),
    )).orderBy(asc(waitlistEntries.startsAt));
  }

  async findById(organizationId: string, entryId: string) {
    const [entry] = await this.db.select().from(waitlistEntries).where(and(
      eq(waitlistEntries.organizationId, organizationId),
      eq(waitlistEntries.id, entryId),
    )).limit(1);
    return entry;
  }

  listMatchingVacancy(organizationId: string, resourceId: string, startsAt: Date, endsAt: Date) {
    return this.db.select().from(waitlistEntries).where(and(
      eq(waitlistEntries.organizationId, organizationId),
      eq(waitlistEntries.resourceId, resourceId),
      eq(waitlistEntries.status, "WAITING"),
      lt(waitlistEntries.startsAt, endsAt),
      gt(waitlistEntries.endsAt, startsAt),
    )).orderBy(asc(waitlistEntries.createdAt));
  }

  async setStatus(entryIds: string[], status: "NOTIFIED" | "CANCELLED" | "FULFILLED") {
    if (!entryIds.length) return [];
    return this.db.update(waitlistEntries).set({ status, notifiedAt: status === "NOTIFIED" ? new Date() : undefined, updatedAt: new Date() }).where(
      inArray(waitlistEntries.id, entryIds),
    ).returning();
  }
}
