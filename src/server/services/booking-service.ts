import {
  AvailabilityBlocked,
  BookingConflict,
  BookingNotFound,
  InactiveResource,
  InsufficientPermission,
  InvalidBookingInterval,
  InvalidOperation,
  ResourceNotFound,
  isPostgresExclusionViolation,
} from "@/server/domain/errors";
import type { OrganizationRole, RecurrenceFrequency } from "@/server/db/schema";
import { BookingRepository, type BookingRangeFilter } from "@/server/repositories/booking-repository";
import { ResourceRepository } from "@/server/repositories/resource-repository";
import { deriveAvailableSlots } from "@/shared/dates";
import { AuditService } from "./audit-service";
import { NotificationService } from "./notification-service";
import { WaitlistService } from "./waitlist-service";

type Actor = { id: string; role: OrganizationRole };
type CreateBookingInput = { resourceId: string; title: string; description?: string | null; startsAt: Date; endsAt: Date };
type UpdateBookingInput = Partial<CreateBookingInput>;

function validateInterval(startsAt: Date, endsAt: Date): void {
  if (startsAt >= endsAt) throw new InvalidBookingInterval();
}

function canManageBookings(actor: Actor): boolean {
  return actor.role === "OWNER" || actor.role === "ADMIN";
}

function canCancelBooking(actor: Actor, ownerId: string): boolean {
  return actor.id === ownerId || canManageBookings(actor);
}

function expandRecurringIntervals(startsAt: Date, endsAt: Date, frequency: RecurrenceFrequency, interval: number, occurrenceCount: number) {
  const duration = endsAt.getTime() - startsAt.getTime();
  return Array.from({ length: occurrenceCount }, (_, index) => {
    const occurrenceStart = new Date(startsAt);
    occurrenceStart.setUTCDate(occurrenceStart.getUTCDate() + index * interval * (frequency === "DAILY" ? 1 : 7));
    return { startsAt: occurrenceStart, endsAt: new Date(occurrenceStart.getTime() + duration) };
  });
}

export class BookingService {
  constructor(
    private readonly bookings: BookingRepository,
    private readonly resources: ResourceRepository,
    private readonly waitlists: WaitlistService,
    private readonly notifications: NotificationService,
    private readonly audit: AuditService,
  ) {}

  async list(input: BookingRangeFilter) {
    validateInterval(input.from, input.to);
    await this.releaseNoShows(input.organizationId);
    return this.bookings.list(input);
  }

  async mine(input: Omit<BookingRangeFilter, "userId">, userId: string) {
    return this.list({ ...input, userId, includeCancelled: true });
  }

  async getById(organizationId: string, bookingId: string) {
    const booking = await this.bookings.findById(organizationId, bookingId);
    if (!booking) throw new BookingNotFound();
    return booking;
  }

  private async assertBookable(organizationId: string, input: Pick<CreateBookingInput, "resourceId" | "startsAt" | "endsAt">) {
    const resource = await this.resources.findById(organizationId, input.resourceId);
    if (!resource) throw new ResourceNotFound();
    if (!resource.isActive) throw new InactiveResource();
    const block = await this.resources.findBlockingInterval(input.resourceId, input.startsAt, input.endsAt);
    if (block) throw new AvailabilityBlocked();
    return resource;
  }

  private async assertNoConflict(input: Pick<CreateBookingInput, "resourceId" | "startsAt" | "endsAt">, excludeId?: string) {
    const conflict = await this.bookings.findConflict(input.resourceId, input.startsAt, input.endsAt, excludeId);
    if (conflict) throw new BookingConflict(conflict);
  }

  async create(organizationId: string, actor: Actor, input: CreateBookingInput) {
    validateInterval(input.startsAt, input.endsAt);
    await this.releaseNoShows(organizationId);
    const resource = await this.assertBookable(organizationId, input);
    const status = resource.requiresApproval ? "PENDING" : "CONFIRMED";
    if (status === "CONFIRMED") await this.assertNoConflict(input);
    try {
      const booking = await this.bookings.insert({ organizationId, createdByUserId: actor.id, ...input, status, description: input.description ?? null });
      if (!booking) throw new Error("Booking insert returned no row");
      await this.audit.record({ organizationId, actorUserId: actor.id, action: "BOOKING_CREATED", entityType: "booking", entityId: booking.id, metadata: { status } });
      return booking;
    } catch (error) {
      if (isPostgresExclusionViolation(error)) throw new BookingConflict();
      throw error;
    }
  }

