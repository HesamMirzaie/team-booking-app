"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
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
    const result = await authClient.signIn.email({
      email: String(data.get("email")),
      password: String(data.get("password")),
    });
    setPending(false);
    if (result.error) return setError(result.error.message ?? "Unable to sign in.");
    router.push("/dashboard");
    router.refresh();
  }

  return (
    <main className="auth-page">
      <section className="card auth-card" aria-labelledby="sign-in-title">
        <h1 id="sign-in-title">Welcome back</h1>
        <p className="muted">Sign in with your company account to manage shared resources.</p>
        <form className="form" onSubmit={submit}>
          <label>Email<input name="email" type="email" autoComplete="email" required /></label>
          <label>Password<input name="password" type="password" autoComplete="current-password" required minLength={8} /></label>
          {error && <p className="error" role="alert">{error}</p>}
          <button className="button" disabled={pending}>{pending ? "Signing in…" : "Sign in"}</button>
        </form>
        <p className="muted">Seed account: alice@acme.test / Password123!</p>
      </section>
    </main>
  );
}
