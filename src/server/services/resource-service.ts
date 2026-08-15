import { InvalidBookingInterval, InsufficientPermission, ResourceNotFound } from "@/server/domain/errors";
import type { OrganizationRole, ResourceBlockKind, ResourceType } from "@/server/db/schema";
import { ResourceRepository } from "@/server/repositories/resource-repository";

type ResourceInput = {
  name: string;
  description?: string | null;
  type: ResourceType;
  capacity?: number | null;
};

function assertManager(role: OrganizationRole): void {
  if (role !== "OWNER" && role !== "ADMIN") throw new InsufficientPermission();
}

export class ResourceService {
  constructor(private readonly resources: ResourceRepository) {}

  list(organizationId: string, actorRole: OrganizationRole, includeInactive = false) {
    const canSeeInactive = actorRole === "OWNER" || actorRole === "ADMIN";
    return this.resources.list(organizationId, includeInactive && canSeeInactive);
  }

  async getById(organizationId: string, resourceId: string) {
    const resource = await this.resources.findById(organizationId, resourceId);
    if (!resource) throw new ResourceNotFound();
    return resource;
  }

  create(organizationId: string, actorRole: OrganizationRole, input: ResourceInput) {
    assertManager(actorRole);
    return this.resources.create(organizationId, input);
  }

  async update(organizationId: string, actorRole: OrganizationRole, resourceId: string, input: Partial<ResourceInput>) {
    assertManager(actorRole);
    const resource = await this.resources.update(organizationId, resourceId, input);
    if (!resource) throw new ResourceNotFound();
    return resource;
  }

  async archive(organizationId: string, actorRole: OrganizationRole, resourceId: string) {
    assertManager(actorRole);
    const resource = await this.resources.archive(organizationId, resourceId);
    if (!resource) throw new ResourceNotFound();
    return resource;
  }

  async activate(organizationId: string, actorRole: OrganizationRole, resourceId: string) {
    assertManager(actorRole);
    const resource = await this.resources.activate(organizationId, resourceId);
    if (!resource) throw new ResourceNotFound();
    return resource;
  }

  async listBlocks(organizationId: string, resourceId: string, from: Date, to: Date) {
    if (from >= to) throw new InvalidBookingInterval();
    await this.getById(organizationId, resourceId);
    return this.resources.listBlocks(organizationId, resourceId, from, to);
  }

  async createBlock(args: {
    organizationId: string;
    actorRole: OrganizationRole;
    resourceId: string;
    kind: ResourceBlockKind;
    title: string;
    startsAt: Date;
    endsAt: Date;
  }) {
    assertManager(args.actorRole);
    if (args.startsAt >= args.endsAt) throw new InvalidBookingInterval();
    await this.getById(args.organizationId, args.resourceId);
    const block = await this.resources.createBlock(args);
    if (!block) throw new Error("Resource block insert returned no row");
    return block;
  }

  async deleteBlock(args: { organizationId: string; actorRole: OrganizationRole; resourceId: string; blockId: string }) {
    assertManager(args.actorRole);
    const block = await this.resources.deleteBlock(args.organizationId, args.resourceId, args.blockId);
    if (!block) throw new ResourceNotFound();
    return block;
  }
}
