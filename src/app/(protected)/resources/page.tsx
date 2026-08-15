"use client";

import { ArchiveIcon, PencilIcon, RotateCcwIcon } from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { OrganizationGate } from "@/components/organization-gate";
import { PageHeader } from "@/components/page-header";
import { ContentSkeleton, EmptyState, QueryError } from "@/components/query-feedback";
import { TimeWheelPicker } from "@/components/time-wheel-picker";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { combineLocalDateTime, dateTimeFormatter, toDateInput } from "@/lib/client-dates";
import { useTRPC } from "@/lib/trpc";
import type { RouterOutputs } from "@/lib/trpc-types";

type Membership = RouterOutputs["organization"]["listMine"][number];
type Resource = RouterOutputs["resource"]["list"][number];

function AvailabilityRules({ organizationId, resources }: { organizationId: string; resources: Resource[] }) {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const [resourceId, setResourceId] = useState("");
  const [startsAtDate, setStartsAtDate] = useState(() => toDateInput(new Date()));
  const [endsAtDate, setEndsAtDate] = useState(() => toDateInput(new Date()));
  const [startsAtTime, setStartsAtTime] = useState("09:00");
  const [endsAtTime, setEndsAtTime] = useState("10:00");
  const [{ from, to }] = useState(() => ({ from: new Date(), to: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) }));
  const blocks = useQuery({ ...trpc.resource.blocks.queryOptions({ organizationId, resourceId: resourceId || "00000000-0000-0000-0000-000000000000", from, to }), enabled: Boolean(resourceId) });
  const refresh = () => queryClient.invalidateQueries({ queryKey: trpc.resource.blocks.queryKey() });
  const createBlock = useMutation(trpc.resource.createBlock.mutationOptions({ onSuccess: async () => { toast.success("Availability block added."); await refresh(); } }));
  const deleteBlock = useMutation(trpc.resource.deleteBlock.mutationOptions({ onSuccess: async () => { toast.success("Availability block removed."); await refresh(); } }));

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    createBlock.mutate({
      organizationId,
      resourceId,
      kind: String(data.get("kind")) as "MAINTENANCE" | "UNAVAILABLE",
      title: String(data.get("title")),
      startsAt: combineLocalDateTime(startsAtDate, startsAtTime),
      endsAt: combineLocalDateTime(endsAtDate, endsAtTime),
    });
  }

  return (
    <Card>
      <CardHeader><CardTitle>Availability rules</CardTitle><CardDescription>Block a resource for maintenance or a planned closure. Blocks are checked before booking creation.</CardDescription></CardHeader>
      <CardContent className="grid gap-4">
        <Field><FieldLabel htmlFor="block-resource">Resource</FieldLabel><NativeSelect id="block-resource" className="w-full" value={resourceId} onChange={(event) => setResourceId(event.target.value)}><NativeSelectOption value="">Select a resource</NativeSelectOption>{resources.filter((resource) => resource.isActive).map((resource) => <NativeSelectOption value={resource.id} key={resource.id}>{resource.name}</NativeSelectOption>)}</NativeSelect></Field>
        {resourceId ? <form onSubmit={submit}><FieldGroup>
          <Field><FieldLabel htmlFor="block-title">Reason</FieldLabel><Input id="block-title" name="title" required maxLength={200} placeholder="Projector maintenance" /></Field>
          <Field><FieldLabel htmlFor="block-kind">Type</FieldLabel><NativeSelect id="block-kind" name="kind" className="w-full"><NativeSelectOption value="MAINTENANCE">Maintenance</NativeSelectOption><NativeSelectOption value="UNAVAILABLE">Unavailable</NativeSelectOption></NativeSelect></Field>
          <div className="grid gap-4 sm:grid-cols-2"><Field><FieldLabel htmlFor="block-start-date">Start date</FieldLabel><Input id="block-start-date" type="date" value={startsAtDate} onChange={(event) => setStartsAtDate(event.target.value)} required /></Field><Field><FieldLabel htmlFor="block-end-date">End date</FieldLabel><Input id="block-end-date" type="date" value={endsAtDate} onChange={(event) => setEndsAtDate(event.target.value)} required /></Field></div>
          <div className="grid gap-4 sm:grid-cols-2"><Field><FieldLabel>Start time</FieldLabel><TimeWheelPicker id="block-start-time" label="Availability block start time" onValueChange={setStartsAtTime} value={startsAtTime} /></Field><Field><FieldLabel>End time</FieldLabel><TimeWheelPicker id="block-end-time" label="Availability block end time" onValueChange={setEndsAtTime} value={endsAtTime} /></Field></div>
          {createBlock.error && <QueryError title="Could not add availability block" message={createBlock.error.message} />}
          <Button type="submit" disabled={createBlock.isPending}>Add block</Button>
        </FieldGroup></form> : null}
        {blocks.data?.length ? <ul className="grid gap-2">{blocks.data.map((block) => <li className="flex items-center justify-between rounded-lg border p-3" key={block.id}><span><span className="block font-medium">{block.title}</span><span className="text-sm text-muted-foreground">{dateTimeFormatter.format(block.startsAt)} – {dateTimeFormatter.format(block.endsAt)}</span></span><Button size="sm" variant="outline" disabled={deleteBlock.isPending} onClick={() => deleteBlock.mutate({ organizationId, resourceId, blockId: block.id })}>Remove</Button></li>)}</ul> : null}
      </CardContent>
    </Card>
  );
}

