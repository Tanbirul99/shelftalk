import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, CheckCircle2, Circle } from "lucide-react";
import { PageHeader } from "@/components/dashboard/page-header";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { requireStore } from "@/server/dal";

export const metadata: Metadata = { title: "Overview" };

const SETUP_STEPS = [
  { title: "Add your products", href: "/app/products", phase: 2 },
  { title: "Set delivery zones", href: "/app/delivery", phase: 2 },
  { title: "Add FAQs and policies", href: "/app/knowledge", phase: 2 },
  { title: "Test in the Playground", href: "/app/playground", phase: 3 },
  { title: "Customise and install the widget", href: "/app/widget", phase: 5 },
];

const KPIS = ["Conversations", "Automated answers", "Escalations", "Unanswered"];

export default async function OverviewPage() {
  const { user, store } = await requireStore();
  const firstName = user.name.split(" ")[0] ?? user.name;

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
            <div className="h-full w-0 rounded-full bg-primary" />
          </div>
          <p className="mb-4 text-sm text-muted-foreground">0 of {SETUP_STEPS.length} done</p>
          <ul className="divide-y rounded-lg border">
            {SETUP_STEPS.map((step) => (
              <li key={step.href}>
                <Link
                  href={step.href}
                  className="flex items-center gap-3 px-4 py-3 text-sm transition-colors hover:bg-muted/60"
                >
                  <Circle className="size-4 shrink-0 text-muted-foreground" aria-label="Not done" />
                  <span className="flex-1 font-medium">{step.title}</span>
                  <Badge variant="outline" className="hidden sm:inline-flex">
                    Phase {step.phase}
                  </Badge>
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
