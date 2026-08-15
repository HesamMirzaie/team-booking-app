import { InsufficientPermission, NotOrganizationMember, OrganizationNotFound } from "@/server/domain/errors";
import type { OrganizationRole } from "@/server/db/schema";
import { OrganizationRepository } from "@/server/repositories/organization-repository";

export class OrganizationService {
  constructor(private readonly organizations: OrganizationRepository) {}

  listMine(userId: string) {
    return this.organizations.listForUser(userId);
  }

  async getMembership(organizationId: string, userId: string) {
    const result = await this.organizations.findMembership(organizationId, userId);
    if (!result) throw new NotOrganizationMember();
    return result;
  }

  async getById(organizationId: string, userId: string) {
    const result = await this.getMembership(organizationId, userId);
    if (!result.organization) throw new OrganizationNotFound();
    return result.organization;
  }

  create(name: string, slug: string, ownerUserId: string) {
    return this.organizations.create(name, slug, ownerUserId);
  }

  listMembers(organizationId: string) {
    return this.organizations.listMembers(organizationId);
  }

  async updateMemberRole(args: {
    organizationId: string;
    actorRole: OrganizationRole;
    userId: string;
    role: OrganizationRole;
  }) {
    if (args.actorRole !== "OWNER") throw new InsufficientPermission();
    const membership = await this.organizations.updateMemberRole(args.organizationId, args.userId, args.role);
    if (!membership) throw new NotOrganizationMember();
    return membership;
  }
}
