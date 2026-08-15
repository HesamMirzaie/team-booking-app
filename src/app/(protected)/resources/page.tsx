"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { OrganizationGate } from "@/components/organization-gate";
import { useTRPC } from "@/lib/trpc";
import type { RouterOutputs } from "@/lib/trpc-types";

type Membership = RouterOutputs["organization"]["listMine"][number];

function ResourcesContent({ membership }: { membership: Membership }) {
  const organizationId = membership.organization.id;
  const canManage = membership.role === "OWNER" || membership.role === "ADMIN";
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const [message, setMessage] = useState<string>();
  const resources = useQuery(trpc.resource.list.queryOptions({ organizationId, includeInactive: canManage }));
  const refresh = () => queryClient.invalidateQueries({ queryKey: trpc.resource.list.queryKey() });
  const create = useMutation(trpc.resource.create.mutationOptions({ onSuccess: async () => { setMessage("Resource created."); await refresh(); } }));
  const archive = useMutation(trpc.resource.archive.mutationOptions({ onSuccess: refresh }));
  const activate = useMutation(trpc.resource.activate.mutationOptions({ onSuccess: refresh }));
  const update = useMutation(trpc.resource.update.mutationOptions({ onSuccess: refresh }));

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const capacity = String(form.get("capacity"));
    create.mutate({ organizationId, name: String(form.get("name")), description: String(form.get("description")) || null, type: String(form.get("type")) as "MEETING_ROOM" | "DESK" | "EQUIPMENT", capacity: capacity ? Number(capacity) : null });
  }

  return <div className={`grid ${canManage ? "two" : ""}`}><section className="card"><h2>Organization resources</h2>{resources.isPending ? <p className="state">Loading resources…</p> : resources.error ? <p className="error" role="alert">{resources.error.message}</p> : <ul className="list">{resources.data?.map((resource) => <li className="list-item" key={resource.id}><div><strong>{resource.name}</strong><p className="muted">{resource.type.replaceAll("_", " ")} {resource.capacity ? `· Capacity ${resource.capacity}` : ""}</p><span className={`badge ${!resource.isActive ? "cancelled" : ""}`}>{resource.isActive ? "ACTIVE" : "INACTIVE"}</span></div>{canManage && <div className="actions">{resource.isActive ? <><button className="button secondary" onClick={() => { const name = window.prompt("Resource name", resource.name)?.trim(); if (name && name !== resource.name) update.mutate({ organizationId, resourceId: resource.id, name }); }}>Rename</button><button className="button danger" onClick={() => archive.mutate({ organizationId, resourceId: resource.id })}>Deactivate</button></> : <button className="button" disabled={activate.isPending} onClick={() => activate.mutate({ organizationId, resourceId: resource.id })}>Reactivate</button>}</div>}</li>)}</ul>}</section>{canManage && <aside className="card"><h2>Add resource</h2><form className="form" onSubmit={submit}><label>Name<input name="name" required maxLength={120} /></label><label>Type<select name="type"><option value="MEETING_ROOM">Meeting room</option><option value="DESK">Desk</option><option value="EQUIPMENT">Equipment</option></select></label><label>Capacity<input name="capacity" type="number" min="1" /></label><label>Description<textarea name="description" maxLength={2000} /></label>{create.error && <p className="error" role="alert">{create.error.message}</p>}{message && <p className="success" role="status">{message}</p>}<button className="button" disabled={create.isPending}>Create resource</button></form></aside>}</div>;
}

export default function ResourcesPage() {
  return <><header className="page-header"><div><h1>Resources</h1><p className="muted">Rooms, desks, and equipment available to your team.</p></div></header><OrganizationGate>{(membership) => <ResourcesContent membership={membership} />}</OrganizationGate></>;
}
