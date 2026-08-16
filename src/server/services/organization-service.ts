import { randomUUID } from "node:crypto";
import { InsufficientPermission, InvitationExpired, InvitationNotFound, NotOrganizationMember, OrganizationNotFound } from "@/server/domain/errors";
import type { OrganizationRole } from "@/server/db/schema";
import { OrganizationRepository } from "@/server/repositories/organization-repository";
import { AuditService } from "./audit-service";
import { NotificationService } from "./notification-service";

export function createOrganizationSlug(name: string, suffix = randomUUID()) {
  const base = name
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40) || "organization";
  return `${base}-${suffix}`;
}

export class OrganizationService {
  constructor(
    private readonly organizations: OrganizationRepository,
    private readonly notifications: NotificationService,
    private readonly audit: AuditService,
  ) {}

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

  create(name: string, ownerUserId: string) {
    return this.organizations.create(name, createOrganizationSlug(name), ownerUserId);
  }

  listMembers(organizationId: string) {
    return this.organizations.listMembers(organizationId);
  }

  async updateMemberRole(args: {
    organizationId: string;
    actorUserId: string;
    actorRole: OrganizationRole;
    userId: string;
    role: OrganizationRole;
  }) {
    if (args.actorRole !== "OWNER") throw new InsufficientPermission();
    if (args.role === "OWNER") throw new InsufficientPermission("Owner role transfers are not supported by this action.");
    const target = await this.organizations.findMembership(args.organizationId, args.userId);
    if (!target) throw new NotOrganizationMember();
    if (target.membership.role === "OWNER") throw new InsufficientPermission("An owner role cannot be changed by this action.");
    const membership = await this.organizations.updateMemberRole(args.organizationId, args.userId, args.role);
    if (!membership) throw new NotOrganizationMember();
    await this.audit.record({ organizationId: args.organizationId, actorUserId: args.actorUserId, action: "MEMBER_ROLE_CHANGED", entityType: "organization_member", entityId: membership.id, metadata: { userId: args.userId, role: args.role } });
    return membership;
  }

  async invite(args: {
    organizationId: string;
    actorUserId: string;
    actorRole: OrganizationRole;
    email: string;
    role: OrganizationRole;
  }) {
    if (args.actorRole !== "OWNER" && args.actorRole !== "ADMIN") throw new InsufficientPermission();
    const email = args.email.trim().toLowerCase();
    const existing = await this.organizations.listPendingInvitationsForEmail(email, new Date());
    if (existing.some((invitation) => invitation.organizationId === args.organizationId)) {
      throw new Error("A pending invitation already exists for this email.");
    }
    const invitation = await this.organizations.createInvitation({
      organizationId: args.organizationId,
      createdByUserId: args.actorUserId,
      email,
      role: args.role,
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    });
    if (!invitation) throw new Error("Invitation insert returned no row");
    const user = await this.organizations.findUserByEmail(email);
    if (user) {
      await this.notifications.notify({
        userId: user.id,
        organizationId: args.organizationId,
        type: "INVITATION",
        title: "You have a team invitation",
        body: "Open notifications to review and accept the invitation.",
        entityId: invitation.id,
      });
    }
    await this.audit.record({ organizationId: args.organizationId, actorUserId: args.actorUserId, action: "INVITATION_CREATED", entityType: "organization_invitation", entityId: invitation.id, metadata: { email, role: args.role } });
    return invitation;
  }

  listInvitations(organizationId: string, actorRole: OrganizationRole) {
    if (actorRole !== "OWNER" && actorRole !== "ADMIN") throw new InsufficientPermission();
    return this.organizations.listInvitations(organizationId);
  }

  listPendingInvitations(email: string) {
    return this.organizations.listPendingInvitationsForEmail(email.trim().toLowerCase(), new Date());
  }

  async acceptInvitation(invitationId: string, userId: string, email: string) {
    const invitation = await this.organizations.findInvitation(invitationId);
    if (!invitation) throw new InvitationNotFound();
    if (invitation.status !== "PENDING" || invitation.expiresAt <= new Date()) throw new InvitationExpired();
    if (invitation.email !== email.trim().toLowerCase()) throw new InsufficientPermission();
    const accepted = await this.organizations.acceptInvitation(invitationId, userId);
    if (!accepted) throw new InvitationNotFound();
    await this.audit.record({ organizationId: invitation.organizationId, actorUserId: userId, action: "INVITATION_ACCEPTED", entityType: "organization_invitation", entityId: invitation.id });
    return accepted;
  }

  async revokeInvitation(organizationId: string, actorUserId: string, actorRole: OrganizationRole, invitationId: string) {
    if (actorRole !== "OWNER" && actorRole !== "ADMIN") throw new InsufficientPermission();
    const invitation = await this.organizations.revokeInvitation(organizationId, invitationId);
    if (!invitation) throw new InvitationNotFound();
    await this.audit.record({ organizationId, actorUserId, action: "INVITATION_REVOKED", entityType: "organization_invitation", entityId: invitationId });
    return invitation;
  }
}
