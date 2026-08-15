import { z } from "zod";
import { resourceInputSchema } from "@/shared/validation";
import { createTRPCRouter, organizationAdminProcedure, organizationProcedure } from "../procedures";

const valuesSchema = resourceInputSchema.omit({ organizationId: true });

export const resourceRouter = createTRPCRouter({
  list: organizationProcedure
    .input(z.object({ includeInactive: z.boolean().optional() }))
    .query(({ ctx, input }) => ctx.services.resource.list(ctx.organization.id, ctx.membership.role, input.includeInactive)),
  getById: organizationProcedure
    .input(z.object({ resourceId: z.string().uuid() }))
    .query(({ ctx, input }) => ctx.services.resource.getById(ctx.organization.id, input.resourceId)),
  create: organizationAdminProcedure
    .input(valuesSchema)
    .mutation(({ ctx, input }) => ctx.services.resource.create(ctx.organization.id, ctx.membership.role, input)),
  update: organizationAdminProcedure
    .input(z.object({ resourceId: z.string().uuid() }).extend(valuesSchema.partial().shape))
    .mutation(({ ctx, input }) => {
      const { resourceId, ...values } = input;
      return ctx.services.resource.update(ctx.organization.id, ctx.membership.role, resourceId, values);
    }),
  archive: organizationAdminProcedure
    .input(z.object({ resourceId: z.string().uuid() }))
    .mutation(({ ctx, input }) => ctx.services.resource.archive(ctx.organization.id, ctx.membership.role, input.resourceId)),
  activate: organizationAdminProcedure
    .input(z.object({ resourceId: z.string().uuid() }))
    .mutation(({ ctx, input }) => ctx.services.resource.activate(ctx.organization.id, ctx.membership.role, input.resourceId)),
});
