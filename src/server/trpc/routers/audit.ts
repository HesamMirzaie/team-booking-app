import { z } from "zod";
import { createTRPCRouter, organizationAdminProcedure } from "../procedures";

export const auditRouter = createTRPCRouter({
  list: organizationAdminProcedure
    .input(z.object({ cursor: z.coerce.date().optional() }))
    .query(({ ctx, input }) => ctx.services.audit.list(ctx.organization.id, input.cursor)),
});
