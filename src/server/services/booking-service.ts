import {
  BookingConflict,
  BookingNotFound,
  InactiveResource,
  InsufficientPermission,
  InvalidBookingInterval,
  InvalidOperation,
  ResourceNotFound,
  isPostgresExclusionViolation,
} from "@/server/domain/errors";
import type { OrganizationRole } from "@/server/db/schema";
import { BookingRepository, type BookingRangeFilter } from "@/server/repositories/booking-repository";
import { ResourceRepository } from "@/server/repositories/resource-repository";
import { deriveAvailableSlots } from "@/shared/dates";

type Actor = { id: string; role: OrganizationRole };
type CreateBookingInput = {
  resourceId: string;
  title: string;
  description?: string | null;
  startsAt: Date;
  endsAt: Date;
};
type UpdateBookingInput = Partial<CreateBookingInput>;

function validateInterval(startsAt: Date, endsAt: Date): void {
  if (startsAt >= endsAt) throw new InvalidBookingInterval();
}

function canCancelBooking(actor: Actor, ownerId: string): boolean {
  return actor.id === ownerId || actor.role === "OWNER" || actor.role === "ADMIN";
}

export class BookingService {
  constructor(
    private readonly bookings: BookingRepository,
    private readonly resources: ResourceRepository,
  ) {}

  list(input: BookingRangeFilter) {
    validateInterval(input.from, input.to);
    return this.bookings.list(input);
  }

  mine(input: Omit<BookingRangeFilter, "userId">, userId: string) {
    return this.list({ ...input, userId, includeCancelled: true });
  }

  async getById(organizationId: string, bookingId: string) {
    const booking = await this.bookings.findById(organizationId, bookingId);
    if (!booking) throw new BookingNotFound();
    return booking;
  }

  async create(organizationId: string, actor: Actor, input: CreateBookingInput) {
    validateInterval(input.startsAt, input.endsAt);
    const resource = await this.resources.findById(organizationId, input.resourceId);
    if (!resource) throw new ResourceNotFound();
    if (!resource.isActive) throw new InactiveResource();

    const conflict = await this.bookings.findConflict(input.resourceId, input.startsAt, input.endsAt);
    if (conflict) throw new BookingConflict(conflict);

    try {
      const booking = await this.bookings.insert({
        organizationId,
        createdByUserId: actor.id,
        ...input,
        description: input.description ?? null,
      });
      if (!booking) throw new Error("Booking insert returned no row");
      return booking;
    } catch (error) {
      // PostgreSQL remains authoritative if another request inserts after the pre-check.
      if (isPostgresExclusionViolation(error)) throw new BookingConflict();
      throw error;
    }
  }

  async update(organizationId: string, actor: Actor, bookingId: string, input: UpdateBookingInput) {
    const current = await this.getById(organizationId, bookingId);
    if (actor.id !== current.createdByUserId) throw new InsufficientPermission();
    if (current.status === "CANCELLED") throw new InvalidOperation("Cancelled bookings cannot be edited.");

    const resourceId = input.resourceId ?? current.resourceId;
    const startsAt = input.startsAt ?? current.startsAt;
    const endsAt = input.endsAt ?? current.endsAt;
    validateInterval(startsAt, endsAt);
    const resource = await this.resources.findById(organizationId, resourceId);
    if (!resource) throw new ResourceNotFound();
    if (!resource.isActive) throw new InactiveResource();

    const conflict = await this.bookings.findConflict(resourceId, startsAt, endsAt, bookingId);
    if (conflict) throw new BookingConflict(conflict);
    try {
      const booking = await this.bookings.update(organizationId, bookingId, { ...input, resourceId, startsAt, endsAt });
      if (!booking) throw new BookingNotFound();
      return booking;
    } catch (error) {
      if (isPostgresExclusionViolation(error)) throw new BookingConflict();
      throw error;
    }
  }

  async cancel(organizationId: string, actor: Actor, bookingId: string) {
    const current = await this.getById(organizationId, bookingId);
    if (!canCancelBooking(actor, current.createdByUserId)) throw new InsufficientPermission();
    if (current.status === "CANCELLED") return current;
    const booking = await this.bookings.update(organizationId, bookingId, { status: "CANCELLED" });
    if (!booking) throw new BookingNotFound();
    return booking;
  }

  async availability(organizationId: string, resourceId: string, from: Date, to: Date) {
    validateInterval(from, to);
    const resource = await this.resources.findById(organizationId, resourceId);
    if (!resource) throw new ResourceNotFound();
    const reservations = await this.bookings.list({ organizationId, resourceId, from, to });
    return {
      reservations,
      availableSlots: deriveAvailableSlots(from, to, reservations),
    };
  }
}