  async createRecurring(args: CreateBookingInput & { organizationId: string; actor: Actor; frequency: RecurrenceFrequency; interval: number; occurrenceCount: number }) {
    validateInterval(args.startsAt, args.endsAt);
    if (!Number.isInteger(args.interval) || args.interval < 1 || args.interval > 52) throw new InvalidOperation("Recurrence interval must be between 1 and 52.");
    if (!Number.isInteger(args.occurrenceCount) || args.occurrenceCount < 2 || args.occurrenceCount > 52) throw new InvalidOperation("Create between 2 and 52 occurrences.");
    await this.releaseNoShows(args.organizationId);
    const resource = await this.assertBookable(args.organizationId, args);
    const intervals = expandRecurringIntervals(args.startsAt, args.endsAt, args.frequency, args.interval, args.occurrenceCount);
    for (const interval of intervals) {
      await this.assertBookable(args.organizationId, { ...args, ...interval });
      if (!resource.requiresApproval) await this.assertNoConflict({ ...args, ...interval });
    }
    try {
      const durationMinutes = Math.round((args.endsAt.getTime() - args.startsAt.getTime()) / 60_000);
      const status = resource.requiresApproval ? "PENDING" : "CONFIRMED";
      const result = await this.bookings.createSeries({
        organizationId: args.organizationId, resourceId: args.resourceId, createdByUserId: args.actor.id,
        title: args.title, description: args.description ?? null, startsAt: args.startsAt, durationMinutes,
        frequency: args.frequency, interval: args.interval, occurrenceCount: args.occurrenceCount,
      }, intervals.map((interval) => ({
        organizationId: args.organizationId, resourceId: args.resourceId, createdByUserId: args.actor.id,
        title: args.title, description: args.description ?? null, status, ...interval,
      })));
      await this.audit.record({ organizationId: args.organizationId, actorUserId: args.actor.id, action: "BOOKING_SERIES_CREATED", entityType: "booking_series", entityId: result.series.id, metadata: { occurrenceCount: args.occurrenceCount, status } });
      return result;
    } catch (error) {
      if (isPostgresExclusionViolation(error)) throw new BookingConflict();
      throw error;
    }
  }

  async update(organizationId: string, actor: Actor, bookingId: string, input: UpdateBookingInput) {
    const current = await this.getById(organizationId, bookingId);
    if (actor.id !== current.createdByUserId) throw new InsufficientPermission();
    if (current.status === "CANCELLED" || current.status === "REJECTED" || current.status === "NO_SHOW") throw new InvalidOperation("This booking cannot be edited.");
    const resourceId = input.resourceId ?? current.resourceId;
    const startsAt = input.startsAt ?? current.startsAt;
    const endsAt = input.endsAt ?? current.endsAt;
    validateInterval(startsAt, endsAt);
    const resource = await this.assertBookable(organizationId, { resourceId, startsAt, endsAt });
    if (current.status === "CONFIRMED" && !resource.requiresApproval) await this.assertNoConflict({ resourceId, startsAt, endsAt }, bookingId);
    try {
      const booking = await this.bookings.update(organizationId, bookingId, { ...input, resourceId, startsAt, endsAt });
      if (!booking) throw new BookingNotFound();
      await this.audit.record({ organizationId, actorUserId: actor.id, action: "BOOKING_UPDATED", entityType: "booking", entityId: booking.id });
      return booking;
    } catch (error) {
      if (isPostgresExclusionViolation(error)) throw new BookingConflict();
      throw error;
    }
  }

  async approve(organizationId: string, actor: Actor, bookingId: string) {
    if (!canManageBookings(actor)) throw new InsufficientPermission();
    const booking = await this.getById(organizationId, bookingId);
    if (booking.status !== "PENDING") throw new InvalidOperation("Only pending bookings can be approved.");
    await this.assertBookable(organizationId, booking);
    await this.assertNoConflict(booking, booking.id);
    try {
      const approved = await this.bookings.update(organizationId, bookingId, { status: "CONFIRMED" });
      if (!approved) throw new BookingNotFound();
      await Promise.all([
        this.notifications.notify({ userId: booking.createdByUserId, organizationId, type: "BOOKING_APPROVED", title: "Booking approved", body: "Your pending booking is now confirmed.", entityId: booking.id }),
        this.audit.record({ organizationId, actorUserId: actor.id, action: "BOOKING_APPROVED", entityType: "booking", entityId: booking.id }),
      ]);
      return approved;
    } catch (error) {
      if (isPostgresExclusionViolation(error)) throw new BookingConflict();
      throw error;
    }
  }

