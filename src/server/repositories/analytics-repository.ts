import { and, eq, gt, lt } from "drizzle-orm";
import type { Database } from "@/server/db";
import { bookings, resources } from "@/server/db/schema";

export class AnalyticsRepository {
  constructor(private readonly db: Database) {}

  listResources(organizationId: string) {
    return this.db.select().from(resources).where(eq(resources.organizationId, organizationId));
  }

  listConfirmedBookings(organizationId: string, from: Date, to: Date) {
    return this.db.select().from(bookings).where(and(
      eq(bookings.organizationId, organizationId),
      eq(bookings.status, "CONFIRMED"),
      lt(bookings.startsAt, to),
      gt(bookings.endsAt, from),
    ));
  }
}
