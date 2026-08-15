import { InvalidBookingInterval } from "@/server/domain/errors";
import { AnalyticsRepository } from "@/server/repositories/analytics-repository";

function overlapMinutes(startsAt: Date, endsAt: Date, from: Date, to: Date) {
  const start = Math.max(startsAt.getTime(), from.getTime());
  const end = Math.min(endsAt.getTime(), to.getTime());
  return Math.max(0, Math.round((end - start) / 60_000));
}

export class AnalyticsService {
  constructor(private readonly analytics: AnalyticsRepository) {}

  async utilization(organizationId: string, from: Date, to: Date) {
    if (from >= to) throw new InvalidBookingInterval();
    const [resources, bookings] = await Promise.all([
      this.analytics.listResources(organizationId),
      this.analytics.listConfirmedBookings(organizationId, from, to),
    ]);
    const rangeMinutes = Math.max(1, Math.round((to.getTime() - from.getTime()) / 60_000));
    return resources.map((resource) => {
      const matching = bookings.filter((booking) => booking.resourceId === resource.id);
      const bookedMinutes = matching.reduce((total, booking) => total + overlapMinutes(booking.startsAt, booking.endsAt, from, to), 0);
      return {
        resource,
        bookingCount: matching.length,
        bookedMinutes,
        utilizationPercent: Math.round((bookedMinutes / rangeMinutes) * 10_000) / 100,
      };
    }).sort((left, right) => right.bookedMinutes - left.bookedMinutes);
  }
}
