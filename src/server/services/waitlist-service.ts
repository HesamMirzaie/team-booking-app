import { InvalidBookingInterval, InsufficientPermission, ResourceNotFound, WaitlistEntryNotFound } from "@/server/domain/errors";
import { WaitlistRepository } from "@/server/repositories/waitlist-repository";
import { ResourceRepository } from "@/server/repositories/resource-repository";
import { NotificationService } from "./notification-service";
import { AuditService } from "./audit-service";

export class WaitlistService {
  constructor(
    private readonly waitlists: WaitlistRepository,
    private readonly resources: ResourceRepository,
    private readonly notifications: NotificationService,
    private readonly audit: AuditService,
  ) {}

  async join(args: { organizationId: string; userId: string; resourceId: string; startsAt: Date; endsAt: Date }) {
    if (args.startsAt >= args.endsAt) throw new InvalidBookingInterval();
    const resource = await this.resources.findById(args.organizationId, args.resourceId);
    if (!resource) throw new ResourceNotFound();
    const entry = await this.waitlists.create(args);
    if (!entry) throw new Error("Waitlist insert returned no row");
    await this.audit.record({ organizationId: args.organizationId, actorUserId: args.userId, action: "WAITLIST_JOINED", entityType: "waitlist_entry", entityId: entry.id });
    return entry;
  }

  listMine(organizationId: string, userId: string) {
    return this.waitlists.listMine(organizationId, userId);
  }

  async cancel(organizationId: string, userId: string, entryId: string) {
    const entry = await this.waitlists.findById(organizationId, entryId);
    if (!entry) throw new WaitlistEntryNotFound();
    if (entry.userId !== userId) throw new InsufficientPermission();
    await this.waitlists.setStatus([entry.id], "CANCELLED");
    await this.audit.record({ organizationId, actorUserId: userId, action: "WAITLIST_CANCELLED", entityType: "waitlist_entry", entityId: entry.id });
    return entry;
  }

  async notifyVacancy(organizationId: string, resourceId: string, startsAt: Date, endsAt: Date) {
    const entries = await this.waitlists.listMatchingVacancy(organizationId, resourceId, startsAt, endsAt);
    if (!entries.length) return [];
    await this.waitlists.setStatus(entries.map((entry) => entry.id), "NOTIFIED");
    await Promise.all(entries.map((entry) => this.notifications.notify({
      userId: entry.userId,
      organizationId,
      type: "WAITLIST_OPEN",
      title: "A waitlisted resource may be available",
      body: "A booking was cancelled during a time you requested.",
      entityId: entry.id,
    })));
    return entries;
  }
}
