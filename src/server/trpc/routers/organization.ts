import { z } from "zod";
import { invitationIdValuesSchema, invitationValuesSchema } from "@/shared/validation";
import { createTRPCRouter, organizationProcedure, protectedProcedure } from "../procedures";

export const organizationRouter = createTRPCRouter({
  listMine: protectedProcedure.query(({ ctx }) => ctx.services.organization.listMine(ctx.user.id)),
  getById: organizationProcedure.query(({ ctx }) => ctx.organization),
  create: protectedProcedure
    .input(z.object({
      name: z.string().trim().min(1).max(120),
      slug: z.string().trim().min(2).max(80).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
    }))
    .mutation(({ ctx, input }) => ctx.services.organization.create(input.name, input.slug, ctx.user.id)),
  members: organizationProcedure.query(({ ctx }) => ctx.services.organization.listMembers(ctx.organization.id)),
  updateMemberRole: organizationProcedure
    .input(z.object({ userId: z.string().min(1), role: z.enum(["OWNER", "ADMIN", "MEMBER"]) }))
    .mutation(({ ctx, input }) => ctx.services.organization.updateMemberRole({
      organizationId: ctx.organization.id,
      actorUserId: ctx.user.id,
      actorRole: ctx.membership.role,
      userId: input.userId,
      role: input.role,
    })),
  invitations: organizationProcedure.query(({ ctx }) => ctx.services.organization.listInvitations(ctx.organization.id, ctx.membership.role)),
  invite: organizationProcedure
    .input(invitationValuesSchema)
    .mutation(({ ctx, input }) => ctx.services.organization.invite({
      organizationId: ctx.organization.id,
      actorUserId: ctx.user.id,
      actorRole: ctx.membership.role,
      email: input.email,
      role: input.role,
    })),
  revokeInvitation: organizationProcedure
    .input(invitationIdValuesSchema)
    .mutation(({ ctx, input }) => ctx.services.organization.revokeInvitation(ctx.organization.id, ctx.user.id, ctx.membership.role, input.invitationId)),
  pendingInvitations: protectedProcedure.query(({ ctx }) => ctx.services.organization.listPendingInvitations(ctx.user.email)),
  acceptInvitation: protectedProcedure
    .input(invitationIdValuesSchema)
    .mutation(({ ctx, input }) => ctx.services.organization.acceptInvitation(input.invitationId, ctx.user.id, ctx.user.email)),
});
