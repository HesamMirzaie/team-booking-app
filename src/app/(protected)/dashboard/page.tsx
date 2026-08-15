"use client";

import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { OrganizationGate } from "@/components/organization-gate";
import { dayRange, toDateInput, dateTimeFormatter } from "@/lib/client-dates";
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

  const loading = bookings.isPending || mine.isPending || resources.isPending;
  const error = bookings.error ?? mine.error ?? resources.error;
  if (loading) return <p className="state">Loading dashboard…</p>;
  if (error) return <p className="error" role="alert">{error.message}</p>;

  return (
    <>
      <div className="grid three">
        <article className="card"><span className="muted">Today&apos;s bookings</span><p className="metric">{bookings.data?.length ?? 0}</p></article>
        <article className="card"><span className="muted">My upcoming</span><p className="metric">{mine.data?.filter((item) => item.status === "CONFIRMED").length ?? 0}</p></article>
        <article className="card"><span className="muted">Active resources</span><p className="metric">{resources.data?.length ?? 0}</p></article>
      </div>
      <section className="card" style={{ marginTop: 20 }}>
        <h2>Your next bookings</h2>
        {!mine.data?.length ? <p className="muted">Nothing booked in the next 90 days.</p> : (
          <ul className="list">
            {mine.data.slice(0, 5).map((booking) => (
              <li className="list-item" key={booking.id}>
                <div><strong>{booking.title}</strong><p className="muted">{dateTimeFormatter.format(booking.startsAt)}</p></div>
                <span className={`badge ${booking.status === "CANCELLED" ? "cancelled" : ""}`}>{booking.status}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}

export default function DashboardPage() {
  return (
    <>
      <header className="page-header"><div><h1>Dashboard</h1><p className="muted">A quick view of today and what you have coming up.</p></div></header>
      <OrganizationGate>{({ organization }) => <DashboardContent organizationId={organization.id} />}</OrganizationGate>
    </>
  );
}
