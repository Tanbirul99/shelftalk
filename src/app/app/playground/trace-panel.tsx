import type { ReactNode } from "react";
import { CheckCircle2, XCircle } from "lucide-react";
import type { AiStep, Outcome, Trace } from "@/core/engine/types";
import { formatMoney } from "@/core/money/format";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

const OUTCOME_STYLE: Record<Outcome, string> = {
  ANSWERED: "bg-success/10 text-success",
  CLARIFY: "bg-primary/10 text-primary",
  NOT_FOUND: "bg-warning/15 text-warning",
  FALLBACK: "bg-warning/15 text-warning",
  ESCALATION: "bg-destructive/10 text-destructive",
  REFUSED: "bg-muted text-muted-foreground",
};

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-1.5">
      <h3 className="text-xs font-medium tracking-wide text-muted-foreground uppercase">{title}</h3>
      <div className="text-sm">{children}</div>
    </section>
  );
}

function Score({ value }: { value: number }) {
  return (
    <span className="flex items-center gap-2">
      <span className="h-1.5 w-16 overflow-hidden rounded-full bg-muted" aria-hidden>
        <span
          className={cn(
            "block h-full rounded-full",
            value >= 0.75 ? "bg-success" : value >= 0.45 ? "bg-warning" : "bg-muted-foreground/40",
          )}
          style={{ width: `${Math.min(100, Math.round(value * 100))}%` }}
        />
      </span>
      <span className="w-8 text-right text-xs tabular-nums">{value.toFixed(2)}</span>
    </span>
  );
}

const STEP_STYLE: Record<AiStep["status"], { label: string; className: string }> = {
  used: { label: "AI used", className: "bg-success/10 text-success" },
  skipped: { label: "Not needed", className: "bg-muted text-muted-foreground" },
  failed: { label: "Failed, rules used", className: "bg-warning/15 text-warning" },
  rejected: { label: "Blocked, template used", className: "bg-destructive/10 text-destructive" },
};

function AiStepRow({ title, step }: { title: string; step: AiStep }) {
  const style = STEP_STYLE[step.status];
  return (
    <li className="space-y-1">
      <div className="flex flex-wrap items-center gap-2">
        <span>{title}</span>
        <Badge variant="secondary" className={cn("border-transparent", style.className)}>
          {style.label}
        </Badge>
        {step.ms > 0 && (
          <span className="text-xs text-muted-foreground tabular-nums">{step.ms} ms</span>
        )}
      </div>
      <p className="text-xs text-muted-foreground">{step.note}</p>
      {step.problems && step.problems.length > 0 && (
        <ul className="list-disc space-y-0.5 pl-4 text-xs text-destructive">
          {step.problems.map((p) => (
            <li key={p}>{p}</li>
          ))}
        </ul>
      )}
      {step.draft && (
        <p className="rounded-md bg-muted px-2 py-1.5 text-xs whitespace-pre-line">
          <span className="font-medium">Blocked draft:</span> {step.draft}
        </p>
      )}
      {step.facts && (
        <details className="rounded-md bg-muted px-2 py-1.5 text-xs">
          <summary className="cursor-pointer font-medium">The engine&apos;s own answer</summary>
          <p className="mt-1 whitespace-pre-line">{step.facts}</p>
        </details>
      )}
    </li>
  );
}

