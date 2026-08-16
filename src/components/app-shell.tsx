"use client";

import { BarChart3Icon, BellIcon, CalendarCheck2Icon, CalendarDaysIcon, CheckSquareIcon, ClipboardListIcon, LayoutDashboardIcon, LogOutIcon, PackageIcon, PlusIcon, UsersRoundIcon, UserRoundIcon } from "lucide-react";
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
import { CreateOrganizationForm } from "@/components/create-organization-form";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";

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
  const [createOrganizationOpen, setCreateOrganizationOpen] = useState(false);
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
      <Sidebar collapsible="icon" variant="inset">
        <SidebarHeader>
          <SidebarMenu><SidebarMenuItem>
            <SidebarMenuButton size="lg" tooltip="Team Booking" render={<Link href="/dashboard" />}>
              <span className="flex size-8 items-center justify-center rounded-[var(--radius)] bg-sidebar-primary text-sidebar-primary-foreground"><CalendarDaysIcon /></span>
              <span className="grid leading-tight"><span className="font-semibold">Team Booking</span><span className="text-xs text-sidebar-foreground/60">{activeMembership.organization.name}</span></span>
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
              <SidebarMenuItem>
                <SidebarMenuButton tooltip="New organization" onClick={() => setCreateOrganizationOpen(true)}><PlusIcon /><span>New organization</span></SidebarMenuButton>
              </SidebarMenuItem>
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
      <SidebarInset className="bg-background">
        <header className="sticky top-0 z-20 flex h-16 items-center gap-3 bg-background/80 px-4 backdrop-blur-xl md:px-8">
          <SidebarTrigger /><Separator orientation="vertical" className="h-4!" />
          <p className="font-mono text-xs font-semibold tracking-wider uppercase">{navigation.find(({ href }) => pathname === href)?.label ?? "Team Booking"}</p>
          <Badge className="ml-auto hidden sm:inline-flex" variant="outline">{activeMembership.role}</Badge>
        </header>
        <div className="mx-auto grid w-full max-w-[1440px] gap-8 p-4 pb-10 sm:p-8 lg:gap-10 lg:p-10">{children}</div>
      </SidebarInset>
      <Dialog open={createOrganizationOpen} onOpenChange={setCreateOrganizationOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>New organization</DialogTitle>
            <DialogDescription>Create another workspace. You will become its owner.</DialogDescription>
          </DialogHeader>
          <CreateOrganizationForm onCreated={(organizationId) => {
            setActiveOrganizationId(organizationId);
            setCreateOrganizationOpen(false);
          }} />
        </DialogContent>
      </Dialog>
    </SidebarProvider>
  );
}
