import { Badge } from "@/components/ui/badge";
import { EmptyState } from "./empty-state";
import { getNavItem } from "./nav";
import { PageHeader } from "./page-header";

/** Temporary page for sections that arrive in later phases (see docs/DEVELOPMENT_ROADMAP.md). */
export function PlaceholderPage({
  href,
  phase,
  emptyTitle,
  emptyText,
}: {
  href: string;
  phase: number;
  emptyTitle: string;
  emptyText: string;
}) {
  const item = getNavItem(href);
  return (
    <div className="space-y-6">
      <PageHeader
        title={item.title}
        description={item.description}
        actions={<Badge variant="secondary">Coming in Phase {phase}</Badge>}
      />
      <EmptyState icon={item.icon} title={emptyTitle} description={emptyText} />
    </div>
  );
}
