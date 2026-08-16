import { and, asc, eq, gt } from "drizzle-orm";
import type { Database } from "@/server/db";
import { organizationInvitations, organizationMembers, organizations, users, type OrganizationRole } from "@/server/db/schema";

export class OrganizationRepository {
  constructor(private readonly db: Database) {}

  listForUser(userId: string) {
    return this.db
      .select({ organization: organizations, role: organizationMembers.role })
      .from(organizationMembers)
      .innerJoin(organizations, eq(organizations.id, organizationMembers.organizationId))
      .where(eq(organizationMembers.userId, userId))
      .orderBy(asc(organizationMembers.createdAt), asc(organizations.name), asc(organizationMembers.id));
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
      .select({ id: users.id, userId: users.id, name: users.name, email: users.email, username: users.username, role: organizationMembers.role })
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

  async findUserByEmail(email: string) {
    const [user] = await this.db.select().from(users).where(eq(users.email, email)).limit(1);
    return user;
  }

  async createInvitation(values: typeof organizationInvitations.$inferInsert) {
    const [invitation] = await this.db.insert(organizationInvitations).values(values).returning();
    return invitation;
  }

  listInvitations(organizationId: string) {
    return this.db.select().from(organizationInvitations).where(eq(organizationInvitations.organizationId, organizationId));
  }

  listPendingInvitationsForEmail(email: string, now: Date) {
    return this.db.select().from(organizationInvitations).where(and(
      eq(organizationInvitations.email, email),
      eq(organizationInvitations.status, "PENDING"),
      gt(organizationInvitations.expiresAt, now),
    ));
  }

  async findInvitation(invitationId: string) {
    const [invitation] = await this.db.select().from(organizationInvitations).where(eq(organizationInvitations.id, invitationId)).limit(1);
    return invitation;
  }

  async acceptInvitation(invitationId: string, userId: string) {
    return this.db.transaction(async (transaction) => {
      const [invitation] = await transaction.select().from(organizationInvitations).where(eq(organizationInvitations.id, invitationId)).limit(1);
      if (!invitation) return undefined;
      await transaction.insert(organizationMembers).values({
        organizationId: invitation.organizationId,
        userId,
        role: invitation.role,
      }).onConflictDoNothing();
      const [accepted] = await transaction.update(organizationInvitations).set({
        status: "ACCEPTED",
        acceptedAt: new Date(),
        updatedAt: new Date(),
      }).where(eq(organizationInvitations.id, invitationId)).returning();
      return accepted;
    });
  }

  async revokeInvitation(organizationId: string, invitationId: string) {
    const [invitation] = await this.db.update(organizationInvitations).set({ status: "REVOKED", updatedAt: new Date() }).where(and(
      eq(organizationInvitations.id, invitationId),
      eq(organizationInvitations.organizationId, organizationId),
      eq(organizationInvitations.status, "PENDING"),
    )).returning();
    return invitation;
  }
}
