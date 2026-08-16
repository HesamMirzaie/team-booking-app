import { z } from "zod";

export const organizationIdSchema = z.object({ organizationId: z.string().uuid() });
export const createOrganizationValuesSchema = z.object({
  name: z.string().trim().min(1).max(120),
});

const intervalFields = {
  startsAt: z.coerce.date(),
  endsAt: z.coerce.date(),
};

function validateInterval(
  { startsAt, endsAt }: { startsAt: Date; endsAt: Date },
  context: z.RefinementCtx,
) {
  if (startsAt >= endsAt) {
    context.addIssue({ code: "custom", path: ["endsAt"], message: "End must be after start." });
  }
}

const createBookingFields = {
    resourceId: z.string().uuid(),
    title: z.string().trim().min(1).max(200),
    description: z.string().trim().max(2000).nullish(),
    ...intervalFields,
};

export const createBookingValuesSchema = z.object(createBookingFields).superRefine(validateInterval);
export const createBookingSchema = z.object({ organizationId: z.string().uuid(), ...createBookingFields }).superRefine(validateInterval);

const updateBookingFields = {
    bookingId: z.string().uuid(),
    resourceId: z.string().uuid().optional(),
    title: z.string().trim().min(1).max(200).optional(),
    description: z.string().trim().max(2000).nullable().optional(),
    startsAt: z.coerce.date().optional(),
    endsAt: z.coerce.date().optional(),
};
function validateOptionalInterval(
  { startsAt, endsAt }: { startsAt?: Date; endsAt?: Date },
  context: z.RefinementCtx,
) {
    if (startsAt && endsAt && startsAt >= endsAt) {
      context.addIssue({ code: "custom", path: ["endsAt"], message: "End must be after start." });
    }
}
export const updateBookingValuesSchema = z.object(updateBookingFields).superRefine(validateOptionalInterval);
export const updateBookingSchema = z.object({ organizationId: z.string().uuid(), ...updateBookingFields }).superRefine(validateOptionalInterval);

const bookingRangeFields = {
    from: z.coerce.date(),
    to: z.coerce.date(),
    resourceId: z.string().uuid().optional(),
    userId: z.string().optional(),
};
function validateRange({ from, to }: { from: Date; to: Date }, context: z.RefinementCtx) {
    if (from >= to) context.addIssue({ code: "custom", path: ["to"], message: "Range end must follow start." });
}
export const bookingRangeValuesSchema = z.object(bookingRangeFields).superRefine(validateRange);
export const bookingRangeSchema = z.object({ organizationId: z.string().uuid(), ...bookingRangeFields }).superRefine(validateRange);

const availabilityFields = { from: z.coerce.date(), to: z.coerce.date(), resourceId: z.string().uuid() };
export const availabilityValuesSchema = z.object(availabilityFields).superRefine(validateRange);
export const availabilitySchema = z.object({ organizationId: z.string().uuid(), ...availabilityFields }).superRefine(validateRange);

export const resourceInputSchema = z.object({
  organizationId: z.string().uuid(),
  name: z.string().trim().min(1).max(120),
  description: z.string().trim().max(2000).nullish(),
  type: z.enum(["MEETING_ROOM", "DESK", "EQUIPMENT"]),
  capacity: z.number().int().positive().nullable().optional(),
  requiresApproval: z.boolean().optional(),
});

export const recurringBookingValuesSchema = z.object({
  ...createBookingFields,
  frequency: z.enum(["DAILY", "WEEKLY"]),
  interval: z.number().int().min(1).max(52).default(1),
  occurrenceCount: z.number().int().min(2).max(52),
}).superRefine(validateInterval);

export const resourceBlockValuesSchema = z.object({
  resourceId: z.string().uuid(),
  kind: z.enum(["MAINTENANCE", "UNAVAILABLE"]),
  title: z.string().trim().min(1).max(200),
  startsAt: z.coerce.date(),
  endsAt: z.coerce.date(),
}).superRefine(validateInterval);

export const resourceBlockRangeValuesSchema = z.object({
  resourceId: z.string().uuid(),
  from: z.coerce.date(),
  to: z.coerce.date(),
}).superRefine(validateRange);

export const invitationValuesSchema = z.object({
  email: z.string().trim().email().max(320),
  role: z.enum(["ADMIN", "MEMBER"]),
});

export const invitationIdValuesSchema = z.object({ invitationId: z.string().uuid() });

export const waitlistValuesSchema = z.object({
  resourceId: z.string().uuid(),
  startsAt: z.coerce.date(),
  endsAt: z.coerce.date(),
}).superRefine(validateInterval);

export const waitlistIdValuesSchema = z.object({ entryId: z.string().uuid() });

export const analyticsRangeValuesSchema = z.object({ from: z.coerce.date(), to: z.coerce.date() }).superRefine(validateRange);
