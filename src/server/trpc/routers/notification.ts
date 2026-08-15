import { z } from "zod";
import { createTRPCRouter, protectedProcedure } from "../procedures";

export const notificationRouter = createTRPCRouter({
  mine: protectedProcedure.query(({ ctx }) => ctx.services.notification.listMine(ctx.user.id)),
  markRead: protectedProcedure
    .input(z.object({ notificationId: z.string().uuid() }))
    .mutation(({ ctx, input }) => ctx.services.notification.markRead(ctx.user.id, input.notificationId)),
});
