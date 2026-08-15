import type { Database } from "@/server/db";
import { AnalyticsRepository } from "@/server/repositories/analytics-repository";
import { AuditRepository } from "@/server/repositories/audit-repository";
import { BookingRepository } from "@/server/repositories/booking-repository";
import { NotificationRepository } from "@/server/repositories/notification-repository";
import { OrganizationRepository } from "@/server/repositories/organization-repository";
import { ResourceRepository } from "@/server/repositories/resource-repository";
import { WaitlistRepository } from "@/server/repositories/waitlist-repository";
import { AnalyticsService } from "./analytics-service";
import { AuditService } from "./audit-service";
import { BookingService } from "./booking-service";
import { NotificationService } from "./notification-service";
import { OrganizationService } from "./organization-service";
import { ResourceService } from "./resource-service";
import { WaitlistService } from "./waitlist-service";

export function createServices(db: Database) {
  const resources = new ResourceRepository(db);
  const audit = new AuditService(new AuditRepository(db));
  const notifications = new NotificationService(new NotificationRepository(db));
  const waitlist = new WaitlistService(new WaitlistRepository(db), resources, notifications, audit);
  return {
    analytics: new AnalyticsService(new AnalyticsRepository(db)),
    audit,
    booking: new BookingService(new BookingRepository(db), resources, waitlist, notifications, audit),
    notification: notifications,
    organization: new OrganizationService(new OrganizationRepository(db), notifications, audit),
    resource: new ResourceService(resources),
    waitlist,
  };
}

export type Services = ReturnType<typeof createServices>;
