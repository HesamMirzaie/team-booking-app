import type { ReactNode } from "react";
import { AppShell } from "@/components/app-shell";
import { OrganizationProvider } from "@/components/organization-provider";

export default function ProtectedLayout({ children }: { children: ReactNode }) {
  return <OrganizationProvider><AppShell>{children}</AppShell></OrganizationProvider>;
}
