import { and, eq } from "drizzle-orm";
import type { Database } from "@/server/db";
import { organizationMembers, organizations, users, type OrganizationRole } from "@/server/db/schema";

export class OrganizationRepository {
  constructor(private readonly db: Database) {}

  listForUser(userId: string) {
    return this.db
      .select({ organization: organizations, role: organizationMembers.role })
      .from(organizationMembers)
      .innerJoin(organizations, eq(organizations.id, organizationMembers.organizationId))
      .where(eq(organizationMembers.userId, userId));
  }

  async findMembership(organizationId: string, userId: string) {
    const [result] = await this.db
      .select({ organization: organizations, membership: organizationMembers })
      .from(organizationMembers)
      .innerJoin(organizations, eq(organizations.id, organizationMembers.organizationId))
      .where(and(eq(organizationMembers.organizationId, organizationId), eq(organizationMembers.userId, userId)))
      .limit(1);
    return result;
  }

  async create(name: string, slug: string, ownerUserId: string) {
    return this.db.transaction(async (transaction) => {
      const [organization] = await transaction.insert(organizations).values({ name, slug }).returning();
      if (!organization) throw new Error("Organization insert returned no row");
      await transaction.insert(organizationMembers).values({ organizationId: organization.id, userId: ownerUserId, role: "OWNER" });
      return organization;
    });
  }

  listMembers(organizationId: string) {
    return this.db
      .select({ id: users.id, name: users.name, email: users.email, role: organizationMembers.role })
      .from(organizationMembers)
      .innerJoin(users, eq(users.id, organizationMembers.userId))
      .where(eq(organizationMembers.organizationId, organizationId));
  }

  async updateMemberRole(organizationId: string, userId: string, role: OrganizationRole) {
    const [membership] = await this.db
      .update(organizationMembers)
      .set({ role, updatedAt: new Date() })
      .where(and(eq(organizationMembers.organizationId, organizationId), eq(organizationMembers.userId, userId)))
      .returning();
    return membership;
  }
}
