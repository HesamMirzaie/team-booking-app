"use client";

import { BellRingIcon, Trash2Icon } from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { OrganizationGate } from "@/components/organization-gate";
import { PageHeader } from "@/components/page-header";
import { ContentSkeleton, EmptyState, QueryError } from "@/components/query-feedback";
import { TimeWheelPicker } from "@/components/time-wheel-picker";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { combineLocalDateTime, dateTimeFormatter, toDateInput } from "@/lib/client-dates";
import { useTRPC } from "@/lib/trpc";

function WaitlistContent({ organizationId }: { organizationId: string }) {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const [date, setDate] = useState(() => toDateInput(new Date()));
  const [startsAtTime, setStartsAtTime] = useState("09:00");
  const [endsAtTime, setEndsAtTime] = useState("10:00");
  const resources = useQuery(trpc.resource.list.queryOptions({ organizationId }));
  const entries = useQuery(trpc.waitlist.mine.queryOptions({ organizationId }));
  const refresh = () => queryClient.invalidateQueries({ queryKey: trpc.waitlist.mine.queryKey() });
  const join = useMutation(trpc.waitlist.join.mutationOptions({
    onSuccess: async () => {
      toast.success("Added to the waitlist.");
      await refresh();
    },
  }));
  const cancel = useMutation(trpc.waitlist.cancel.mutationOptions({
    onSuccess: async () => {
      toast.success("Waitlist entry cancelled.");
      await refresh();
    },
  }));

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    join.mutate({
      organizationId,
      resourceId: String(data.get("resourceId")),
      startsAt: combineLocalDateTime(date, startsAtTime),
      endsAt: combineLocalDateTime(date, endsAtTime),
    });
  }

  return (
    <div className="grid items-start gap-6 lg:grid-cols-2">
      <Card>
        <CardHeader><CardTitle>Join the waitlist</CardTitle><CardDescription>We notify you when a matching confirmed booking is cancelled.</CardDescription></CardHeader>
        <CardContent>
          <form onSubmit={submit}><FieldGroup>
            <Field><FieldLabel htmlFor="waitlist-date">Date</FieldLabel><Input id="waitlist-date" type="date" value={date} onChange={(event) => setDate(event.target.value)} required /></Field>
            <Field><FieldLabel htmlFor="waitlist-resource">Resource</FieldLabel><NativeSelect id="waitlist-resource" className="w-full" name="resourceId" required defaultValue=""><NativeSelectOption value="" disabled>Select a resource</NativeSelectOption>{resources.data?.map((resource) => <NativeSelectOption key={resource.id} value={resource.id}>{resource.name}</NativeSelectOption>)}</NativeSelect></Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field><FieldLabel>Start</FieldLabel><TimeWheelPicker id="waitlist-start" label="Waitlist start time" onValueChange={setStartsAtTime} value={startsAtTime} /></Field>
              <Field><FieldLabel>End</FieldLabel><TimeWheelPicker id="waitlist-end" label="Waitlist end time" onValueChange={setEndsAtTime} value={endsAtTime} /></Field>
            </div>
            {join.error && <QueryError title="Could not join waitlist" message={join.error.message} />}
            <Button disabled={join.isPending}><BellRingIcon data-icon="inline-start" />Join waitlist</Button>
          </FieldGroup></form>
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>Your waitlist</CardTitle><CardDescription>Notifications appear when availability changes.</CardDescription></CardHeader>
        <CardContent>{entries.isPending ? <ContentSkeleton rows={3} /> : entries.error ? <QueryError title="Could not load waitlist" message={entries.error.message} /> : !entries.data.length ? <EmptyState title="No waitlist entries" description="Add a desired resource and time range." /> : <ul className="grid gap-2">{entries.data.map((entry) => <li className="flex items-center justify-between rounded-lg border p-3" key={entry.id}><span><span className="block font-medium">{entry.status}</span><time className="text-sm text-muted-foreground">{dateTimeFormatter.format(entry.startsAt)} – {dateTimeFormatter.format(entry.endsAt)}</time></span>{entry.status !== "CANCELLED" && <Button variant="outline" size="sm" disabled={cancel.isPending} onClick={() => cancel.mutate({ organizationId, entryId: entry.id })}><Trash2Icon data-icon="inline-start" />Cancel</Button>}</li>)}</ul>}</CardContent>
      </Card>
    </div>
  );
}

export default function WaitlistPage() {
  return <><PageHeader title="Waitlist" description="Ask to be notified when a resource becomes available." /><OrganizationGate>{({ organization }) => <WaitlistContent organizationId={organization.id} />}</OrganizationGate></>;
}
