"use client";

import { ArrowUpRightIcon, CalendarCheckIcon, CalendarClockIcon, PackageCheckIcon } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { OrganizationGate } from "@/components/organization-gate";
import { PageHeader } from "@/components/page-header";
import { ContentSkeleton, EmptyState, QueryError } from "@/components/query-feedback";
import { Badge } from "@/components/ui/badge";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { dateTimeFormatter, dayRange, toDateInput } from "@/lib/client-dates";
import { useTRPC } from "@/lib/trpc";

const dayFormatter = new Intl.DateTimeFormat(undefined, { weekday: "long", month: "long", day: "numeric" });

function DashboardContent({ organizationId, organizationName }: { organizationId: string; organizationName: string }) {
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
    { label: "My upcoming", value: confirmedUpcoming.length, icon: CalendarClockIcon },
    { label: "Active resources", value: resources.data?.length ?? 0, icon: PackageCheckIcon },
  ];
  const todayBookingCount = bookings.data?.length ?? 0;

  return (
    <div className="grid gap-4 xl:grid-cols-12">
      <Card className="relative min-h-80 xl:col-span-7" data-reveal tone="primary">
        <CardHeader>
          <Badge variant="secondary">Today</Badge>
          <CardAction><ArrowUpRightIcon aria-hidden="true" /></CardAction>
          <CardTitle className="max-w-md text-3xl leading-tight sm:text-4xl">Your shared space, in motion.</CardTitle>
          <CardDescription>{organizationName} · {dayFormatter.format(new Date())}</CardDescription>
        </CardHeader>
        <CardContent className="mt-auto flex items-end justify-between gap-6">
          <div>
            <p className="font-mono text-xs font-semibold tracking-wider uppercase">Bookings today</p>
            <p className="text-7xl leading-none font-medium tabular-nums sm:text-8xl">{todayBookingCount}</p>
          </div>
          <div className="hidden size-32 place-items-center rounded-full border border-primary-foreground/25 sm:grid">
            <CalendarCheckIcon aria-hidden="true" />
          </div>
        </CardContent>
      </Card>
      <div className="grid gap-4 sm:grid-cols-2 xl:col-span-5 xl:grid-cols-1">
        {metrics.map(({ label, value, icon: Icon }) => (
          <Card data-reveal="2" key={label}>
            <CardHeader>
              <CardDescription className="font-mono text-xs font-semibold tracking-wider uppercase">{label}</CardDescription>
              <CardTitle className="text-5xl tabular-nums">{value}</CardTitle>
              <CardAction><span className="flex size-10 items-center justify-center rounded-full bg-background/70"><Icon aria-hidden="true" /></span></CardAction>
            </CardHeader>
            <CardContent><p className="text-muted-foreground">Live organization data</p></CardContent>
          </Card>
        ))}
      </div>
      <Card className="xl:col-span-8" data-reveal="3">
        <CardHeader><CardTitle>Your next bookings</CardTitle><CardDescription>Confirmed reservations during the next 90 days.</CardDescription></CardHeader>
        <CardContent>
          {!confirmedUpcoming.length ? <EmptyState title="No upcoming bookings" description="Your next confirmed reservations will appear here." /> : (
            <ul className="grid gap-2">
              {confirmedUpcoming.slice(0, 5).map((booking) => (
                <li className="flex flex-col gap-3 rounded-[var(--radius)] border bg-background/60 p-4 sm:flex-row sm:items-center sm:justify-between" key={booking.id}>
                  <div className="grid gap-1"><span className="font-medium">{booking.title}</span><time className="text-sm text-muted-foreground">{dateTimeFormatter.format(booking.startsAt)}</time></div>
                  <Badge variant="secondary">{booking.status}</Badge>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
      <Card className="xl:col-span-4" data-reveal="3" tone="dark">
        <CardHeader>
          <CardDescription className="font-mono text-xs font-semibold tracking-wider uppercase">Workspace pulse</CardDescription>
          <CardTitle>Key functions</CardTitle>
        </CardHeader>
        <CardContent>
          <dl className="grid gap-5">
            <div className="flex items-end justify-between gap-4 border-b border-background/15 pb-4"><dt className="text-background/65">Booking activity</dt><dd className="text-2xl font-medium tabular-nums">{todayBookingCount}</dd></div>
            <div className="flex items-end justify-between gap-4 border-b border-background/15 pb-4"><dt className="text-background/65">Resource inventory</dt><dd className="text-2xl font-medium tabular-nums">{resources.data?.length ?? 0}</dd></div>
            <div className="flex items-end justify-between gap-4"><dt className="text-background/65">Personal queue</dt><dd className="text-2xl font-medium tabular-nums">{confirmedUpcoming.length}</dd></div>
          </dl>
        </CardContent>
      </Card>
    </div>
  );
}

export default function DashboardPage() {
  return <><PageHeader eyebrow="Operational overview" title="Dashboard" description="A focused view of today's workspace activity and what is coming next." /><OrganizationGate>{({ organization }) => <DashboardContent organizationId={organization.id} organizationName={organization.name} />}</OrganizationGate></>;
}
