import { initTRPC, TRPCError } from "@trpc/server";
import superjson from "superjson";
import type { TRPCContext } from "./context";
import { organizationIdSchema } from "@/shared/validation";
import { DomainError } from "@/server/domain/errors";

const t = initTRPC.context<TRPCContext>().create({ transformer: superjson });

function translateDomainError(error: DomainError): TRPCError {
  const code = (() => {
    switch (error.code) {
      case "BOOKING_CONFLICT": return "CONFLICT";
      case "BOOKING_NOT_FOUND":
      case "RESOURCE_NOT_FOUND":
      case "ORGANIZATION_NOT_FOUND":
      case "INVITATION_NOT_FOUND":
      case "WAITLIST_ENTRY_NOT_FOUND": return "NOT_FOUND";
      case "NOT_ORGANIZATION_MEMBER":
      case "INSUFFICIENT_PERMISSION": return "FORBIDDEN";
      case "INVALID_BOOKING_INTERVAL":
      case "INACTIVE_RESOURCE":
      case "INVALID_OPERATION":
      case "AVAILABILITY_BLOCKED":
      case "INVITATION_EXPIRED": return "BAD_REQUEST";
      default: return "INTERNAL_SERVER_ERROR";
    }
  })();
  const message = code === "INTERNAL_SERVER_ERROR" ? "The operation could not be completed." : error.message;
  return new TRPCError({ code, message, cause: error });
}

const errorTranslation = t.middleware(async ({ next }) => {
  try {
    const result = await next();
    if (!result.ok && result.error.cause instanceof DomainError) {
      throw translateDomainError(result.error.cause);
    }
    return result;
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
