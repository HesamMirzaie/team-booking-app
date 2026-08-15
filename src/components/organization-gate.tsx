"use client";

import type { ReactNode } from "react";
import { useOrganization } from "@/components/organization-provider";
import type { RouterOutputs } from "@/lib/trpc-types";

type Membership = RouterOutputs["organization"]["listMine"][number];

export function OrganizationGate({ children }: { children: (membership: Membership) => ReactNode }) {
  const { activeMembership } = useOrganization();
  return activeMembership ? children(activeMembership) : null;
}