/** Shows how the assistant understood and answered one message. */
export function TracePanel({ trace, outcome }: { trace: Trace; outcome: Outcome }) {
  const e = trace.entities;
  const entities: [string, string][] = [];
  if (e.quantity !== null) entities.push(["Quantity", String(e.quantity)]);
  if (e.size) entities.push(["Size", e.size]);
  if (e.district) entities.push(["District", e.district]);
  if (e.budget !== null) entities.push(["Budget", formatMoney(e.budget)]);
  if (e.choice !== null) entities.push(["Choice", e.choice === -1 ? "last" : String(e.choice)]);
  if (e.percentAsked !== null) entities.push(["Discount asked", `${e.percentAsked}%`]);
  if (e.tags.length) entities.push(["Tags", e.tags.join(", ")]);
  if (e.policyType) entities.push(["Policy", e.policyType]);

  return (
    <div className="space-y-5">
      <Section title="Understood as">
        <div className="flex flex-wrap items-center gap-2">
          <Badge>{trace.intent}</Badge>
          <Badge variant="secondary" className={cn("border-transparent", OUTCOME_STYLE[outcome])}>
            {outcome}
          </Badge>
          <Badge variant="outline">{trace.language === "bn" ? "বাংলা" : "English"}</Badge>
        </div>
        <p className="mt-1.5 text-muted-foreground">{trace.reason}</p>
        {trace.cues.length > 0 && (
          <p className="mt-1 text-xs text-muted-foreground">Cues: {trace.cues.join(", ")}</p>
        )}
      </Section>

      {trace.ai && (
        <Section title="AI">
          <ul className="space-y-2.5">
            <AiStepRow title="Reading the message" step={trace.ai.understanding} />
            <AiStepRow title="Writing the reply" step={trace.ai.writing} />
          </ul>
          <p className="mt-2 text-xs text-muted-foreground tabular-nums">
            {trace.ai.model}
            {trace.ai.inputTokens > 0 &&
              ` · ${trace.ai.inputTokens} + ${trace.ai.outputTokens} tokens`}
          </p>
        </Section>
      )}

      {(entities.length > 0 || trace.productWords.length > 0) && (
        <Section title="Details found">
          <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
            {entities.map(([k, v]) => (
              <div key={k} className="contents">
                <dt className="text-muted-foreground">{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
            {trace.productWords.length > 0 && (
              <div className="contents">
                <dt className="text-muted-foreground">Product words</dt>
                <dd>{trace.productWords.join(" ")}</dd>
              </div>
            )}
          </dl>
        </Section>
      )}

      {trace.context.length > 0 && (
        <Section title="Used from earlier">
          <ul className="list-disc space-y-0.5 pl-4">
            {trace.context.map((c) => (
              <li key={c}>{c}</li>
            ))}
          </ul>
        </Section>
      )}

      {trace.matching && (
        <Section title={`Product match: ${trace.matching.decision}`}>
          {trace.matching.candidates.length === 0 ? (
            <p className="text-muted-foreground">No product came close.</p>
          ) : (
            <ul className="space-y-1">
              {trace.matching.candidates.map((c) => (
                <li key={c.name} className="flex items-center justify-between gap-3">
                  <span className="truncate">{c.name}</span>
                  <Score value={c.score} />
                </li>
              ))}
            </ul>
          )}
          <p className="mt-1.5 text-xs text-muted-foreground">
            ≥ 0.75 match · 0.45–0.75 suggest · below: not found
          </p>
        </Section>
      )}

      {trace.faq && (
        <Section title="Knowledge base">
          <ul className="space-y-1">
            {trace.faq.candidates.map((c) => (
              <li key={c.title} className="flex items-center justify-between gap-3">
                <span className={cn("truncate", c.title === trace.faq?.used && "font-medium")}>
                  {c.title}
                </span>
                <Score value={c.score} />
              </li>
            ))}
          </ul>
          {trace.faq.used && (
            <p className="mt-1.5 text-xs text-muted-foreground">Answered from: {trace.faq.used}</p>
          )}
        </Section>
      )}

      {trace.pricing && trace.pricing.decisions.length > 0 && (
        <Section title="Offers considered">
          <ul className="space-y-1.5">
            {trace.pricing.decisions.map((d) => (
              <li key={d.offerId} className="flex gap-2 text-xs">
                {d.applied ? (
                  <CheckCircle2
                    className="mt-0.5 size-3.5 shrink-0 text-success"
                    aria-label="Applied"
                  />
                ) : (
                  <XCircle
                    className="mt-0.5 size-3.5 shrink-0 text-muted-foreground"
                    aria-label="Not applied"
                  />
                )}
                <span>
                  <span className="font-medium">{d.name}</span>
                  <span className="text-muted-foreground">: {d.reason}</span>
                </span>
              </li>
            ))}
          </ul>
        </Section>
      )}

      {trace.delivery && (
        <Section title="Delivery">
          <p>
            {trace.delivery.district} → {trace.delivery.zone ?? "no zone"}
            {trace.delivery.viaDefaultZone && " (default zone)"}: {trace.delivery.result}
          </p>
        </Section>
      )}

      <Section title="Answered by">
        <p>
          <code className="rounded bg-muted px-1.5 py-0.5 text-xs">{trace.handler}</code>
          {trace.escalated && (
            <span className="ml-2 text-destructive">Conversation flagged for the team</span>
          )}
        </p>
      </Section>
    </div>
  );
}
