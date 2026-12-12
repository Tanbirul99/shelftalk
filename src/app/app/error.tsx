"use client";

import { useEffect } from "react";
import { RotateCw, TriangleAlert } from "lucide-react";
import { EmptyState } from "@/components/dashboard/empty-state";
import { Button } from "@/components/ui/button";

/** Error state for every dashboard page. The sidebar stays usable while this segment recovers. */
export default function DashboardError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  const digest = error instanceof Error && "digest" in error ? String(error.digest) : null;

  return (
    <EmptyState
      icon={TriangleAlert}
      title="Something went wrong"
      description={`This page couldn't load. Your data is safe — try again in a moment.${digest ? ` (Ref: ${digest})` : ""}`}
      action={
        <Button onClick={() => retry()}>
          <RotateCw aria-hidden /> Try again
        </Button>
      }
    />
  );
}
