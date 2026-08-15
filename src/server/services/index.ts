import type { Database } from "@/server/db";
import { BookingRepository } from "@/server/repositories/booking-repository";
import { OrganizationRepository } from "@/server/repositories/organization-repository";
import { ResourceRepository } from "@/server/repositories/resource-repository";
import { BookingService } from "./booking-service";
import { OrganizationService } from "./organization-service";
import { ResourceService } from "./resource-service";

export function createServices(db: Database) {
  const resources = new ResourceRepository(db);
  return {
    booking: new BookingService(new BookingRepository(db), resources),
    organization: new OrganizationService(new OrganizationRepository(db)),
    resource: new ResourceService(resources),
  };
}

export type Services = ReturnType<typeof createServices>;
