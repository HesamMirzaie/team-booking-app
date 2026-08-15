import { createTRPCRouter, protectedProcedure } from "../procedures";

export const authRouter = createTRPCRouter({
  me: protectedProcedure.query(({ ctx }) => ctx.user),
});
