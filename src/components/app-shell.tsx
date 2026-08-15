"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { authClient } from "@/lib/auth-client";

const links = [
  ["/dashboard", "Dashboard"],
  ["/bookings", "Bookings"],
  ["/my-bookings", "My bookings"],
  ["/resources", "Resources"],
] as const;

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();

  async function signOut() {
    await authClient.signOut();
    router.push("/sign-in");
    router.refresh();
  }

  return (
    <div className="app-frame">
      <header className="topbar">
        <Link className="brand" href="/dashboard">Team Booking</Link>
        <nav aria-label="Primary navigation">
          {links.map(([href, label]) => (
            <Link key={href} className={pathname === href ? "active" : ""} href={href}>{label}</Link>
          ))}
        </nav>
        <button className="button secondary" onClick={signOut}>Sign out</button>
      </header>
      <main className="page">{children}</main>
    </div>
  );
}
