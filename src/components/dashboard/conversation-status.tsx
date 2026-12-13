import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

const STATUS = {
  OPEN: { label: "Open", className: "bg-muted text-muted-foreground" },
  ANSWERED: { label: "Answered", className: "bg-success/10 text-success" },
  UNRESOLVED: { label: "Unanswered", className: "bg-warning/10 text-warning" },
  ESCALATED: { label: "Needs a person", className: "bg-destructive/10 text-destructive" },
  CLOSED: { label: "Resolved", className: "bg-muted text-muted-foreground" },
} as const;

export function ConversationStatusBadge({ status }: { status: keyof typeof STATUS }) {
  const { label, className } = STATUS[status];
  return (
    <Badge variant="secondary" className={cn("shrink-0 border-transparent", className)}>
      {label}
    </Badge>
  );
}
