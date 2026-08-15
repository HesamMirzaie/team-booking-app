"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { OrganizationGate } from "@/components/organization-gate";
import { dateTimeFormatter } from "@/lib/client-dates";
import { useTRPC } from "@/lib/trpc";

function MyBookingsContent({ organizationId }: { organizationId: string }) {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const [{ from, to }] = useState(() => {
    const from = new Date();
    const to = new Date(from);
    from.setFullYear(from.getFullYear() - 1);
    to.setFullYear(to.getFullYear() + 1);
    return { from, to };
  });
  const input = { organizationId, from, to };
  const options = trpc.booking.mine.queryOptions(input);
  const mine = useQuery(options);
  const cancel = useMutation(trpc.booking.cancel.mutationOptions({
    onMutate: async ({ bookingId }) => {
      await queryClient.cancelQueries({ queryKey: options.queryKey });
      const previous = queryClient.getQueryData(options.queryKey);
      queryClient.setQueryData(options.queryKey, previous?.map((booking) => booking.id === bookingId ? { ...booking, status: "CANCELLED" as const } : booking));
      return { previous };
    },
    onError: (_error, _input, context) => queryClient.setQueryData(options.queryKey, context?.previous),
    onSettled: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: trpc.booking.mine.queryKey() }),
        queryClient.invalidateQueries({ queryKey: trpc.booking.list.queryKey() }),
        queryClient.invalidateQueries({ queryKey: trpc.booking.availability.queryKey() }),
      ]);
    },
  }));
  const edit = useMutation(trpc.booking.update.mutationOptions({
    onSuccess: () => queryClient.invalidateQueries({ queryKey: trpc.booking.mine.queryKey() }),
  }));

  function editTitle(bookingId: string, current: string) {
    const title = window.prompt("Booking title", current)?.trim();
    if (title && title !== current) edit.mutate({ organizationId, bookingId, title });
  }

  if (mine.isPending) return <p className="state">Loading your bookings…</p>;
  if (mine.error) return <p className="error" role="alert">{mine.error.message}</p>;
  const now = new Date();
  const groups = [
    ["Upcoming", mine.data.filter((booking) => booking.status === "CONFIRMED" && booking.endsAt >= now)],
    ["Past", mine.data.filter((booking) => booking.status === "CONFIRMED" && booking.endsAt < now)],
    ["Cancelled", mine.data.filter((booking) => booking.status === "CANCELLED")],
  ] as const;

  return <div className="grid">{groups.map(([label, items]) => <section className="card" key={label}><h2>{label}</h2>{!items.length ? <p className="muted">No {label.toLowerCase()} bookings.</p> : <ul className="list">{items.map((booking) => <li className="list-item" key={booking.id}><div><strong>{booking.title}</strong><p className="muted">{dateTimeFormatter.format(booking.startsAt)} – {dateTimeFormatter.format(booking.endsAt)}</p></div>{booking.status === "CONFIRMED" && booking.endsAt >= now && <div className="actions"><button className="button secondary" onClick={() => editTitle(booking.id, booking.title)}>Edit title</button><button className="button danger" disabled={cancel.isPending} onClick={() => cancel.mutate({ organizationId, bookingId: booking.id })}>Cancel</button></div>}</li>)}</ul>}</section>)}</div>;
}

export default function MyBookingsPage() {
  return <><header className="page-header"><div><h1>My bookings</h1><p className="muted">Manage your upcoming reservations and review history.</p></div></header><OrganizationGate>{({ organization }) => <MyBookingsContent organizationId={organization.id} />}</OrganizationGate></>;
}
