"use client";

import { useQuery } from "@tanstack/react-query";
import { OrganizationGate } from "@/components/organization-gate";
import { PageHeader } from "@/components/page-header";
import { ContentSkeleton, EmptyState, QueryError } from "@/components/query-feedback";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { dateTimeFormatter } from "@/lib/client-dates";
import { useTRPC } from "@/lib/trpc";

function ActivityContent({ organizationId, canManage }: { organizationId: string; canManage: boolean }) {
  const trpc = useTRPC();
  const activity = useQuery({ ...trpc.audit.list.queryOptions({ organizationId }), enabled: canManage });
  if (!canManage) return <EmptyState title="Administrator access required" description="Activity logs are visible to owners and administrators." />;
  if (activity.isPending) return <ContentSkeleton rows={5} />;
  if (activity.error) return <QueryError title="Could not load activity" message={activity.error.message} />;
  return <Card><CardHeader><CardTitle>Activity log</CardTitle><CardDescription>A minimal record of organization-changing actions.</CardDescription></CardHeader><CardContent>{!activity.data.length ? <EmptyState title="No activity yet" description="New bookings and resource changes will appear here." /> : <ul className="grid gap-2">{activity.data.map((event) => <li className="rounded-lg border p-3" key={event.id}><p className="font-medium">{event.action.replaceAll("_", " ")}</p><p className="text-sm text-muted-foreground">{event.entityType} · {dateTimeFormatter.format(event.createdAt)}</p></li>)}</ul>}</CardContent></Card>;
}

export default function ActivityPage() { return <><PageHeader title="Activity" description="Audit trail for bookings, resources, invitations, and roles." /><OrganizationGate>{(membership) => <ActivityContent organizationId={membership.organization.id} canManage={membership.role !== "MEMBER"} />}</OrganizationGate></>; }
