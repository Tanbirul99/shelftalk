import { Skeleton } from "@/components/ui/skeleton";

/**
 * Suspense fallback for every dashboard page. The /app layout stays mounted during
 * navigation between its pages, so its own boundaries can't cover the new page; this one does.
 */
export default function DashboardLoading() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading">
      <div className="space-y-2">
        <Skeleton className="h-7 w-48" />
        <Skeleton className="h-4 w-80" />
      </div>
      <Skeleton className="h-64 w-full rounded-xl" />
    </div>
  );
}
