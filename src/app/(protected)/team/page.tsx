"use client";

import { SendIcon, XIcon } from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { type FormEvent } from "react";
import { toast } from "sonner";
import { OrganizationGate } from "@/components/organization-gate";
import { PageHeader } from "@/components/page-header";
import { ContentSkeleton, QueryError } from "@/components/query-feedback";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { useTRPC } from "@/lib/trpc";
import type { RouterOutputs } from "@/lib/trpc-types";

type Membership = RouterOutputs["organization"]["listMine"][number];

function TeamContent({ membership }: { membership: Membership }) {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const organizationId = membership.organization.id;
  const canManage = membership.role !== "MEMBER";
  const members = useQuery(trpc.organization.members.queryOptions({ organizationId }));
  const invitations = useQuery({ ...trpc.organization.invitations.queryOptions({ organizationId }), enabled: canManage });
  const refresh = () => Promise.all([
    queryClient.invalidateQueries({ queryKey: trpc.organization.members.queryKey() }),
    queryClient.invalidateQueries({ queryKey: trpc.organization.invitations.queryKey() }),
  ]);
  const invite = useMutation(trpc.organization.invite.mutationOptions({ onSuccess: async () => { toast.success("Invitation created."); await refresh(); } }));
  const revoke = useMutation(trpc.organization.revokeInvitation.mutationOptions({ onSuccess: async () => { toast.success("Invitation revoked."); await refresh(); } }));
  const updateRole = useMutation(trpc.organization.updateMemberRole.mutationOptions({ onSuccess: async () => { toast.success("Member role updated."); await refresh(); } }));
  function submit(event: FormEvent<HTMLFormElement>) { event.preventDefault(); const data = new FormData(event.currentTarget); invite.mutate({ organizationId, email: String(data.get("email")), role: String(data.get("role")) as "ADMIN" | "MEMBER" }); }
  return <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1.3fr)_minmax(320px,0.7fr)]"><Card><CardHeader><CardTitle>Members</CardTitle><CardDescription>Roles are enforced by the server for every organization-scoped request.</CardDescription></CardHeader><CardContent>{members.isPending ? <ContentSkeleton rows={4} /> : members.error ? <QueryError title="Could not load members" message={members.error.message} /> : <ul className="grid gap-2">{members.data.map((member) => <li className="flex items-center justify-between rounded-lg border p-3" key={member.id}><span><span className="block font-medium">{member.name}</span><span className="text-sm text-muted-foreground">{member.email}</span></span>{membership.role === "OWNER" && member.role !== "OWNER" ? <NativeSelect aria-label={`Role for ${member.name}`} value={member.role} onChange={(event) => updateRole.mutate({ organizationId, userId: member.userId, role: event.target.value as "ADMIN" | "MEMBER" })}><NativeSelectOption value="ADMIN">Admin</NativeSelectOption><NativeSelectOption value="MEMBER">Member</NativeSelectOption></NativeSelect> : <span className="text-sm font-medium">{member.role}</span>}</li>)}</ul>}</CardContent></Card>{canManage && <div className="grid gap-6"><Card><CardHeader><CardTitle>Invite teammate</CardTitle><CardDescription>Existing users receive an in-app notification; others can sign up with the invited email.</CardDescription></CardHeader><CardContent><form onSubmit={submit}><FieldGroup><Field><FieldLabel htmlFor="invite-email">Email</FieldLabel><Input id="invite-email" name="email" type="email" required /></Field><Field><FieldLabel htmlFor="invite-role">Role</FieldLabel><NativeSelect id="invite-role" name="role" className="w-full"><NativeSelectOption value="MEMBER">Member</NativeSelectOption><NativeSelectOption value="ADMIN">Admin</NativeSelectOption></NativeSelect></Field>{invite.error && <QueryError title="Could not create invitation" message={invite.error.message} />}<Button type="submit" disabled={invite.isPending}><SendIcon data-icon="inline-start" />Send invitation</Button></FieldGroup></form></CardContent></Card><Card><CardHeader><CardTitle>Invitations</CardTitle></CardHeader><CardContent>{invitations.isPending ? <ContentSkeleton rows={2} /> : invitations.error ? <QueryError title="Could not load invitations" message={invitations.error.message} /> : <ul className="grid gap-2">{invitations.data.map((invitation) => <li className="flex items-center justify-between rounded-lg border p-3" key={invitation.id}><span><span className="block font-medium">{invitation.email}</span><span className="text-sm text-muted-foreground">{invitation.role} · {invitation.status}</span></span>{invitation.status === "PENDING" && <Button size="sm" variant="outline" disabled={revoke.isPending} onClick={() => revoke.mutate({ organizationId, invitationId: invitation.id })}><XIcon data-icon="inline-start" />Revoke</Button>}</li>)}</ul>}</CardContent></Card></div>}</div>;
}

export default function TeamPage() { return <><PageHeader title="Team" description="Manage organization members and invitations." /><OrganizationGate>{(membership) => <TeamContent membership={membership} />}</OrganizationGate></>; }
