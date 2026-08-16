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

export default function SignInPage() {
  const router = useRouter();
  const [error, setError] = useState<string>();
  const [pending, setPending] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(undefined);
    const data = new FormData(event.currentTarget);
    const identifier = String(data.get("identifier")).trim();
    const password = String(data.get("password"));
    const result = identifier.includes("@")
      ? await authClient.signIn.email({ email: identifier, password })
      : await authClient.signIn.username({ username: identifier, password });
    setPending(false);
    if (result.error) { setError(result.error.message ?? "Unable to sign in."); return; }
    router.replace("/dashboard");
    router.refresh();
  }

  return (
    <main className="grid min-h-svh place-items-center p-4 sm:p-8">
      <Card className="w-full max-w-md" data-reveal>
        <CardHeader className="text-center">
          <span className="font-mono text-xs font-semibold tracking-[0.18em] text-muted-foreground uppercase">Team Booking / Access</span>
          <span className="mx-auto flex size-12 items-center justify-center rounded-[var(--radius)] bg-primary text-primary-foreground"><CalendarDaysIcon /></span>
          <CardTitle className="text-2xl">Welcome back</CardTitle>
          <CardDescription>Sign in with your company account to manage shared resources.</CardDescription>
        </CardHeader>
        <CardContent><form onSubmit={submit}><FieldGroup>
          <Field><FieldLabel htmlFor="identifier">Email or username</FieldLabel><Input id="identifier" name="identifier" autoComplete="username" required /></Field>
          <Field><FieldLabel htmlFor="password">Password</FieldLabel><Input id="password" name="password" type="password" autoComplete="current-password" required minLength={8} /></Field>
          {error && <QueryError message={error} title="Sign-in failed" />}
          <Button type="submit" size="lg" disabled={pending}>{pending && <Spinner data-icon="inline-start" />}{pending ? "Signing in…" : "Sign in"}</Button>
          <FieldDescription className="text-center">Seed account: alice or alice@acme.test / Password123!</FieldDescription>
          <FieldDescription className="text-center">Need an account? <Link className="underline" href="/sign-up">Create one</Link>.</FieldDescription>
        </FieldGroup></form></CardContent>
      </Card>
    </main>
  );
}
