import { fetchRequestHandler } from "@trpc/server/adapters/fetch";
import { appRouter } from "@/server/trpc/root";
import { createTRPCContext } from "@/server/trpc/context";

function handler(request: Request) {
  return fetchRequestHandler({
    endpoint: "/api/trpc",
    req: request,
    router: appRouter,
    createContext: () => createTRPCContext(request.headers),
    onError: process.env.NODE_ENV === "development"
      ? ({ path, error }) => console.error(`tRPC failed on ${path ?? "unknown"}: ${error.message}`)
      : undefined,
  });
}

export { handler as GET, handler as POST };
