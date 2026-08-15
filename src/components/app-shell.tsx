"use client";

import { BarChart3Icon, BellIcon, CalendarCheck2Icon, CalendarDaysIcon, CheckSquareIcon, ClipboardListIcon, LayoutDashboardIcon, LogOutIcon, PackageIcon, UsersRoundIcon, UserRoundIcon } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { toast } from "sonner";
import {
  Sidebar, SidebarContent, SidebarFooter, SidebarGroup, SidebarGroupContent, SidebarGroupLabel,
  SidebarHeader, SidebarInset, SidebarMenu, SidebarMenuButton, SidebarMenuItem, SidebarProvider,
  SidebarRail, SidebarTrigger,
} from "@/components/ui/sidebar";
import { authClient } from "@/lib/auth-client";
import { useOrganization } from "@/components/organization-provider";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";

const navigation = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboardIcon },
  { href: "/bookings", label: "Bookings", icon: CalendarDaysIcon },
  { href: "/my-bookings", label: "My bookings", icon: UserRoundIcon },
  { href: "/waitlist", label: "Waitlist", icon: ClipboardListIcon },
  { href: "/resources", label: "Resources", icon: PackageIcon },
  { href: "/approvals", label: "Approvals", icon: CheckSquareIcon },
  { href: "/team", label: "Team", icon: UsersRoundIcon },
  { href: "/analytics", label: "Analytics", icon: BarChart3Icon },
  { href: "/activity", label: "Activity", icon: CalendarCheck2Icon },
  { href: "/notifications", label: "Notifications", icon: BellIcon },
] as const;

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [signingOut, setSigningOut] = useState(false);
  const { activeMembership, memberships, setActiveOrganizationId } = useOrganization();
  if (!activeMembership) return null;

  async function signOut() {
    setSigningOut(true);
    const result = await authClient.signOut();
    if (result.error) {
      setSigningOut(false);
      toast.error(result.error.message ?? "Unable to sign out.");
      return;
    }
    router.replace("/sign-in");
    router.refresh();
  }

  return (
    <SidebarProvider>
      <Sidebar collapsible="icon">
        <SidebarHeader>
          <SidebarMenu><SidebarMenuItem>
            <SidebarMenuButton size="lg" tooltip="Team Booking" render={<Link href="/dashboard" />}>
              <span className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground"><CalendarDaysIcon /></span>
              <span className="grid leading-tight"><span className="font-semibold">Team Booking</span><span className="text-xs text-muted-foreground">{activeMembership.organization.name}</span></span>
            </SidebarMenuButton>
          </SidebarMenuItem></SidebarMenu>
        </SidebarHeader>
        <SidebarContent>
          <SidebarGroup>
            <SidebarGroupLabel>Workspace</SidebarGroupLabel>
            {memberships.length > 1 && <SidebarGroupContent className="px-2 pb-2">
              <NativeSelect aria-label="Active organization" className="w-full" value={activeMembership.organization.id} onChange={(event) => setActiveOrganizationId(event.target.value)}>
                {memberships.map((membership) => <NativeSelectOption key={membership.organization.id} value={membership.organization.id}>{membership.organization.name}</NativeSelectOption>)}
              </NativeSelect>
            </SidebarGroupContent>}
            <SidebarGroupContent><SidebarMenu>
              {navigation.map(({ href, label, icon: Icon }) => (
                <SidebarMenuItem key={href}>
                  <SidebarMenuButton isActive={pathname === href} tooltip={label} render={<Link href={href} />}><Icon /><span>{label}</span></SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu></SidebarGroupContent>
          </SidebarGroup>
        </SidebarContent>
        <SidebarFooter><SidebarMenu><SidebarMenuItem>
          <SidebarMenuButton disabled={signingOut} tooltip="Sign out" onClick={signOut}><LogOutIcon /><span>{signingOut ? "Signing out…" : "Sign out"}</span></SidebarMenuButton>
        </SidebarMenuItem></SidebarMenu></SidebarFooter>
        <SidebarRail />
      </Sidebar>
      <SidebarInset>
        <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b bg-background/90 px-4 backdrop-blur md:px-6">
          <SidebarTrigger /><div className="h-4 w-px bg-border" aria-hidden="true" />
          <p className="text-sm font-medium">{navigation.find(({ href }) => pathname === href)?.label ?? "Team Booking"}</p>
        </header>
        <div className="mx-auto grid w-full max-w-7xl gap-6 p-4 sm:p-6 lg:p-8">{children}</div>
      </SidebarInset>
    </SidebarProvider>
  );
}
