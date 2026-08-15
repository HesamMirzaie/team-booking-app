"use client";

import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { OrganizationGate } from "@/components/organization-gate";
import { PageHeader } from "@/components/page-header";
import { ContentSkeleton, EmptyState, QueryError } from "@/components/query-feedback";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { toDateInput } from "@/lib/client-dates";
import { useTRPC } from "@/lib/trpc";

function AnalyticsContent({ organizationId, canManage }: { organizationId: string; canManage: boolean }) {
  const trpc = useTRPC();
  const [fromDate, setFromDate] = useState(() => toDateInput(new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)));
  const [toDate, setToDate] = useState(() => toDateInput(new Date()));
  const analytics = useQuery({ ...trpc.analytics.utilization.queryOptions({ organizationId, from: new Date(`${fromDate}T00:00:00`), to: new Date(`${toDate}T23:59:59`) }), enabled: canManage });
  if (!canManage) return <EmptyState title="Administrator access required" description="Utilization analytics are available to owners and administrators." />;
  return <Card><CardHeader><CardTitle>Resource utilization</CardTitle><CardDescription>Confirmed booking time as a percentage of the selected time range.</CardDescription></CardHeader><CardContent className="grid gap-4"><div className="grid gap-4 sm:grid-cols-2"><Field><FieldLabel htmlFor="analytics-from">From</FieldLabel><Input id="analytics-from" type="date" value={fromDate} onChange={(event) => setFromDate(event.target.value)} /></Field><Field><FieldLabel htmlFor="analytics-to">To</FieldLabel><Input id="analytics-to" type="date" value={toDate} onChange={(event) => setToDate(event.target.value)} /></Field></div>{analytics.isPending ? <ContentSkeleton rows={4} /> : analytics.error ? <QueryError title="Could not load analytics" message={analytics.error.message} /> : !analytics.data.length ? <EmptyState title="No resources" description="Add resources to see utilization." /> : <ul className="grid gap-3">{analytics.data.map((item) => <li key={item.resource.id}><div className="mb-1 flex justify-between text-sm"><span>{item.resource.name} ({item.bookingCount} bookings)</span><span>{item.utilizationPercent}%</span></div><Progress value={Math.min(item.utilizationPercent, 100)} /><p className="mt-1 text-xs text-muted-foreground">{item.bookedMinutes} booked minutes</p></li>)}</ul>}</CardContent></Card>;
}

export default function AnalyticsPage() { return <><PageHeader title="Analytics" description="See how your organization's resources are used." /><OrganizationGate>{(membership) => <AnalyticsContent organizationId={membership.organization.id} canManage={membership.role !== "MEMBER"} />}</OrganizationGate></>; }
