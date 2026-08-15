import { createTRPCRouter } from "./procedures";
import { authRouter } from "./routers/auth";
import { bookingRouter } from "./routers/booking";
import { organizationRouter } from "./routers/organization";
import { resourceRouter } from "./routers/resource";

export const appRouter = createTRPCRouter({
  auth: authRouter,
  booking: bookingRouter,
  organization: organizationRouter,
  resource: resourceRouter,
});

export type AppRouter = typeof appRouter;
