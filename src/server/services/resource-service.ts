import { InsufficientPermission, ResourceNotFound } from "@/server/domain/errors";
import type { OrganizationRole, ResourceType } from "@/server/db/schema";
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
}
