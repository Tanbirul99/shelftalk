import type { CSSProperties, ReactNode, Ref } from "react";
import { Bot, RotateCcw, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { StoreLanguage } from "@/core/store/schema";
import { textOn } from "@/core/widget/color";
import { WIDGET_STRINGS } from "@/core/widget/strings";
import { cn } from "@/lib/utils";

/** The brand colour for everything inside, with text that stays readable on it. */
export function brandStyle(color: string): CSSProperties {
  return { "--primary": color, "--primary-foreground": textOn(color) } as CSSProperties;
}

/** Header, message area and footer. Shared by the real chat and the dashboard preview. */
export function ChatFrame({
  color,
  botName,
  language,
  onRestart,
  onClose,
  logRef,
  footer,
  className,
  children,
}: {
  color: string;
  botName: string;
  language: StoreLanguage;
  onRestart?: () => void;
  onClose?: () => void;
  logRef?: Ref<HTMLDivElement>;
  footer: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  const t = WIDGET_STRINGS[language];
  const headerButton =
    "text-primary-foreground hover:bg-primary-foreground/15 hover:text-primary-foreground focus-visible:ring-primary-foreground/70";
  return (
    <section
      lang={language}
      aria-label={botName}
      style={brandStyle(color)}
      className={cn("flex min-h-0 flex-col bg-background text-foreground", className)}
    >
      <header className="flex items-center gap-2.5 bg-primary px-4 py-3 text-primary-foreground">
        <Bot className="size-5 shrink-0" aria-hidden />
        <h2 className="min-w-0 flex-1 truncate text-base font-semibold">{botName}</h2>
        {onRestart && (
          <Button
            type="button"
            size="icon-lg"
            variant="ghost"
            className={headerButton}
            onClick={onRestart}
            aria-label={t.restart}
            title={t.restart}
          >
            <RotateCcw aria-hidden />
          </Button>
        )}
        {onClose && (
          <Button
            type="button"
            size="icon-lg"
            variant="ghost"
            className={headerButton}
            onClick={onClose}
            aria-label={t.close}
            title={t.close}
          >
            <X aria-hidden />
          </Button>
        )}
      </header>
      <div
        ref={logRef}
        role="log"
        aria-live="polite"
        aria-label={t.log}
        tabIndex={0}
        className="relative min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain p-4 outline-none focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset"
      >
        {children}
      </div>
      <footer className="border-t px-3 pt-3 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
        {footer}
        <p className="mt-1.5 text-center text-[11px] text-muted-foreground">{t.poweredBy}</p>
      </footer>
    </section>
  );
}

/** Suggestions and quick replies. */
export function ReplyChips({
  items,
  disabled,
  onPick,
}: {
  items: readonly string[];
  disabled?: boolean;
  onPick?: (text: string) => void;
}) {
  if (items.length === 0) return null;
  return (
    <div className="flex flex-wrap gap-2">
      {items.map((text) => (
        <Button
          key={text}
          type="button"
          variant="outline"
          className="h-auto min-h-9 max-w-full rounded-full px-3 py-1.5 text-left whitespace-normal"
          disabled={disabled}
          onClick={() => onPick?.(text)}
        >
          {text}
        </Button>
      ))}
    </div>
  );
}
