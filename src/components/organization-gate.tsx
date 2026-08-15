"use client";

import { useQuery } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { useTRPC } from "@/lib/trpc";
import type { RouterOutputs } from "@/lib/trpc-types";

type Membership = RouterOutputs["organization"]["listMine"][number];

export function OrganizationGate({ children }: { children: (membership: Membership) => ReactNode }) {
  const trpc = useTRPC();
  const organizations = useQuery(trpc.organization.listMine.queryOptions());
  if (organizations.isPending) return <p className="state">Loading organization…</p>;
  if (organizations.error) return <p className="error" role="alert">{organizations.error.message}</p>;
  const membership = organizations.data?.[0];
  if (!membership) {
    return <div className="empty"><h2>No organization yet</h2><p>Run the seed script or ask an owner to invite you.</p></div>;
  }
  return children(membership);
}
