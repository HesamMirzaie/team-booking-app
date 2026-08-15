"use client";

import { CheckCircle2Icon, PencilIcon, Trash2Icon } from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { OrganizationGate } from "@/components/organization-gate";
import { PageHeader } from "@/components/page-header";
import { ContentSkeleton, EmptyState, QueryError } from "@/components/query-feedback";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { dateTimeFormatter } from "@/lib/client-dates";
import { useTRPC } from "@/lib/trpc";
import type { RouterOutputs } from "@/lib/trpc-types";

type Booking = RouterOutputs["booking"]["mine"][number];

function BookingRow({ booking, canEdit, onEdit, onCancel, onCheckIn, pending }: { booking: Booking; canEdit: boolean; onEdit: (bookingId: string, title: string) => void; onCancel: (bookingId: string) => void; onCheckIn: (bookingId: string) => void; pending: boolean }) {
  return (
    <li className="flex flex-col gap-3 rounded-lg border p-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="grid gap-1"><span className="font-medium">{booking.title}</span><time className="text-sm text-muted-foreground">{dateTimeFormatter.format(booking.startsAt)} – {dateTimeFormatter.format(booking.endsAt)}</time></div>
      <div className="flex items-center gap-2">
        <Badge variant={booking.status === "CONFIRMED" ? "secondary" : "outline"}>{booking.status}</Badge>
        {booking.status === "CONFIRMED" && !booking.checkedInAt && <Button variant="outline" size="sm" disabled={pending} onClick={() => onCheckIn(booking.id)}><CheckCircle2Icon data-icon="inline-start" />Check in</Button>}
        {canEdit && <>
          <Dialog><DialogTrigger render={<Button variant="outline" size="sm" />}><PencilIcon data-icon="inline-start" />Edit</DialogTrigger>
            <DialogContent><DialogHeader><DialogTitle>Edit booking title</DialogTitle><DialogDescription>Update the name shown to your organization.</DialogDescription></DialogHeader>
              <form onSubmit={(event) => { event.preventDefault(); const title = String(new FormData(event.currentTarget).get("title")).trim(); if (title && title !== booking.title) onEdit(booking.id, title); }}>
                <FieldGroup><Field><FieldLabel htmlFor={`title-${booking.id}`}>Title</FieldLabel><Input id={`title-${booking.id}`} name="title" defaultValue={booking.title} required maxLength={200} /></Field><DialogFooter><Button type="submit">Save changes</Button></DialogFooter></FieldGroup>
              </form>
            </DialogContent>
          </Dialog>
          <AlertDialog><AlertDialogTrigger render={<Button variant="destructive" size="sm" />}><Trash2Icon data-icon="inline-start" />Cancel</AlertDialogTrigger>
            <AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Cancel this booking?</AlertDialogTitle><AlertDialogDescription>This frees the resource for other people. The cancelled booking remains in history.</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>Keep booking</AlertDialogCancel><AlertDialogAction variant="destructive" disabled={pending} onClick={() => onCancel(booking.id)}>Cancel booking</AlertDialogAction></AlertDialogFooter></AlertDialogContent>
          </AlertDialog>
        </>}
      </div>
    </li>
  );
}

function BookingList({ items, empty, canEdit, onEdit, onCancel, onCheckIn, pending }: { items: Booking[]; empty: string; canEdit: (booking: Booking) => boolean; onEdit: (bookingId: string, title: string) => void; onCancel: (bookingId: string) => void; onCheckIn: (bookingId: string) => void; pending: boolean }) {
  if (!items.length) return <EmptyState title={empty} description="Bookings in this category will appear here." />;
  return <ul className="grid gap-2">{items.map((booking) => <BookingRow key={booking.id} booking={booking} canEdit={canEdit(booking)} onEdit={onEdit} onCancel={onCancel} onCheckIn={onCheckIn} pending={pending} />)}</ul>;
}

