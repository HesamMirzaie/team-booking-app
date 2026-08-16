"use client";

import { CalendarDaysIcon } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { QueryError } from "@/components/query-feedback";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { authClient } from "@/lib/auth-client";

export default function SignUpPage() {
  const router = useRouter();
  const [error, setError] = useState<string>();
  const [pending, setPending] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(undefined);
    const data = new FormData(event.currentTarget);
    const result = await authClient.signUp.email({
      name: String(data.get("name")).trim(),
      email: String(data.get("email")).trim(),
      username: String(data.get("username")).trim(),
      password: String(data.get("password")),
    });
    setPending(false);
    if (result.error) {
      setError(result.error.message ?? "Unable to create your account.");
      return;
    }
    router.replace("/dashboard");
    router.refresh();
  }

  return (
    <main className="grid min-h-svh place-items-center p-4 sm:p-8">
      <Card className="w-full max-w-md" data-reveal>
        <CardHeader className="text-center">
          <span className="font-mono text-xs font-semibold tracking-[0.18em] text-muted-foreground uppercase">Team Booking / Join</span>
          <span className="mx-auto flex size-12 items-center justify-center rounded-[var(--radius)] bg-primary text-primary-foreground"><CalendarDaysIcon /></span>
          <CardTitle className="text-2xl">Create your account</CardTitle>
          <CardDescription>Create an organization or accept an invitation after you sign up.</CardDescription>
        </CardHeader>
        <CardContent><form onSubmit={submit}><FieldGroup>
          <Field><FieldLabel htmlFor="name">Name</FieldLabel><Input id="name" name="name" autoComplete="name" required maxLength={120} /></Field>
          <Field><FieldLabel htmlFor="username">Username</FieldLabel><Input id="username" name="username" autoComplete="username" required minLength={3} maxLength={30} /></Field>
          <Field><FieldLabel htmlFor="email">Email</FieldLabel><Input id="email" name="email" type="email" autoComplete="email" required /></Field>
          <Field><FieldLabel htmlFor="password">Password</FieldLabel><Input id="password" name="password" type="password" autoComplete="new-password" required minLength={8} /></Field>
          {error && <QueryError message={error} title="Sign-up failed" />}
          <Button type="submit" size="lg" disabled={pending}>{pending && <Spinner data-icon="inline-start" />}{pending ? "Creating account..." : "Create account"}</Button>
          <FieldDescription className="text-center">Already have an account? <Link className="underline" href="/sign-in">Sign in</Link>.</FieldDescription>
        </FieldGroup></form></CardContent>
      </Card>
    </main>
  );
}
