"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { OrganizationGate } from "@/components/organization-gate";
import { combineLocalDateTime, dayRange, timeFormatter, toDateInput } from "@/lib/client-dates";
import { useTRPC } from "@/lib/trpc";

function BookingsContent({ organizationId }: { organizationId: string }) {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const [date, setDate] = useState(() => toDateInput(new Date()));
  const [resourceId, setResourceId] = useState("");
  const [notice, setNotice] = useState<string>();
  const range = dayRange(date);
  const listInput = { organizationId, ...range, ...(resourceId ? { resourceId } : {}) };
  const bookings = useQuery(trpc.booking.list.queryOptions(listInput));
  const resources = useQuery(trpc.resource.list.queryOptions({ organizationId }));
  const create = useMutation(trpc.booking.create.mutationOptions({
    onSuccess: async () => {
      setNotice("Booking confirmed.");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: trpc.booking.list.queryKey() }),
        queryClient.invalidateQueries({ queryKey: trpc.booking.mine.queryKey() }),
        queryClient.invalidateQueries({ queryKey: trpc.booking.availability.queryKey() }),
      ]);
    },
  }));

  function moveDay(delta: number) {
    const next = new Date(`${date}T12:00:00`);
    next.setDate(next.getDate() + delta);
    setDate(toDateInput(next));
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setNotice(undefined);
    const form = new FormData(event.currentTarget);
    create.mutate({
      organizationId,
      resourceId: String(form.get("resourceId")),
      title: String(form.get("title")),
      description: String(form.get("description")) || null,
      startsAt: combineLocalDateTime(date, String(form.get("startsAt"))),
      endsAt: combineLocalDateTime(date, String(form.get("endsAt"))),
    });
  }

  const hours = Array.from({ length: 11 }, (_, index) => index + 8);
  return (
    <div className="grid two">
      <section>
        <div className="toolbar">
          <button className="button secondary" onClick={() => moveDay(-1)} aria-label="Previous day">←</button>
          <label>Date<input type="date" value={date} onChange={(event) => setDate(event.target.value)} /></label>
          <button className="button secondary" onClick={() => moveDay(1)} aria-label="Next day">→</button>
          <label>Resource<select value={resourceId} onChange={(event) => setResourceId(event.target.value)}><option value="">All resources</option>{resources.data?.map((resource) => <option key={resource.id} value={resource.id}>{resource.name}</option>)}</select></label>
        </div>
        {bookings.error && <p className="error" role="alert">{bookings.error.message}</p>}
        {resources.error && <p className="error" role="alert">Could not load resources: {resources.error.message}</p>}
        <div className="calendar" aria-label={`Bookings for ${date}`}>
          {hours.map((hour) => {
            const events = bookings.data?.filter((booking) => booking.startsAt.getHours() === hour) ?? [];
            return <div className="calendar-row" key={hour}><time className="calendar-time">{String(hour).padStart(2, "0")}:00</time><div className="calendar-events">{events.map((booking) => { const resource = resources.data?.find((item) => item.id === booking.resourceId); return <article className="event" key={booking.id}><strong>{resource?.name ?? "Resource"}</strong><div>{booking.title}</div><small>{timeFormatter.format(booking.startsAt)}–{timeFormatter.format(booking.endsAt)}</small></article>; })}</div></div>;
          })}
        </div>
      </section>
      <aside className="card">
        <h2>New booking</h2>
        <form className="form" onSubmit={submit}>
          <label>Resource<select name="resourceId" required defaultValue="" disabled={resources.isPending || !resources.data?.length}><option value="" disabled>{resources.isPending ? "Loading resources…" : resources.data?.length ? "Select a resource" : "No active resources"}</option>{resources.data?.map((resource) => <option key={resource.id} value={resource.id}>{resource.name}</option>)}</select></label>
          {!resources.isPending && !resources.error && !resources.data?.length && <p className="error" role="status">No active resources are available. An administrator can add one on the <Link href="/resources"><u>Resources page</u></Link>.</p>}
          <label>Title<input name="title" required maxLength={200} /></label>
          <label>Description<textarea name="description" maxLength={2000} /></label>
          <div className="form-row"><label>Start time<input name="startsAt" type="time" required /></label><label>End time<input name="endsAt" type="time" required /></label></div>
          {create.error && <p className="error" role="alert">{create.error.message}</p>}
          {notice && <p className="success" role="status">{notice}</p>}
          <button className="button" disabled={create.isPending}>{create.isPending ? "Confirming…" : "Create booking"}</button>
          <p className="muted">Creation waits for PostgreSQL confirmation because another user may reserve the same interval concurrently.</p>
        </form>
      </aside>
    </div>
  );
}

export default function BookingsPage() {
  return <><header className="page-header"><div><h1>Booking calendar</h1><p className="muted">Day view uses your local timezone.</p></div></header><OrganizationGate>{({ organization }) => <BookingsContent organizationId={organization.id} />}</OrganizationGate></>;
}
