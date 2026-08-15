import { initTRPC, TRPCError } from "@trpc/server";
import superjson from "superjson";
import type { TRPCContext } from "./context";
import { organizationIdSchema } from "@/shared/validation";
import {
  BookingConflict,
  BookingNotFound,
  DomainError,
  InactiveResource,
  InsufficientPermission,
  InvalidBookingInterval,
  InvalidOperation,
  NotOrganizationMember,
  OrganizationNotFound,
  ResourceNotFound,
} from "@/server/domain/errors";

const t = initTRPC.context<TRPCContext>().create({ transformer: superjson });

function translateDomainError(error: DomainError): TRPCError {
  if (error instanceof BookingConflict) return new TRPCError({ code: "CONFLICT", message: error.message, cause: error });
  if (error instanceof BookingNotFound || error instanceof ResourceNotFound || error instanceof OrganizationNotFound) {
    return new TRPCError({ code: "NOT_FOUND", message: error.message, cause: error });
  }
  if (error instanceof NotOrganizationMember || error instanceof InsufficientPermission) {
    return new TRPCError({ code: "FORBIDDEN", message: error.message, cause: error });
  }
  if (error instanceof InvalidBookingInterval || error instanceof InactiveResource || error instanceof InvalidOperation) {
    return new TRPCError({ code: "BAD_REQUEST", message: error.message, cause: error });
  }
  return new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "The operation could not be completed.", cause: error });
}

const errorTranslation = t.middleware(async ({ next }) => {
  try {
    return await next();
  } catch (error) {
    if (error instanceof DomainError) throw translateDomainError(error);
    throw error;
  }
});

const timing = t.middleware(async ({ next, path }) => {
  const startedAt = performance.now();
  const result = await next();
  if (process.env.NODE_ENV === "development") {
    console.info(`${path} took ${Math.round(performance.now() - startedAt)}ms`);
  }
  return result;
});

export const createTRPCRouter = t.router;
export const publicProcedure = t.procedure.use(errorTranslation).use(timing);

export const protectedProcedure = publicProcedure.use(({ ctx, next }) => {
  if (!ctx.session) throw new TRPCError({ code: "UNAUTHORIZED", message: "Sign in is required." });
  return next({ ctx: { ...ctx, user: ctx.session.user } });
});

export const organizationProcedure = protectedProcedure
  .input(organizationIdSchema)
  .use(async ({ ctx, input, next }) => {
    const result = await ctx.services.organization.getMembership(input.organizationId, ctx.user.id);
    return next({
      ctx: {
        ...ctx,
        organization: result.organization,
        membership: result.membership,
      },
    });
  });

export const organizationAdminProcedure = organizationProcedure.use(({ ctx, next }) => {
  if (ctx.membership.role !== "OWNER" && ctx.membership.role !== "ADMIN") {
    throw new TRPCError({ code: "FORBIDDEN", message: "Administrator access is required." });
  }
  return next({ ctx });
});
