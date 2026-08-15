"use client";

import { ArrowLeftIcon, ArrowRightIcon, CalendarPlusIcon, InfoIcon } from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { OrganizationGate } from "@/components/organization-gate";
import { PageHeader } from "@/components/page-header";
import { ContentSkeleton, QueryError } from "@/components/query-feedback";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { TimeWheelPicker } from "@/components/time-wheel-picker";
import { combineLocalDateTime, dayRange, timeFormatter, toDateInput } from "@/lib/client-dates";
import { useTRPC } from "@/lib/trpc";

const calendarHours = Array.from({ length: 11 }, (_, index) => index + 8);

function BookingsContent({ organizationId }: { organizationId: string }) {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const [date, setDate] = useState(() => toDateInput(new Date()));
  const [resourceId, setResourceId] = useState("");
  const [startsAtTime, setStartsAtTime] = useState("09:00");
  const [endsAtTime, setEndsAtTime] = useState("10:00");
  const range = dayRange(date);
  const listInput = { organizationId, ...range, ...(resourceId ? { resourceId } : {}) };
  const bookings = useQuery(trpc.booking.list.queryOptions(listInput));
  const resources = useQuery(trpc.resource.list.queryOptions({ organizationId }));
  const create = useMutation(trpc.booking.create.mutationOptions({
    onSuccess: async () => {
      toast.success("Booking confirmed.");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: trpc.booking.list.queryKey() }),
        queryClient.invalidateQueries({ queryKey: trpc.booking.mine.queryKey() }),
        queryClient.invalidateQueries({ queryKey: trpc.booking.availability.queryKey() }),
      ]);
    },
  }));
  const createRecurring = useMutation(trpc.booking.createRecurring.mutationOptions({
    onSuccess: async (result) => {
      toast.success(`${result.bookings.length} bookings created.`);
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
    const form = new FormData(event.currentTarget);
    const values = {
      organizationId,
      resourceId: String(form.get("resourceId")),
      title: String(form.get("title")),
      description: String(form.get("description")) || null,
      startsAt: combineLocalDateTime(date, startsAtTime),
      endsAt: combineLocalDateTime(date, endsAtTime),
    };
    const occurrenceCount = Number(form.get("occurrenceCount"));
    if (occurrenceCount > 1) {
      createRecurring.mutate({ ...values, frequency: String(form.get("frequency")) as "DAILY" | "WEEKLY", interval: Number(form.get("interval")) || 1, occurrenceCount });
      return;
    }
    create.mutate(values);
  }

  return (
    <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1.6fr)_minmax(320px,0.8fr)]">
      <Card>
        <CardHeader>
          <CardTitle>Day schedule</CardTitle>
          <CardDescription>Confirmed organization bookings in your local timezone.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="flex items-end gap-2">
              <Button variant="outline" size="icon" onClick={() => moveDay(-1)} aria-label="Previous day"><ArrowLeftIcon /></Button>
              <Field><FieldLabel htmlFor="booking-date">Date</FieldLabel><Input id="booking-date" type="date" value={date} onChange={(event) => setDate(event.target.value)} /></Field>
              <Button variant="outline" size="icon" onClick={() => moveDay(1)} aria-label="Next day"><ArrowRightIcon /></Button>
            </div>
            <Field className="sm:max-w-xs"><FieldLabel htmlFor="resource-filter">Resource</FieldLabel>
              <NativeSelect id="resource-filter" className="w-full" value={resourceId} onChange={(event) => setResourceId(event.target.value)}>
                <NativeSelectOption value="">All resources</NativeSelectOption>
                {resources.data?.map((resource) => <NativeSelectOption key={resource.id} value={resource.id}>{resource.name}</NativeSelectOption>)}
              </NativeSelect>
            </Field>
          </div>
          {bookings.error && <QueryError message={bookings.error.message} title="Could not load bookings" />}
          {resources.error && <QueryError message={resources.error.message} title="Could not load resources" />}
          {bookings.isPending ? <ContentSkeleton rows={6} /> : (
            <div className="overflow-hidden rounded-xl border bg-card" aria-label={`Bookings for ${date}`}>
              {calendarHours.map((hour) => {
                const events = (bookings.data ?? []).filter((booking) => booking.startsAt.getHours() === hour);
                return (
                  <div className="grid min-h-16 grid-cols-[4.5rem_1fr] border-b last:border-b-0" key={hour}>
                    <time className="border-r p-3 text-xs text-muted-foreground">{String(hour).padStart(2, "0")}:00</time>
                    <div className="flex flex-wrap gap-2 p-2">
                      {events.map((booking) => {
                        const resource = resources.data?.find((item) => item.id === booking.resourceId);
                        return <article className="min-w-48 rounded-lg border-l-4 border-primary bg-accent p-2 text-sm" key={booking.id}><strong>{resource?.name ?? "Resource"}</strong><div>{booking.title}</div><small className="text-muted-foreground">{timeFormatter.format(booking.startsAt)}–{timeFormatter.format(booking.endsAt)}</small></article>;
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>New booking</CardTitle><CardDescription>Reserve an active resource for the selected day.</CardDescription></CardHeader>
        <CardContent>
          <form onSubmit={submit}><FieldGroup>
            <Field><FieldLabel htmlFor="resourceId">Resource</FieldLabel>
              <NativeSelect id="resourceId" name="resourceId" className="w-full" required defaultValue="" disabled={resources.isPending || !resources.data?.length}>
                <NativeSelectOption value="" disabled>{resources.isPending ? "Loading resources…" : resources.data?.length ? "Select a resource" : "No active resources"}</NativeSelectOption>
                {resources.data?.map((resource) => <NativeSelectOption key={resource.id} value={resource.id}>{resource.name}</NativeSelectOption>)}
              </NativeSelect>
              {!resources.isPending && !resources.error && !resources.data?.length && <FieldDescription>No active resources are available. Ask an administrator or visit <Link href="/resources">Resources</Link>.</FieldDescription>}
            </Field>
            <Field><FieldLabel htmlFor="title">Title</FieldLabel><Input id="title" name="title" required maxLength={200} /></Field>
            <Field><FieldLabel htmlFor="description">Description</FieldLabel><Textarea id="description" name="description" maxLength={2000} /></Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field><FieldLabel>Start time</FieldLabel><TimeWheelPicker id="startsAt" label="Start time" onValueChange={setStartsAtTime} value={startsAtTime} /></Field>
              <Field><FieldLabel>End time</FieldLabel><TimeWheelPicker id="endsAt" label="End time" onValueChange={setEndsAtTime} value={endsAtTime} /></Field>
            </div>
            <div className="grid gap-4 sm:grid-cols-3"><Field><FieldLabel htmlFor="frequency">Repeat</FieldLabel><NativeSelect id="frequency" name="frequency" className="w-full"><NativeSelectOption value="WEEKLY">Weekly</NativeSelectOption><NativeSelectOption value="DAILY">Daily</NativeSelectOption></NativeSelect></Field><Field><FieldLabel htmlFor="interval">Every</FieldLabel><Input id="interval" name="interval" type="number" min="1" max="52" defaultValue="1" /></Field><Field><FieldLabel htmlFor="occurrenceCount">Occurrences</FieldLabel><Input id="occurrenceCount" name="occurrenceCount" type="number" min="1" max="52" defaultValue="1" /></Field></div>
            <FieldDescription>Use one occurrence for a single booking. Recurring series are validated atomically.</FieldDescription>
            {create.error && <QueryError message={create.error.message} title="Booking not created" />}
            {createRecurring.error && <QueryError message={createRecurring.error.message} title="Recurring booking not created" />}
            <Button type="submit" size="lg" disabled={create.isPending || !resources.data?.length}>{create.isPending ? <Spinner data-icon="inline-start" /> : <CalendarPlusIcon data-icon="inline-start" />}{create.isPending ? "Confirming…" : "Create booking"}</Button>
            <Alert><InfoIcon /><AlertTitle>Server confirmation required</AlertTitle><AlertDescription>We wait for PostgreSQL because another user may reserve the same interval concurrently.</AlertDescription></Alert>
          </FieldGroup></form>
        </CardContent>
      </Card>
    </div>
  );
}

export default function BookingsPage() {
  return <><PageHeader title="Booking calendar" description="Browse a day, filter by resource, and create a reservation." /><OrganizationGate>{({ organization }) => <BookingsContent organizationId={organization.id} />}</OrganizationGate></>;
}