function MyBookingsContent({ organizationId }: { organizationId: string }) {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const [{ from, to }] = useState(() => { const from = new Date(); const to = new Date(from); from.setFullYear(from.getFullYear() - 1); to.setFullYear(to.getFullYear() + 1); return { from, to }; });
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
    onError: (_error, _input, context) => { queryClient.setQueryData(options.queryKey, context?.previous); toast.error("Could not cancel the booking."); },
    onSuccess: () => toast.success("Booking cancelled."),
    onSettled: async () => { await Promise.all([queryClient.invalidateQueries({ queryKey: trpc.booking.mine.queryKey() }), queryClient.invalidateQueries({ queryKey: trpc.booking.list.queryKey() }), queryClient.invalidateQueries({ queryKey: trpc.booking.availability.queryKey() })]); },
  }));
  const edit = useMutation(trpc.booking.update.mutationOptions({ onSuccess: async () => { toast.success("Booking updated."); await queryClient.invalidateQueries({ queryKey: trpc.booking.mine.queryKey() }); } }));
  const checkIn = useMutation(trpc.booking.checkIn.mutationOptions({ onSuccess: async () => { toast.success("You are checked in."); await queryClient.invalidateQueries({ queryKey: trpc.booking.mine.queryKey() }); } }));

  if (mine.isPending) return <ContentSkeleton rows={4} />;
  if (mine.error) return <QueryError message={mine.error.message} title="Could not load your bookings" />;

  const now = new Date();
  const upcoming = mine.data.filter((booking) => (booking.status === "CONFIRMED" || booking.status === "PENDING") && booking.endsAt >= now);
  const past = mine.data.filter((booking) => booking.status === "CONFIRMED" && booking.endsAt < now);
  const cancelled = mine.data.filter((booking) => booking.status === "CANCELLED");
  const canEdit = (booking: Booking) => booking.status === "CONFIRMED" && booking.endsAt >= now;
  const onEdit = (bookingId: string, title: string) => edit.mutate({ organizationId, bookingId, title });
  const onCancel = (bookingId: string) => cancel.mutate({ organizationId, bookingId });
  const onCheckIn = (bookingId: string) => checkIn.mutate({ organizationId, bookingId });

  return (
    <Card><CardHeader><CardTitle>Reservation history</CardTitle><CardDescription>Upcoming, past, and cancelled bookings.</CardDescription></CardHeader><CardContent>
      <Tabs defaultValue="upcoming"><TabsList><TabsTrigger value="upcoming">Upcoming ({upcoming.length})</TabsTrigger><TabsTrigger value="past">Past ({past.length})</TabsTrigger><TabsTrigger value="cancelled">Cancelled ({cancelled.length})</TabsTrigger></TabsList>
        <TabsContent value="upcoming" className="pt-4"><BookingList items={upcoming} empty="No upcoming bookings" canEdit={canEdit} onEdit={onEdit} onCancel={onCancel} onCheckIn={onCheckIn} pending={cancel.isPending || checkIn.isPending} /></TabsContent>
        <TabsContent value="past" className="pt-4"><BookingList items={past} empty="No past bookings" canEdit={canEdit} onEdit={onEdit} onCancel={onCancel} onCheckIn={onCheckIn} pending={cancel.isPending || checkIn.isPending} /></TabsContent>
        <TabsContent value="cancelled" className="pt-4"><BookingList items={cancelled} empty="No cancelled bookings" canEdit={canEdit} onEdit={onEdit} onCancel={onCancel} onCheckIn={onCheckIn} pending={cancel.isPending || checkIn.isPending} /></TabsContent>
      </Tabs>
    </CardContent></Card>
  );
}

export default function MyBookingsPage() {
  return <><PageHeader title="My bookings" description="Manage upcoming reservations and review your history." /><OrganizationGate>{({ organization }) => <MyBookingsContent organizationId={organization.id} />}</OrganizationGate></>;
}
