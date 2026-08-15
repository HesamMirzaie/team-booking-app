import { and, asc, eq, gt, lt, ne, type SQL } from "drizzle-orm";
import type { Database } from "@/server/db";
import { bookings } from "@/server/db/schema";

export type BookingRangeFilter = {
  organizationId: string;
  from: Date;
  to: Date;
  resourceId?: string;
  userId?: string;
  includeCancelled?: boolean;
};

export class BookingRepository {
  constructor(private readonly db: Database) {}

  async findById(organizationId: string, bookingId: string) {
    const [booking] = await this.db.select().from(bookings).where(
      and(eq(bookings.organizationId, organizationId), eq(bookings.id, bookingId)),
    ).limit(1);
    return booking;
  }

  async findConflict(resourceId: string, startsAt: Date, endsAt: Date, excludeId?: string) {
    const conditions: SQL[] = [
      eq(bookings.resourceId, resourceId),
      eq(bookings.status, "CONFIRMED"),
      lt(bookings.startsAt, endsAt),
      gt(bookings.endsAt, startsAt),
    ];
    if (excludeId) conditions.push(ne(bookings.id, excludeId));
    const [booking] = await this.db.select().from(bookings).where(and(...conditions)).limit(1);
    return booking;
  }

  list(filter: BookingRangeFilter) {
    const conditions: SQL[] = [
      eq(bookings.organizationId, filter.organizationId),
      lt(bookings.startsAt, filter.to),
      gt(bookings.endsAt, filter.from),
    ];
    if (!filter.includeCancelled) conditions.push(eq(bookings.status, "CONFIRMED"));
    if (filter.resourceId) conditions.push(eq(bookings.resourceId, filter.resourceId));
    if (filter.userId) conditions.push(eq(bookings.createdByUserId, filter.userId));
    return this.db.select().from(bookings).where(and(...conditions)).orderBy(asc(bookings.startsAt));
  }

  async insert(values: typeof bookings.$inferInsert) {
    const [booking] = await this.db.insert(bookings).values(values).returning();
    return booking;
  }

  async update(organizationId: string, bookingId: string, values: Partial<typeof bookings.$inferInsert>) {
    const [booking] = await this.db.update(bookings).set({ ...values, updatedAt: new Date() }).where(
      and(eq(bookings.organizationId, organizationId), eq(bookings.id, bookingId)),
    ).returning();
    return booking;
  }
}
