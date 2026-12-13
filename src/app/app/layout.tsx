import { Eye, Store as StoreIcon } from "lucide-react";
import { Suspense, type ReactNode } from "react";
import { AppSidebar } from "@/components/dashboard/app-sidebar";
import { UserMenu } from "@/components/dashboard/user-menu";
import { Separator } from "@/components/ui/separator";
import { SidebarInset, SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { Skeleton } from "@/components/ui/skeleton";
import { requireStore } from "@/server/dal";
import { isDemoMode } from "@/server/demo-mode";
import DashboardLoading from "./loading";

/**
 * Dashboard shell. The sidebar and header are static (prerendered); everything that
 * reads the session streams in behind Suspense boundaries (Cache Components rule).
 */
export default function DashboardLayout({ children }: { children: ReactNode }) {
  return (
    <SidebarProvider>
      <AppSidebar
        storeSlot={
          <Suspense fallback={<Skeleton className="h-9 w-full" />}>
            <StoreBadge />
          </Suspense>
        }
        userSlot={
          <Suspense fallback={<Skeleton className="h-12 w-full" />}>
            <CurrentUserMenu />
          </Suspense>
        }
      />
      <SidebarInset>
        <header className="sticky top-0 z-10 flex h-14 shrink-0 items-center gap-2 border-b bg-background/95 px-4 backdrop-blur">
          <SidebarTrigger className="-ml-1" />
          <Separator orientation="vertical" className="mr-2 data-[orientation=vertical]:h-4" />
          <span className="text-sm text-muted-foreground">Dashboard</span>
        </header>
        <div className="mx-auto w-full max-w-6xl flex-1 p-4 sm:p-6">
          <Suspense fallback={<DashboardLoading />}>
            <RequireStore>{children}</RequireStore>
          </Suspense>
        </div>
      </SidebarInset>
    </SidebarProvider>
  );
}

/** Redirects to /login or /onboarding before rendering any dashboard page. */
async function RequireStore({ children }: { children: ReactNode }) {
  await requireStore();
  return (
    <>
      {isDemoMode() && (
        <p
          role="note"
          className="mb-6 flex items-start gap-2 rounded-lg border bg-muted/50 px-3 py-2 text-sm"
        >
          <Eye className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
          Live demo with a fictional store. Look around and chat in the Playground; saving changes
          is switched off.
        </p>
      )}
      {children}
    </>
  );
}

async function StoreBadge() {
  const { store } = await requireStore();
  return (
    <div className="flex items-center gap-2 rounded-lg border bg-background px-2.5 py-2 text-sm">
      <StoreIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
      <span className="truncate font-medium" title={store.name}>
        {store.name}
      </span>
    </div>
  );
}

async function CurrentUserMenu() {
  const { user } = await requireStore();
  return <UserMenu name={user.name} email={user.email} />;
}
