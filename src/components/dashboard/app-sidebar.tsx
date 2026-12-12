"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { Logo } from "@/components/brand/logo";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
} from "@/components/ui/sidebar";
import { NAV_GROUPS, SETTINGS_NAV, type NavItem } from "./nav";

function isActive(pathname: string, href: string) {
  return href === "/app" ? pathname === "/app" : pathname.startsWith(href);
}

function NavButton({ item, active }: { item: NavItem; active: boolean }) {
  const Icon = item.icon;
  return (
    <SidebarMenuButton asChild isActive={active} tooltip={item.title}>
      <Link href={item.href}>
        <Icon aria-hidden />
        <span>{item.title}</span>
      </Link>
    </SidebarMenuButton>
  );
}

/** Reads the URL, which is only known at request time on dynamic routes. */
function ActiveNavButton({ item }: { item: NavItem }) {
  const pathname = usePathname();
  return <NavButton item={item} active={isActive(pathname, item.href)} />;
}

/** The link renders in the static shell; only its highlight waits for the URL. */
function NavLink({ item }: { item: NavItem }) {
  return (
    <SidebarMenuItem>
      <Suspense fallback={<NavButton item={item} active={false} />}>
        <ActiveNavButton item={item} />
      </Suspense>
    </SidebarMenuItem>
  );
}

/**
 * Static navigation shell. Session-dependent parts (store name, user menu) are passed
 * in as slots so they can stream inside their own Suspense boundaries.
 */
export function AppSidebar({ storeSlot, userSlot }: { storeSlot: ReactNode; userSlot: ReactNode }) {
  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="gap-3 px-3 pt-4">
        <Link
          href="/app"
          aria-label="ShelfTalk overview"
          className="group-data-[collapsible=icon]:hidden"
        >
          <Logo />
        </Link>
        <div className="group-data-[collapsible=icon]:hidden">{storeSlot}</div>
      </SidebarHeader>
      <SidebarContent>
        {NAV_GROUPS.map((group, index) => (
          <SidebarGroup key={group.label ?? index}>
            {group.label && <SidebarGroupLabel>{group.label}</SidebarGroupLabel>}
            <SidebarGroupContent>
              <SidebarMenu>
                {group.items.map((item) => (
                  <NavLink key={item.href} item={item} />
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
      </SidebarContent>
      <SidebarFooter>
        <SidebarMenu>
          <NavLink item={SETTINGS_NAV} />
        </SidebarMenu>
        {userSlot}
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}
