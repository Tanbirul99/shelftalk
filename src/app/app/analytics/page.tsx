import type { Metadata } from "next";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { BarChart3, MessageCirclePlus } from "lucide-react";
import { intentLabel, RANGES, readRange } from "@/core/analytics";
import { formatDhakaDate } from "@/core/time/dhaka";
import { EmptyState } from "@/components/dashboard/empty-state";
import { KpiCards } from "@/components/dashboard/kpi-cards";
import { getNavItem } from "@/components/dashboard/nav";
import { PageHeader } from "@/components/dashboard/page-header";
import { PageSkeleton } from "@/components/dashboard/page-skeleton";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { requireStoreForData } from "@/server/dal";
import { reportDate } from "@/server/demo";
import { getAnalytics, lastConversationAt } from "@/server/repositories/analytics";
import { ConversationsChart } from "./conversations-chart";

export const metadata: Metadata = { title: "Analytics" };

export default function AnalyticsPage({ searchParams }: PageProps<"/app/analytics">) {
  const nav = getNavItem("/app/analytics");
  return (
    <div className="space-y-6">
      <PageHeader title={nav.title} description={nav.description} />
      <Suspense fallback={<PageSkeleton />}>
        <AnalyticsContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function AnalyticsContent({
  searchParams,
}: Pick<PageProps<"/app/analytics">, "searchParams">) {
  const { store } = await requireStoreForData();
  const days = readRange((await searchParams).days);
  const { kpis, perDay, intents, products, demand, questions } = await getAnalytics(
    store.id,
    days,
    await reportDate(store.id),
  );

  if (kpis.conversations === 0 && !(await lastConversationAt(store.id))) {
    return (
      <EmptyState
        icon={BarChart3}
        title="No analytics yet"
        description="Numbers appear after the first customer conversations. Playground tests aren't counted."
        action={
          <Button asChild>
            <Link href="/app/widget">Install the widget</Link>
          </Button>
        }
      />
    );
  }

  return (
    <div className="space-y-6">
      <nav className="flex flex-wrap items-center gap-1.5" aria-label="Date range">
        {RANGES.map((r) => (
          <Button key={r} asChild size="sm" variant={r === days ? "default" : "outline"}>
            <Link
              href={`/app/analytics?days=${r}`}
              aria-current={r === days ? "page" : undefined}
              scroll={false}
            >
              Last {r} days
            </Link>
          </Button>
        ))}
      </nav>

      <KpiCards kpis={kpis} />

      <div className="grid items-start gap-4 lg:grid-cols-5">
        <Panel
          title="Conversations per day"
          description="Days in Bangladesh time"
          className="lg:col-span-3"
        >
          <ConversationsChart points={perDay} />
        </Panel>
        <Panel
          title="What customers ask about"
          description="Replies by topic"
          className="lg:col-span-2"
        >
          <Bars rows={intents.map((i) => ({ label: intentLabel(i.intent), value: i.count }))} />
        </Panel>
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-2">
        <Panel title="Most-asked products" description="Conversations in which each one came up">
          <Bars rows={products.map((p) => ({ label: p.name, value: p.conversations }))} />
        </Panel>
        <Panel
          title="Out-of-stock demand"
          description="Customers asked for these while you had none to sell"
        >
          {demand.length === 0 ? (
            <Nothing>Nobody asked for something that was out of stock.</Nothing>
          ) : (
            <ul className="divide-y">
              {demand.map((d) => (
                <li
                  key={`${d.productId}-${d.name}-${d.size}`}
                  className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2.5 text-sm first:pt-0 last:pb-0"
                >
                  <span className="min-w-0 flex-1">
                    {d.productId ? (
                      <Link
                        href={`/app/products/${d.productId}`}
                        className="font-medium underline-offset-4 hover:underline"
                      >
                        {d.name}
                      </Link>
                    ) : (
                      <span className="font-medium">{d.name}</span>
                    )}
                    {d.size && <span className="text-muted-foreground"> · {d.size}</span>}
                    <span className="block text-xs text-muted-foreground">
                      {d.conversations} {d.conversations === 1 ? "customer" : "customers"}, last on{" "}
                      {formatDhakaDate(d.lastAt)}
                    </span>
                  </span>
                  {d.inStockNow === null ? null : d.inStockNow ? (
                    <Badge variant="secondary" className="border-transparent text-success">
                      Back in stock
                    </Badge>
                  ) : (
                    <Badge variant="secondary" className="border-transparent text-destructive">
                      Still out of stock
                    </Badge>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <Panel
        title="Unanswered questions"
        description="Write an FAQ and the assistant can answer it next time"
      >
        {questions.length === 0 ? (
          <Nothing>The assistant found an answer for every question.</Nothing>
        ) : (
          <ul className="divide-y">
            {questions.map((q) => (
              <li
                key={q.conversationId + q.text}
                className="flex flex-wrap items-center gap-x-3 gap-y-2 py-2.5 text-sm first:pt-0 last:pb-0"
              >
                <span className="min-w-48 flex-1">
                  <Link
                    href={`/app/conversations?id=${q.conversationId}`}
                    className="font-medium break-words underline-offset-4 hover:underline"
                  >
                    {q.text}
                  </Link>
                  <span className="block text-xs text-muted-foreground">
                    Asked {q.count === 1 ? "once" : `${q.count} times`}, last on{" "}
                    {formatDhakaDate(q.lastAt)}
                  </span>
                </span>
                <Button asChild size="sm" variant="outline">
                  <Link
                    href={`/app/knowledge?question=${encodeURIComponent(q.text.slice(0, 200))}`}
                  >
                    <MessageCirclePlus aria-hidden /> Create FAQ
                  </Link>
                </Button>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}

function Panel({
  title,
  description,
  className,
  children,
}: {
  title: string;
  description: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle>
          <h2>{title}</h2>
        </CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

function Nothing({ children }: { children: string }) {
  return <p className="py-4 text-sm text-muted-foreground">{children}</p>;
}

/** Horizontal bars with the number at the tip, so the chart is also its own table. */
function Bars({ rows }: { rows: { label: string; value: number }[] }) {
  if (rows.length === 0) return <Nothing>Nothing in this period.</Nothing>;
  const max = Math.max(...rows.map((r) => r.value));
  return (
    <ul className="space-y-2.5">
      {rows.map((r) => (
        <li key={r.label} className="text-sm">
          <span className="block truncate" title={r.label}>
            {r.label}
          </span>
          <span className="flex items-center gap-2">
            <span
              className="h-2.5 min-w-1 rounded-r-[4px] bg-primary"
              // 2.5rem is kept free for the longest bar's number.
              style={{ width: `calc((100% - 2.5rem) * ${r.value / max})` }}
              aria-hidden
            />
            <span className="text-xs text-muted-foreground tabular-nums">{r.value}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}
