import { analyticsRangeValuesSchema } from "@/shared/validation";
import { createTRPCRouter, organizationAdminProcedure } from "../procedures";

export const analyticsRouter = createTRPCRouter({
  utilization: organizationAdminProcedure
    .input(analyticsRangeValuesSchema)
    .query(({ ctx, input }) => ctx.services.analytics.utilization(ctx.organization.id, input.from, input.to)),
});
