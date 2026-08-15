"use client";

import { CheckIcon } from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { PageHeader } from "@/components/page-header";
import { ContentSkeleton, EmptyState, QueryError } from "@/components/query-feedback";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { dateTimeFormatter } from "@/lib/client-dates";
import { useTRPC } from "@/lib/trpc";

export default function NotificationsPage() {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const notifications = useQuery(trpc.notification.mine.queryOptions());
  const markRead = useMutation(trpc.notification.markRead.mutationOptions({ onSuccess: () => queryClient.invalidateQueries({ queryKey: trpc.notification.mine.queryKey() }) }));
  return <><PageHeader title="Notifications" description="Invitations, approval decisions, and waitlist availability updates." /><Card><CardHeader><CardTitle>Inbox</CardTitle><CardDescription>Notifications are kept in-app so booking events are auditable.</CardDescription></CardHeader><CardContent>{notifications.isPending ? <ContentSkeleton rows={4} /> : notifications.error ? <QueryError title="Could not load notifications" message={notifications.error.message} /> : !notifications.data.items.length ? <EmptyState title="You are all caught up" description="Important booking updates will appear here." /> : <ul className="grid gap-2">{notifications.data.items.map((notification) => <li className="flex flex-col gap-2 rounded-lg border p-3 sm:flex-row sm:items-center sm:justify-between" key={notification.id}><div><p className="font-medium">{notification.title}</p>{notification.body && <p className="text-sm text-muted-foreground">{notification.body}</p>}<time className="text-xs text-muted-foreground">{dateTimeFormatter.format(notification.createdAt)}</time></div>{!notification.readAt && <Button size="sm" variant="outline" disabled={markRead.isPending} onClick={() => markRead.mutate({ notificationId: notification.id })}><CheckIcon data-icon="inline-start" />Mark read</Button>}</li>)}</ul>}</CardContent></Card></>;
}
