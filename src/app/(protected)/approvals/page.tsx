"use client";

import { CheckIcon, XIcon } from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { OrganizationGate } from "@/components/organization-gate";
import { PageHeader } from "@/components/page-header";
import { ContentSkeleton, EmptyState, QueryError } from "@/components/query-feedback";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { dateTimeFormatter } from "@/lib/client-dates";
import { useTRPC } from "@/lib/trpc";

function ApprovalContent({ organizationId, canManage }: { organizationId: string; canManage: boolean }) {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const approvals = useQuery({ ...trpc.booking.pendingApprovals.queryOptions({ organizationId }), enabled: canManage });
  const refresh = () => Promise.all([
    queryClient.invalidateQueries({ queryKey: trpc.booking.pendingApprovals.queryKey() }),
    queryClient.invalidateQueries({ queryKey: trpc.booking.list.queryKey() }),
    queryClient.invalidateQueries({ queryKey: trpc.booking.mine.queryKey() }),
  ]);
  const approve = useMutation(trpc.booking.approve.mutationOptions({ onSuccess: async () => { toast.success("Booking approved."); await refresh(); } }));
  const reject = useMutation(trpc.booking.reject.mutationOptions({ onSuccess: async () => { toast.success("Booking rejected."); await refresh(); } }));
  if (!canManage) return <EmptyState title="Administrator access required" description="Only owners and administrators can review approval-required bookings." />;
  if (approvals.isPending) return <ContentSkeleton rows={4} />;
  if (approvals.error) return <QueryError title="Could not load approvals" message={approvals.error.message} />;
  if (!approvals.data.length) return <EmptyState title="No pending approvals" description="Bookings for approval-required resources will appear here." />;
  return <Card><CardHeader><CardTitle>Pending requests</CardTitle><CardDescription>Approval confirms the resource interval at the database boundary.</CardDescription></CardHeader><CardContent><ul className="grid gap-2">{approvals.data.map((booking) => <li className="flex flex-col gap-3 rounded-lg border p-3 sm:flex-row sm:items-center sm:justify-between" key={booking.id}><div><p className="font-medium">{booking.title}</p><time className="text-sm text-muted-foreground">{dateTimeFormatter.format(booking.startsAt)} – {dateTimeFormatter.format(booking.endsAt)}</time></div><div className="flex gap-2"><Button size="sm" disabled={approve.isPending || reject.isPending} onClick={() => approve.mutate({ organizationId, bookingId: booking.id })}><CheckIcon data-icon="inline-start" />Approve</Button><Button variant="outline" size="sm" disabled={approve.isPending || reject.isPending} onClick={() => reject.mutate({ organizationId, bookingId: booking.id })}><XIcon data-icon="inline-start" />Reject</Button></div></li>)}</ul></CardContent></Card>;
}

export default function ApprovalsPage() {
  return <><PageHeader title="Booking approvals" description="Review bookings for resources that require approval." /><OrganizationGate>{(membership) => <ApprovalContent organizationId={membership.organization.id} canManage={membership.role !== "MEMBER"} />}</OrganizationGate></>;
}
