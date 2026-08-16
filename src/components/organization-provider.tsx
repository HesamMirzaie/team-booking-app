"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { CreateOrganizationForm } from "@/components/create-organization-form";
import { ContentSkeleton, QueryError } from "@/components/query-feedback";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { useTRPC } from "@/lib/trpc";
import type { RouterOutputs } from "@/lib/trpc-types";

const ACTIVE_ORGANIZATION_STORAGE_KEY = "team-booking:active-organization:v1";

function readActiveOrganizationId() {
  try {
    return window.localStorage.getItem(ACTIVE_ORGANIZATION_STORAGE_KEY) ?? undefined;
  } catch {
    return undefined;
  }
}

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
  const [selectedOrganizationId, setSelectedOrganizationId] = useState(readActiveOrganizationId);
  const setActiveOrganizationId = useCallback((organizationId: string) => {
    setSelectedOrganizationId(organizationId);
    try {
      window.localStorage.setItem(ACTIVE_ORGANIZATION_STORAGE_KEY, organizationId);
    } catch {
      // Selection remains usable for this session when storage is unavailable.
    }
  }, []);
  const organizations = useQuery(trpc.organization.listMine.queryOptions());
  const invitations = useQuery(trpc.organization.pendingInvitations.queryOptions());
  const accept = useMutation(trpc.organization.acceptInvitation.mutationOptions({
    onSuccess: async (invitation) => {
      await queryClient.invalidateQueries({ queryKey: trpc.organization.listMine.queryKey() });
      setActiveOrganizationId(invitation.organizationId);
    },
  }));
  const value = useMemo(() => {
    const memberships = organizations.data ?? [];
    return {
      memberships,
      activeMembership: memberships.find((membership) => membership.organization.id === selectedOrganizationId) ?? memberships[0],
      setActiveOrganizationId,
    };
  }, [organizations.data, selectedOrganizationId, setActiveOrganizationId]);

  useEffect(() => {
    const activeOrganizationId = value.activeMembership?.organization.id;
    if (activeOrganizationId && activeOrganizationId !== selectedOrganizationId) {
      try {
        window.localStorage.setItem(ACTIVE_ORGANIZATION_STORAGE_KEY, activeOrganizationId);
      } catch {
        // The deterministic fallback still works when storage is unavailable.
      }
    }
  }, [selectedOrganizationId, value.activeMembership?.organization.id]);

  if (organizations.isPending) return <ContentSkeleton rows={2} />;
  if (organizations.error) return <QueryError message={organizations.error.message} title="Could not load your organization" />;
  if (!value.activeMembership) return (
    <main className="grid min-h-svh place-items-center p-4 sm:p-8">
      <Card className="w-full max-w-lg" data-reveal>
        <CardHeader className="text-center">
          <span className="font-mono text-xs font-semibold tracking-[0.18em] text-muted-foreground uppercase">Workspace setup</span>
          <CardTitle className="text-2xl">Set up your workspace</CardTitle>
          <CardDescription>Create an organization or accept a pending invitation to continue.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-5">
          <section className="grid gap-3" aria-label="Pending invitations">
            <h2 className="font-medium">Pending invitations</h2>
            {invitations.isPending && <ContentSkeleton rows={1} />}
            {invitations.error && <QueryError message={invitations.error.message} title="Could not load invitations" />}
            {invitations.data?.length === 0 && <p className="text-sm text-muted-foreground">You have no pending invitations.</p>}
            {invitations.data?.map((invitation) => (
              <div className="flex items-center justify-between gap-3 rounded-[var(--radius)] border bg-background/60 p-4" key={invitation.id}>
                <span className="text-sm">{invitation.role.toLowerCase()} invitation for {invitation.email}</span>
                <Button size="sm" disabled={accept.isPending} onClick={() => accept.mutate({ invitationId: invitation.id })}>Accept</Button>
              </div>
            ))}
            {accept.error && <QueryError message={accept.error.message} title="Could not accept invitation" />}
          </section>
          <Separator />
          <section className="grid gap-3" aria-labelledby="create-organization-title">
            <div>
              <h2 className="font-medium" id="create-organization-title">Create organization</h2>
              <p className="text-sm text-muted-foreground">You will become the owner.</p>
            </div>
            <CreateOrganizationForm onCreated={setActiveOrganizationId} />
          </section>
        </CardContent>
      </Card>
    </main>
  );
  return <OrganizationContext.Provider value={value}>{children}</OrganizationContext.Provider>;
}

export function useOrganization() {
  const context = useContext(OrganizationContext);
  if (!context) throw new Error("useOrganization must be used within OrganizationProvider.");
  return context;
}
