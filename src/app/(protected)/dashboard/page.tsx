"use client";

import { CalendarCheckIcon, CalendarClockIcon, PackageCheckIcon } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { OrganizationGate } from "@/components/organization-gate";
import { PageHeader } from "@/components/page-header";
import { ContentSkeleton, EmptyState, QueryError } from "@/components/query-feedback";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { dateTimeFormatter, dayRange, toDateInput } from "@/lib/client-dates";
import { useTRPC } from "@/lib/trpc";

function DashboardContent({ organizationId }: { organizationId: string }) {
  const trpc = useTRPC();
  const today = dayRange(toDateInput(new Date()));
  const [upcomingRange] = useState(() => {
    const from = new Date();
    const to = new Date(from);
    to.setDate(to.getDate() + 90);
    return { from, to };
  });
  const bookings = useQuery(trpc.booking.list.queryOptions({ organizationId, ...today }));
  const mine = useQuery(trpc.booking.mine.queryOptions({ organizationId, ...upcomingRange }));
  const resources = useQuery(trpc.resource.list.queryOptions({ organizationId }));
  const error = bookings.error ?? mine.error ?? resources.error;

  if (bookings.isPending || mine.isPending || resources.isPending) return <ContentSkeleton rows={4} />;
  if (error) return <QueryError message={error.message} title="Could not load the dashboard" />;

  const confirmedUpcoming = (mine.data ?? []).filter((booking) => booking.status === "CONFIRMED");
  const metrics = [
    { label: "Today's bookings", value: bookings.data?.length ?? 0, icon: CalendarCheckIcon },
    { label: "My upcoming", value: confirmedUpcoming.length, icon: CalendarClockIcon },
    { label: "Active resources", value: resources.data?.length ?? 0, icon: PackageCheckIcon },
  ];

  return (
    <div className="grid gap-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {metrics.map(({ label, value, icon: Icon }) => (
          <Card key={label}>
            <CardHeader><CardDescription>{label}</CardDescription><CardTitle className="text-3xl">{value}</CardTitle></CardHeader>
            <CardContent><Icon className="text-muted-foreground" aria-hidden="true" /></CardContent>
          </Card>
        ))}
      </div>
      <Card>
        <CardHeader><CardTitle>Your next bookings</CardTitle><CardDescription>Confirmed reservations during the next 90 days.</CardDescription></CardHeader>
        <CardContent>
          {!confirmedUpcoming.length ? <EmptyState title="No upcoming bookings" description="Your next confirmed reservations will appear here." /> : (
            <ul className="grid gap-2">
              {confirmedUpcoming.slice(0, 5).map((booking) => (
                <li className="flex flex-col gap-3 rounded-lg border p-3 sm:flex-row sm:items-center sm:justify-between" key={booking.id}>
                  <div className="grid gap-1"><span className="font-medium">{booking.title}</span><time className="text-sm text-muted-foreground">{dateTimeFormatter.format(booking.startsAt)}</time></div>
                  <Badge variant="secondary">{booking.status}</Badge>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export default function DashboardPage() {
  return <><PageHeader title="Dashboard" description="A quick view of today and what you have coming up." /><OrganizationGate>{({ organization }) => <DashboardContent organizationId={organization.id} />}</OrganizationGate></>;
}