function ResourceActions({ resource, organizationId, onRefresh }: { resource: Resource; organizationId: string; onRefresh: () => Promise<unknown> }) {
  const trpc = useTRPC();
  const update = useMutation(trpc.resource.update.mutationOptions({ onSuccess: async () => { toast.success("Resource updated."); await onRefresh(); } }));
  const archive = useMutation(trpc.resource.archive.mutationOptions({ onSuccess: async () => { toast.success("Resource deactivated."); await onRefresh(); } }));
  const activate = useMutation(trpc.resource.activate.mutationOptions({ onSuccess: async () => { toast.success("Resource reactivated."); await onRefresh(); } }));
  if (!resource.isActive) return <Button variant="outline" size="sm" disabled={activate.isPending} onClick={() => activate.mutate({ organizationId, resourceId: resource.id })}>{activate.isPending ? <Spinner data-icon="inline-start" /> : <RotateCcwIcon data-icon="inline-start" />}Reactivate</Button>;
  return <div className="flex flex-wrap gap-2"><Dialog><DialogTrigger render={<Button variant="outline" size="sm" />}><PencilIcon data-icon="inline-start" />Edit</DialogTrigger><DialogContent><DialogHeader><DialogTitle>Edit resource</DialogTitle><DialogDescription>Update the resource name shown throughout the booking system.</DialogDescription></DialogHeader><form onSubmit={(event) => { event.preventDefault(); const name = String(new FormData(event.currentTarget).get("name")).trim(); if (name && name !== resource.name) update.mutate({ organizationId, resourceId: resource.id, name }); }}><FieldGroup><Field><FieldLabel htmlFor={`resource-${resource.id}`}>Name</FieldLabel><Input id={`resource-${resource.id}`} name="name" defaultValue={resource.name} required maxLength={120} /></Field>{update.error && <QueryError message={update.error.message} title="Could not update resource" />}<DialogFooter><Button type="submit" disabled={update.isPending}>{update.isPending && <Spinner data-icon="inline-start" />}Save changes</Button></DialogFooter></FieldGroup></form></DialogContent></Dialog><AlertDialog><AlertDialogTrigger render={<Button variant="destructive" size="sm" />}><ArchiveIcon data-icon="inline-start" />Deactivate</AlertDialogTrigger><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Deactivate {resource.name}?</AlertDialogTitle><AlertDialogDescription>The resource will no longer appear in booking forms. Existing booking history is preserved.</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>Keep active</AlertDialogCancel><AlertDialogAction variant="destructive" disabled={archive.isPending} onClick={() => archive.mutate({ organizationId, resourceId: resource.id })}>Deactivate</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog></div>;
}

