import { waitlistIdValuesSchema, waitlistValuesSchema } from "@/shared/validation";
import { createTRPCRouter, organizationProcedure } from "../procedures";

export const waitlistRouter = createTRPCRouter({
  mine: organizationProcedure.query(({ ctx }) => ctx.services.waitlist.listMine(ctx.organization.id, ctx.user.id)),
  join: organizationProcedure
    .input(waitlistValuesSchema)
    .mutation(({ ctx, input }) => ctx.services.waitlist.join({
      organizationId: ctx.organization.id, userId: ctx.user.id, resourceId: input.resourceId,
      startsAt: input.startsAt, endsAt: input.endsAt,
    })),
  cancel: organizationProcedure
    .input(waitlistIdValuesSchema)
    .mutation(({ ctx, input }) => ctx.services.waitlist.cancel(ctx.organization.id, ctx.user.id, input.entryId)),
});
