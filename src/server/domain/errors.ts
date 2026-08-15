export abstract class DomainError extends Error {
  abstract readonly code: string;
}

export class BookingNotFound extends DomainError {
  readonly code = "BOOKING_NOT_FOUND";
  constructor() { super("Booking not found."); }
}
export class ResourceNotFound extends DomainError {
  readonly code = "RESOURCE_NOT_FOUND";
  constructor() { super("Resource not found."); }
}
export class OrganizationNotFound extends DomainError {
  readonly code = "ORGANIZATION_NOT_FOUND";
  constructor() { super("Organization not found."); }
}
export class NotOrganizationMember extends DomainError {
  readonly code = "NOT_ORGANIZATION_MEMBER";
  constructor() { super("You are not a member of this organization."); }
}
export class InsufficientPermission extends DomainError {
  readonly code = "INSUFFICIENT_PERMISSION";
  constructor(message = "You do not have permission to perform this action.") { super(message); }
}
export class InvalidBookingInterval extends DomainError {
  readonly code = "INVALID_BOOKING_INTERVAL";
  constructor() { super("Booking start must be before its end."); }
}
export class BookingConflict extends DomainError {
  readonly code = "BOOKING_CONFLICT";
  constructor(
    readonly conflicting?: { startsAt: Date; endsAt: Date },
  ) { super("This resource is already booked for the selected time."); }
}
export class InactiveResource extends DomainError {
  readonly code = "INACTIVE_RESOURCE";
  constructor() { super("Inactive resources cannot be booked."); }
}
export class InvalidOperation extends DomainError {
  readonly code = "INVALID_OPERATION";
}
export class AvailabilityBlocked extends DomainError {
  readonly code = "AVAILABILITY_BLOCKED";
  constructor() { super("This resource is unavailable for the selected time."); }
}
export class InvitationNotFound extends DomainError {
  readonly code = "INVITATION_NOT_FOUND";
  constructor() { super("Invitation not found."); }
}
export class InvitationExpired extends DomainError {
  readonly code = "INVITATION_EXPIRED";
  constructor() { super("This invitation has expired."); }
}
export class WaitlistEntryNotFound extends DomainError {
  readonly code = "WAITLIST_ENTRY_NOT_FOUND";
  constructor() { super("Waitlist entry not found."); }
}

export function isPostgresExclusionViolation(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && error.code === "23P01";
}
