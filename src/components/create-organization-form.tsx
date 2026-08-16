"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { QueryError } from "@/components/query-feedback";
import { Button } from "@/components/ui/button";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { useTRPC } from "@/lib/trpc";

type CreateOrganizationFormProps = {
  onCreated: (organizationId: string) => void;
  submitLabel?: string;
};

export function CreateOrganizationForm({
  onCreated,
  submitLabel = "Create organization",
}: CreateOrganizationFormProps) {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const [error, setError] = useState<string>();
  const createOrganization = useMutation(trpc.organization.create.mutationOptions());

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(undefined);
    const form = event.currentTarget;
    const data = new FormData(form);

    try {
      const organization = await createOrganization.mutateAsync({
        name: String(data.get("name")).trim(),
      });
      await queryClient.invalidateQueries({ queryKey: trpc.organization.listMine.queryKey() });
      onCreated(organization.id);
      form.reset();
      toast.success("Organization created.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to create the organization.");
    }
  }

  return (
    <form onSubmit={submit}>
      <FieldGroup>
        <Field>
          <FieldLabel htmlFor="organization-name">Organization name</FieldLabel>
          <Input
            id="organization-name"
            name="name"
            autoComplete="organization"
            autoFocus
            maxLength={120}
            required
          />
        </Field>
        {error && <QueryError message={error} title="Organization creation failed" />}
        <Button type="submit" disabled={createOrganization.isPending}>
          {createOrganization.isPending && <Spinner data-icon="inline-start" />}
          {createOrganization.isPending ? "Creating..." : submitLabel}
        </Button>
      </FieldGroup>
    </form>
  );
}