function ResourcesContent({ membership }: { membership: Membership }) {
  const organizationId = membership.organization.id;
  const canManage = membership.role === "OWNER" || membership.role === "ADMIN";
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const resources = useQuery(trpc.resource.list.queryOptions({ organizationId, includeInactive: canManage }));
  const refresh = () => queryClient.invalidateQueries({ queryKey: trpc.resource.list.queryKey() });
  const create = useMutation(trpc.resource.create.mutationOptions({ onSuccess: async () => { toast.success("Resource created."); await refresh(); } }));
  function submit(event: FormEvent<HTMLFormElement>) { event.preventDefault(); const form = new FormData(event.currentTarget); const capacity = String(form.get("capacity")); create.mutate({ organizationId, name: String(form.get("name")), description: String(form.get("description")) || null, type: String(form.get("type")) as "MEETING_ROOM" | "DESK" | "EQUIPMENT", capacity: capacity ? Number(capacity) : null, requiresApproval: form.get("requiresApproval") === "true" }); }
  return <div className={`grid items-start gap-6 ${canManage ? "xl:grid-cols-[minmax(0,1.5fr)_minmax(320px,0.7fr)]" : ""}`}><Card><CardHeader><CardTitle>Organization resources</CardTitle><CardDescription>Rooms, desks, and equipment available to your team.</CardDescription></CardHeader><CardContent>{resources.isPending ? <ContentSkeleton rows={4} /> : resources.error ? <QueryError message={resources.error.message} title="Could not load resources" /> : !resources.data.length ? <EmptyState title="No resources" description={canManage ? "Create the first bookable resource using the form." : "An administrator has not added any active resources yet."} /> : <ul className="grid gap-2">{resources.data.map((resource) => <li className="flex flex-col gap-3 rounded-lg border p-3 sm:flex-row sm:items-center sm:justify-between" key={resource.id}><div className="grid gap-1"><span className="font-medium">{resource.name}</span><p className="text-sm text-muted-foreground">{resource.type.replaceAll("_", " ")}{resource.capacity ? ` · Capacity ${resource.capacity}` : ""}</p><div className="flex gap-2"><Badge className="w-fit" variant={resource.isActive ? "secondary" : "outline"}>{resource.isActive ? "ACTIVE" : "INACTIVE"}</Badge>{resource.requiresApproval && <Badge className="w-fit" variant="outline">APPROVAL REQUIRED</Badge>}</div></div>{canManage && <ResourceActions resource={resource} organizationId={organizationId} onRefresh={refresh} />}</li>)}</ul>}</CardContent></Card>{canManage && <div className="grid gap-6"><Card><CardHeader><CardTitle>Add resource</CardTitle><CardDescription>Create a resource members can reserve.</CardDescription></CardHeader><CardContent><form onSubmit={submit}><FieldGroup><Field><FieldLabel htmlFor="resource-name">Name</FieldLabel><Input id="resource-name" name="name" required maxLength={120} /></Field><Field><FieldLabel htmlFor="resource-type">Type</FieldLabel><NativeSelect id="resource-type" name="type" className="w-full"><NativeSelectOption value="MEETING_ROOM">Meeting room</NativeSelectOption><NativeSelectOption value="DESK">Desk</NativeSelectOption><NativeSelectOption value="EQUIPMENT">Equipment</NativeSelectOption></NativeSelect></Field><Field><FieldLabel htmlFor="capacity">Capacity</FieldLabel><Input id="capacity" name="capacity" type="number" min="1" /></Field><Field><FieldLabel htmlFor="requiresApproval">Booking approval</FieldLabel><NativeSelect id="requiresApproval" name="requiresApproval" className="w-full"><NativeSelectOption value="false">Confirm automatically</NativeSelectOption><NativeSelectOption value="true">Require administrator approval</NativeSelectOption></NativeSelect></Field><Field><FieldLabel htmlFor="resource-description">Description</FieldLabel><Textarea id="resource-description" name="description" maxLength={2000} /></Field>{create.error && <QueryError message={create.error.message} title="Could not create resource" />}<Button type="submit" size="lg" disabled={create.isPending}>{create.isPending && <Spinner data-icon="inline-start" />}{create.isPending ? "Creating..." : "Create resource"}</Button></FieldGroup></form></CardContent></Card><AvailabilityRules organizationId={organizationId} resources={resources.data ?? []} /></div>}</div>;
}

export default function ResourcesPage() {
  return <><PageHeader title="Resources" description="Manage the spaces and equipment your team can book." /><OrganizationGate>{(membership) => <ResourcesContent membership={membership} />}</OrganizationGate></>;
}
