import { Skeleton } from "@/components/ui/skeleton";

/** Fallback for the data part of a dashboard page (the header renders instantly). */
export function PageSkeleton() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Loading">
      <Skeleton className="h-9 w-full max-w-md" />
      <Skeleton className="h-64 w-full rounded-xl" />
    </div>
  );
}
