"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
import { ContentSkeleton, EmptyState, QueryError } from "@/components/query-feedback";
import { Button } from "@/components/ui/button";
import { useTRPC } from "@/lib/trpc";
import type { RouterOutputs } from "@/lib/trpc-types";

type Membership = RouterOutputs["organization"]["listMine"][number];
type OrganizationContextValue = {
  memberships: Membership[];
  activeMembership: Membership | undefined;
  setActiveOrganizationId: (organizationId: string) => void;
};

const OrganizationContext = createContext<OrganizationContextValue | null>(null);

export function OrganizationProvider({ children }: { children: ReactNode }) {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const organizations = useQuery(trpc.organization.listMine.queryOptions());
  const invitations = useQuery(trpc.organization.pendingInvitations.queryOptions());
  const accept = useMutation(trpc.organization.acceptInvitation.mutationOptions({
    onSuccess: () => queryClient.invalidateQueries({ queryKey: trpc.organization.listMine.queryKey() }),
  }));
  const [selectedOrganizationId, setSelectedOrganizationId] = useState<string>();
  const value = useMemo(() => {
    const memberships = organizations.data ?? [];
    return {
      memberships,
      activeMembership: memberships.find((membership) => membership.organization.id === selectedOrganizationId) ?? memberships[0],
      setActiveOrganizationId: setSelectedOrganizationId,
    };
  }, [organizations.data, selectedOrganizationId]);

  if (organizations.isPending) return <ContentSkeleton rows={2} />;
  if (organizations.error) return <QueryError message={organizations.error.message} title="Could not load your organization" />;
  if (!value.activeMembership) return <div className="grid gap-4"><EmptyState title="No organization yet" description="Accept an invitation or ask an owner to add you to an organization." />
    {!!invitations.data?.length && <section className="grid gap-2" aria-label="Pending invitations">{invitations.data.map((invitation) => <div className="flex items-center justify-between rounded-lg border p-3" key={invitation.id}><span>{invitation.role.toLowerCase()} invitation for {invitation.email}</span><Button size="sm" disabled={accept.isPending} onClick={() => accept.mutate({ invitationId: invitation.id })}>Accept</Button></div>)}</section>}
  </div>;
  return <OrganizationContext.Provider value={value}>{children}</OrganizationContext.Provider>;
}

export function useOrganization() {
  const context = useContext(OrganizationContext);
  if (!context) throw new Error("useOrganization must be used within OrganizationProvider.");
  return context;
}
