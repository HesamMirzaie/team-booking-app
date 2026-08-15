import { z } from "zod";
import {
  availabilityValuesSchema,
  bookingRangeValuesSchema,
  createBookingValuesSchema,
  recurringBookingValuesSchema,
  updateBookingValuesSchema,
} from "@/shared/validation";
import { createTRPCRouter, organizationProcedure } from "../procedures";

export const bookingRouter = createTRPCRouter({
  list: organizationProcedure
    .input(bookingRangeValuesSchema)
    .query(({ ctx, input }) => ctx.services.booking.list({ ...input, organizationId: ctx.organization.id })),
  mine: organizationProcedure
    .input(bookingRangeValuesSchema)
    .query(({ ctx, input }) => ctx.services.booking.mine({ ...input, organizationId: ctx.organization.id }, ctx.user.id)),
  getById: organizationProcedure
    .input(z.object({ bookingId: z.string().uuid() }))
    .query(({ ctx, input }) => ctx.services.booking.getById(ctx.organization.id, input.bookingId)),
  availability: organizationProcedure
    .input(availabilityValuesSchema)
    .query(({ ctx, input }) => ctx.services.booking.availability(
      ctx.organization.id,
      input.resourceId,
      input.from,
      input.to,
    )),
  create: organizationProcedure
    .input(createBookingValuesSchema)
    .mutation(({ ctx, input }) => ctx.services.booking.create(
      ctx.organization.id,
      { id: ctx.user.id, role: ctx.membership.role },
      input,
    )),
  createRecurring: organizationProcedure
    .input(recurringBookingValuesSchema)
    .mutation(({ ctx, input }) => ctx.services.booking.createRecurring({
      organizationId: ctx.organization.id,
      actor: { id: ctx.user.id, role: ctx.membership.role },
      resourceId: input.resourceId, title: input.title, description: input.description,
      startsAt: input.startsAt, endsAt: input.endsAt, frequency: input.frequency,
      interval: input.interval, occurrenceCount: input.occurrenceCount,
    })),
  update: organizationProcedure
    .input(updateBookingValuesSchema)
    .mutation(({ ctx, input }) => {
      const { bookingId, ...values } = input;
      return ctx.services.booking.update(
        ctx.organization.id,
        { id: ctx.user.id, role: ctx.membership.role },
        bookingId,
        values,
      );
    }),
  cancel: organizationProcedure
    .input(z.object({ bookingId: z.string().uuid() }))
    .mutation(({ ctx, input }) => ctx.services.booking.cancel(
      ctx.organization.id,
      { id: ctx.user.id, role: ctx.membership.role },
      input.bookingId,
    )),
  pendingApprovals: organizationProcedure
    .query(({ ctx }) => ctx.services.booking.listPendingApprovals(ctx.organization.id, { id: ctx.user.id, role: ctx.membership.role })),
  approve: organizationProcedure
    .input(z.object({ bookingId: z.string().uuid() }))
    .mutation(({ ctx, input }) => ctx.services.booking.approve(ctx.organization.id, { id: ctx.user.id, role: ctx.membership.role }, input.bookingId)),
  reject: organizationProcedure
    .input(z.object({ bookingId: z.string().uuid() }))
    .mutation(({ ctx, input }) => ctx.services.booking.reject(ctx.organization.id, { id: ctx.user.id, role: ctx.membership.role }, input.bookingId)),
  checkIn: organizationProcedure
    .input(z.object({ bookingId: z.string().uuid() }))
    .mutation(({ ctx, input }) => ctx.services.booking.checkIn(ctx.organization.id, { id: ctx.user.id, role: ctx.membership.role }, input.bookingId)),
  releaseNoShows: organizationProcedure
    .mutation(({ ctx }) => ctx.services.booking.releaseNoShows(ctx.organization.id)),
});