  async reject(organizationId: string, actor: Actor, bookingId: string) {
    if (!canManageBookings(actor)) throw new InsufficientPermission();
    const booking = await this.getById(organizationId, bookingId);
    if (booking.status !== "PENDING") throw new InvalidOperation("Only pending bookings can be rejected.");
    const rejected = await this.bookings.update(organizationId, bookingId, { status: "REJECTED" });
    if (!rejected) throw new BookingNotFound();
    await Promise.all([
      this.notifications.notify({ userId: booking.createdByUserId, organizationId, type: "BOOKING_REJECTED", title: "Booking rejected", body: "Your pending booking was not approved.", entityId: booking.id }),
      this.audit.record({ organizationId, actorUserId: actor.id, action: "BOOKING_REJECTED", entityType: "booking", entityId: booking.id }),
    ]);
    return rejected;
  }

  async checkIn(organizationId: string, actor: Actor, bookingId: string, now = new Date()) {
    const booking = await this.getById(organizationId, bookingId);
    if (booking.createdByUserId !== actor.id) throw new InsufficientPermission();
    if (booking.status !== "CONFIRMED") throw new InvalidOperation("Only confirmed bookings can be checked in.");
    const checkInOpensAt = new Date(booking.startsAt.getTime() - 30 * 60_000);
    if (now < checkInOpensAt || now > booking.endsAt) throw new InvalidOperation("Check-in is available from 30 minutes before the booking until it ends.");
    const checkedIn = await this.bookings.update(organizationId, bookingId, { checkedInAt: now });
    if (!checkedIn) throw new BookingNotFound();
    await this.audit.record({ organizationId, actorUserId: actor.id, action: "BOOKING_CHECKED_IN", entityType: "booking", entityId: bookingId });
    return checkedIn;
  }

  async releaseNoShows(organizationId: string, now = new Date()) {
    const cutoff = new Date(now.getTime() - 15 * 60_000);
    const released = await this.bookings.markUnattendedAsNoShow(organizationId, cutoff);
    await Promise.all(released.map((booking) => this.audit.record({ organizationId, action: "BOOKING_NO_SHOW", entityType: "booking", entityId: booking.id })));
    return released;
  }

  async cancel(organizationId: string, actor: Actor, bookingId: string) {
    const current = await this.getById(organizationId, bookingId);
    if (!canCancelBooking(actor, current.createdByUserId)) throw new InsufficientPermission();
    if (current.status === "CANCELLED") return current;
    const booking = await this.bookings.update(organizationId, bookingId, { status: "CANCELLED" });
    if (!booking) throw new BookingNotFound();
    await Promise.all([
      this.audit.record({ organizationId, actorUserId: actor.id, action: "BOOKING_CANCELLED", entityType: "booking", entityId: booking.id }),
      current.status === "CONFIRMED" ? this.waitlists.notifyVacancy(organizationId, current.resourceId, current.startsAt, current.endsAt) : Promise.resolve([]),
    ]);
    return booking;
  }

  async listPendingApprovals(organizationId: string, actor: Actor) {
    if (!canManageBookings(actor)) throw new InsufficientPermission();
    return this.bookings.listPendingApprovals(organizationId);
  }

  async availability(organizationId: string, resourceId: string, from: Date, to: Date) {
    validateInterval(from, to);
    await this.releaseNoShows(organizationId);
    const resource = await this.resources.findById(organizationId, resourceId);
    if (!resource) throw new ResourceNotFound();
    const [reservations, blocks] = await Promise.all([
      this.bookings.list({ organizationId, resourceId, from, to }),
      this.resources.listBlocks(organizationId, resourceId, from, to),
    ]);
    return { reservations, blocks, availableSlots: deriveAvailableSlots(from, to, [...reservations, ...blocks]) };
  }
}
