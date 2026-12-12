import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ArrowRight, CheckCircle2, Circle } from "lucide-react";
import { PageHeader } from "@/components/dashboard/page-header";
import { PageSkeleton } from "@/components/dashboard/page-skeleton";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { requireStoreForData } from "@/server/dal";
import { countStoreContent } from "@/server/repositories/products";

export const metadata: Metadata = { title: "Overview" };

type Counts = Awaited<ReturnType<typeof countStoreContent>>;

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

const SETUP_STEPS: {
  title: string;
  href: string;
  phase: number;
  done?: (c: Counts) => string | null;
}[] = [
  {
    title: "Add your products",
    href: "/app/products",
    phase: 2,
    done: (c) => (c.products ? plural(c.products, "product") : null),
  },
  {
    title: "Set delivery zones",
    href: "/app/delivery",
    phase: 2,
    done: (c) => (c.zones ? plural(c.zones, "zone") : null),
  },
  {
    title: "Add FAQs and policies",
    href: "/app/knowledge",
    phase: 2,
    done: (c) =>
      c.faqs + c.policies
        ? `${plural(c.faqs, "FAQ")}, ${plural(c.policies, "policy", "policies")}`
        : null,
  },
  { title: "Test in the Playground", href: "/app/playground", phase: 3 },
  { title: "Customise and install the widget", href: "/app/widget", phase: 5 },
];

const KPIS = ["Conversations", "Automated answers", "Escalations", "Unanswered"];

export default function OverviewPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <OverviewContent />
    </Suspense>
  );
}

async function OverviewContent() {
  const { user, store } = await requireStoreForData();
  const firstName = user.name.split(" ")[0] ?? user.name;
  const counts = await countStoreContent(store.id);
  const steps = SETUP_STEPS.map((step) => ({ ...step, detail: step.done?.(counts) ?? null }));
  const doneCount = steps.filter((s) => s.detail).length;

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Welcome, ${firstName}`}
        description={`Here's how ${store.name}'s assistant is doing.`}
      />

      <Card>
        <CardHeader>
          <CardTitle>Set up your assistant</CardTitle>
          <CardDescription>
            Complete these steps so the assistant can answer from your real store data.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="mb-4 h-2 w-full overflow-hidden rounded-full bg-muted" aria-hidden>
            <div
              className="h-full rounded-full bg-primary"
              style={{ width: `${(doneCount / steps.length) * 100}%` }}
            />
          </div>
          <p className="mb-4 text-sm text-muted-foreground">
            {doneCount} of {steps.length} done
          </p>
          <ul className="divide-y rounded-lg border">
            {steps.map((step) => (
              <li key={step.href}>
                <Link
                  href={step.href}
                  className="flex items-center gap-3 px-4 py-3 text-sm transition-colors hover:bg-muted/60"
                >
                  {step.detail ? (
                    <CheckCircle2 className="size-4 shrink-0 text-success" aria-label="Done" />
                  ) : (
                    <Circle
                      className="size-4 shrink-0 text-muted-foreground"
                      aria-label="Not done"
                    />
                  )}
                  <span className="flex-1">
                    <span className="font-medium">{step.title}</span>
                    {step.detail && (
                      <span className="block text-xs text-muted-foreground">{step.detail}</span>
                    )}
                  </span>
                  {!step.detail && step.phase > 2 && (
                    <Badge variant="outline" className="hidden sm:inline-flex">
                      Coming in phase {step.phase}
                    </Badge>
                  )}
                  <ArrowRight className="size-4 text-muted-foreground" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>

      <section aria-labelledby="kpi-heading" className="space-y-3">
        <h2 id="kpi-heading" className="text-sm font-medium text-muted-foreground">
          Last 7 days
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {KPIS.map((label) => (
            <Card key={label} className="gap-1 py-4">
              <CardHeader className="px-4">
                <CardDescription>{label}</CardDescription>
              </CardHeader>
              <CardContent className="px-4">
                <p className="text-2xl font-semibold tabular-nums">—</p>
              </CardContent>
            </Card>
          ))}
        </div>
        <p className="flex items-center gap-2 text-xs text-muted-foreground">
          <CheckCircle2 className="size-3.5" aria-hidden />
          Numbers appear once customers start chatting (Phase 6).
        </p>
      </section>
    </div>
  );
}
