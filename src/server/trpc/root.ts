import { createTRPCRouter } from "./procedures";
import { authRouter } from "./routers/auth";
import { analyticsRouter } from "./routers/analytics";
import { auditRouter } from "./routers/audit";
import { bookingRouter } from "./routers/booking";
import { organizationRouter } from "./routers/organization";
import { resourceRouter } from "./routers/resource";
import { notificationRouter } from "./routers/notification";
import { waitlistRouter } from "./routers/waitlist";

export const appRouter = createTRPCRouter({
  analytics: analyticsRouter,
  audit: auditRouter,
  auth: authRouter,
  booking: bookingRouter,
  organization: organizationRouter,
  notification: notificationRouter,
  resource: resourceRouter,
  waitlist: waitlistRouter,
});

export type AppRouter = typeof appRouter;
