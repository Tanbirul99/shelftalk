import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function MessageBubble({
  role,
  children,
  footer,
  selected,
  onSelect,
  meta,
}: {
  role: "customer" | "bot";
  children: ReactNode;
  footer?: ReactNode;
  /** Highlighted while its trace is shown in the "Why?" panel. */
  selected?: boolean;
  onSelect?: () => void;
  /** Shown next to "Why?", e.g. who wrote the reply. */
  meta?: ReactNode;
}) {
  const isBot = role === "bot";
  return (
    <div className={cn("flex", isBot ? "justify-start" : "justify-end")}>
      <div className={cn("max-w-[85%] min-w-0", isBot && "w-full sm:w-auto")}>
        <div
          className={cn(
            "rounded-2xl px-3.5 py-2 text-sm whitespace-pre-line",
            isBot
              ? "rounded-tl-sm bg-muted text-foreground"
              : "rounded-tr-sm bg-primary text-primary-foreground",
            selected && "ring-2 ring-ring",
          )}
        >
          {children}
        </div>
        {footer}
        {isBot && onSelect && (
          <div className="mt-1 flex items-center gap-2">
            <button
              type="button"
              onClick={onSelect}
              className="text-xs text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
            >
              {selected ? "Showing why" : "Why?"}
            </button>
            {meta}
          </div>
        )}
      </div>
    </div>
  );
}
