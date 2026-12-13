import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import {
  ArrowRight,
  CheckCircle2,
  Circle,
  CircleHelp,
  PackageX,
  UserRound,
  type LucideIcon,
} from "lucide-react";
import { dhakaRange } from "@/core/analytics";
import { formatDhakaDateTime } from "@/core/time/dhaka";
import { ConversationStatusBadge } from "@/components/dashboard/conversation-status";
import { KpiCards } from "@/components/dashboard/kpi-cards";
import { PageHeader } from "@/components/dashboard/page-header";
import { PageSkeleton } from "@/components/dashboard/page-skeleton";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { requireStoreForData } from "@/server/dal";
import { reportDate } from "@/server/demo";
import { getKpis, outOfStockDemand, unansweredQuestions } from "@/server/repositories/analytics";
import { countByStatus, listConversations } from "@/server/repositories/inbox";
import { countStoreContent } from "@/server/repositories/products";

export const metadata: Metadata = { title: "Overview" };

type Counts = Awaited<ReturnType<typeof countStoreContent>>;

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

const SETUP_STEPS: {
  title: string;
  href: string;
  done: (c: Counts) => string | null;
}[] = [
  {
    title: "Add your products",
    href: "/app/products",
    done: (c) => (c.products ? plural(c.products, "product") : null),
  },
  {
    title: "Set delivery zones",
    href: "/app/delivery",
    done: (c) => (c.zones ? plural(c.zones, "zone") : null),
  },
  {
    title: "Add FAQs and policies",
    href: "/app/knowledge",
    done: (c) =>
      c.faqs + c.policies
        ? `${plural(c.faqs, "FAQ")}, ${plural(c.policies, "policy", "policies")}`
        : null,
  },
  {
    title: "Test in the Playground",
    href: "/app/playground",
    done: (c) => (c.testChats ? plural(c.testChats, "test chat") : null),
  },
  {
    title: "Customise and install the widget",
    href: "/app/widget",
    done: (c) => (c.websites ? plural(c.websites, "allowed website") : null),
  },
];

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
  const today = await reportDate(store.id);
  const week = dhakaRange(7, today);
  const month = dhakaRange(30, today);

  const [counts, kpis, inbox, recent, questions, demand] = await Promise.all([
    countStoreContent(store.id),
    getKpis(store.id, week),
    countByStatus(store.id),
    listConversations(store.id, { filter: "all", q: "", page: 1 }),
    unansweredQuestions(store.id, month, 3),
    outOfStockDemand(store.id, month, 20),
  ]);
  const steps = SETUP_STEPS.map((step) => ({ ...step, detail: step.done(counts) }));
  const checklist = steps.some((s) => !s.detail) && <Checklist steps={steps} />;
  const missing = demand.filter((d) => d.inStockNow === false).slice(0, 3);

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Welcome, ${firstName}`}
        description={`Here's how ${store.name}'s assistant is doing.`}
      />

      {inbox.all === 0 ? (
        checklist
      ) : (
        <>
          <section aria-labelledby="kpi-heading" className="space-y-3">
            <h2 id="kpi-heading" className="text-sm font-medium text-muted-foreground">
              Last 7 days
            </h2>
            <KpiCards kpis={kpis} />
          </section>

          <div className="grid items-start gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>
                  <h2>Needs attention</h2>
                </CardTitle>
                <CardDescription>Things only you can fix</CardDescription>
              </CardHeader>
              <CardContent>
                {inbox.escalated + questions.length + missing.length === 0 ? (
                  <p className="flex items-center gap-2 py-2 text-sm text-muted-foreground">
                    <CheckCircle2 className="size-4 text-success" aria-hidden />
                    Nothing is waiting for you.
                  </p>
                ) : (
                  <ul className="divide-y">
                    {inbox.escalated > 0 && (
                      <Attention
                        icon={UserRound}
                        href="/app/conversations?status=escalated"
                        title={`${plural(inbox.escalated, "customer")} waiting for a person`}
                        detail="Reply by phone or WhatsApp, then mark it resolved"
                      />
                    )}
                    {missing.map((d) => (
                      <Attention
                        key={`${d.productId}-${d.size}`}
                        icon={PackageX}
                        href={d.productId ? `/app/products/${d.productId}` : "/app/analytics"}
                        title={`Out of stock: ${d.name}${d.size ? ` · ${d.size}` : ""}`}
                        detail={`${plural(d.conversations, "customer")} asked in the last 30 days`}
                      />
                    ))}
                    {questions.map((q) => (
                      <Attention
                        key={q.conversationId + q.text}
                        icon={CircleHelp}
                        href={`/app/knowledge?question=${encodeURIComponent(q.text.slice(0, 200))}`}
                        title={`No answer for “${q.text}”`}
                        detail={`Asked ${q.count === 1 ? "once" : `${q.count} times`}. Write an FAQ for it`}
                      />
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>
                  <h2>Recent conversations</h2>
                </CardTitle>
                <CardAction>
                  <Link
                    href="/app/conversations"
                    className="text-sm text-link underline-offset-4 hover:underline"
                  >
                    See all
                  </Link>
                </CardAction>
              </CardHeader>
              <CardContent>
                <ul className="divide-y">
                  {recent.items.slice(0, 6).map((c) => (
                    <li key={c.id}>
                      <Link
                        href={`/app/conversations?id=${c.id}`}
                        className="flex items-center gap-3 py-2.5 text-sm hover:underline"
                      >
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-medium" lang={c.language}>
                            {c.firstQuestion}
                          </span>
                          <span className="text-xs text-muted-foreground">
                            {formatDhakaDateTime(c.lastMessageAt)}
                          </span>
                        </span>
                        <ConversationStatusBadge status={c.status} />
                      </Link>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          </div>
          {checklist}
        </>
      )}
    </div>
  );
}

function Attention({
  icon: Icon,
  href,
  title,
  detail,
}: {
  icon: LucideIcon;
  href: string;
  title: string;
  detail: string;
}) {
  return (
    <li>
      <Link href={href} className="flex items-center gap-3 py-2.5 text-sm">
        <Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
        <span className="min-w-0 flex-1">
          <span className="block truncate font-medium">{title}</span>
          <span className="text-xs text-muted-foreground">{detail}</span>
        </span>
        <ArrowRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
      </Link>
    </li>
  );
}

function Checklist({ steps }: { steps: { title: string; href: string; detail: string | null }[] }) {
  const doneCount = steps.filter((s) => s.detail).length;
  return (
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
                  <Circle className="size-4 shrink-0 text-muted-foreground" aria-label="Not done" />
                )}
                <span className="flex-1">
                  <span className="font-medium">{step.title}</span>
                  {step.detail && (
                    <span className="block text-xs text-muted-foreground">{step.detail}</span>
                  )}
                </span>
                <ArrowRight className="size-4 text-muted-foreground" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
