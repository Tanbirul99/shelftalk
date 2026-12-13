import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { MessagesSquare, Search } from "lucide-react";
import { ConversationStatusBadge } from "@/components/dashboard/conversation-status";
import { EmptyState } from "@/components/dashboard/empty-state";
import { getNavItem } from "@/components/dashboard/nav";
import { PageHeader } from "@/components/dashboard/page-header";
import { PageSkeleton } from "@/components/dashboard/page-skeleton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatDhakaDateTime } from "@/core/time/dhaka";
import { cn } from "@/lib/utils";
import { requireStoreForData } from "@/server/dal";
import {
  countByStatus,
  getTranscript,
  INBOX_FILTERS,
  listConversations,
  type InboxFilter,
  type InboxItem,
} from "@/server/repositories/inbox";
import { TranscriptView } from "./transcript";

export const metadata: Metadata = { title: "Conversations" };

const FILTER_LABELS: Record<InboxFilter, string> = {
  all: "All",
  escalated: "Needs a person",
  unresolved: "Unanswered",
  answered: "Answered",
  closed: "Resolved",
};

const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

export default function ConversationsPage({ searchParams }: PageProps<"/app/conversations">) {
  const nav = getNavItem("/app/conversations");
  return (
    <div className="space-y-6">
      <PageHeader title={nav.title} description={nav.description} />
      <Suspense fallback={<PageSkeleton />}>
        <Inbox searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

/** Filters, search, page and the open conversation all live in the URL. */
async function Inbox({ searchParams }: Pick<PageProps<"/app/conversations">, "searchParams">) {
  const { store } = await requireStoreForData();
  const sp = await searchParams;
  const status = one(sp.status) as InboxFilter;
  const filter = INBOX_FILTERS.includes(status) ? status : "all";
  const q = one(sp.q)?.trim().slice(0, 100) ?? "";
  const page = Math.min(1_000, Math.max(1, Math.floor(Number(one(sp.page))) || 1));
  const openId = one(sp.id)?.slice(0, 40);

  const [counts, list] = await Promise.all([
    countByStatus(store.id),
    listConversations(store.id, { filter, q, page }),
  ]);
  if (counts.all === 0) {
    return (
      <EmptyState
        icon={MessagesSquare}
        title="No conversations yet"
        description="Customer chats from your website appear here, with the reasoning behind every answer."
        action={
          <div className="flex flex-wrap justify-center gap-2">
            <Button asChild>
              <Link href="/app/widget">Install the widget</Link>
            </Button>
            <Button asChild variant="outline">
              <Link href="/app/playground">Try the Playground</Link>
            </Button>
          </div>
        }
      />
    );
  }

  // On wide screens the newest chat is open by default; phones start with the list.
  const transcript =
    (openId ? await getTranscript(store.id, openId) : null) ??
    (list.items[0] ? await getTranscript(store.id, list.items[0].id) : null);
  const chosen = !!openId && transcript?.id === openId;

  const href = (change: { status?: InboxFilter; page?: number; id?: string }) => {
    const params = new URLSearchParams();
    const next = { status: filter, page, ...change };
    if (next.status !== "all") params.set("status", next.status);
    if (q) params.set("q", q);
    if (next.page > 1) params.set("page", String(next.page));
    if (next.id) params.set("id", next.id);
    const query = params.toString();
    return query ? `/app/conversations?${query}` : "/app/conversations";
  };

  return (
    <div className="space-y-4">
      <div className={cn("space-y-4", chosen && "hidden lg:block")}>
        <nav className="flex flex-wrap gap-1.5" aria-label="Filter by status">
          {INBOX_FILTERS.map((f) => (
            <Button key={f} asChild size="sm" variant={f === filter ? "default" : "outline"}>
              <Link
                href={href({ status: f, page: 1 })}
                aria-current={f === filter ? "page" : undefined}
              >
                {FILTER_LABELS[f]} <span className="tabular-nums">{counts[f]}</span>
              </Link>
            </Button>
          ))}
        </nav>
        <form method="get" role="search" className="flex max-w-md gap-2">
          {filter !== "all" && <input type="hidden" name="status" value={filter} />}
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden
            />
            <Input
              key={q}
              name="q"
              defaultValue={q}
              maxLength={100}
              placeholder="Search messages"
              aria-label="Search messages"
              className="pl-8"
            />
          </div>
          <Button type="submit" variant="secondary">
            Search
          </Button>
          {q && (
            <Button asChild variant="ghost">
              <Link
                href={
                  filter === "all" ? "/app/conversations" : `/app/conversations?status=${filter}`
                }
              >
                Clear
              </Link>
            </Button>
          )}
        </form>
      </div>

      {list.items.length === 0 ? (
        <p className="rounded-lg border border-dashed py-10 text-center text-sm text-muted-foreground">
          {q ? `No conversation mentions “${q}”.` : "Nothing here right now."}
        </p>
      ) : (
        <div className="grid items-start gap-4 lg:grid-cols-[320px_minmax(0,1fr)]">
          <div className={cn("space-y-3", chosen && "hidden lg:block")}>
            <ul className="divide-y overflow-hidden rounded-xl border">
              {list.items.map((item) => (
                <ConversationRow
                  key={item.id}
                  item={item}
                  href={href({ id: item.id })}
                  open={item.id === transcript?.id}
                />
              ))}
            </ul>
            {list.pages > 1 && (
              <nav className="flex items-center justify-between text-sm" aria-label="Pages">
                <PageLink href={page > 1 ? href({ page: page - 1 }) : null}>Newer</PageLink>
                <span className="text-muted-foreground tabular-nums">
                  Page {page} of {list.pages}
                </span>
                <PageLink href={page < list.pages ? href({ page: page + 1 }) : null}>
                  Older
                </PageLink>
              </nav>
            )}
          </div>
          {transcript && (
            <div className={cn(!chosen && "hidden lg:block")}>
              <TranscriptView key={transcript.id} conversation={transcript} backHref={href({})} />
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function ConversationRow({ item, href, open }: { item: InboxItem; href: string; open: boolean }) {
  return (
    <li>
      <Link
        href={href}
        scroll={false}
        aria-current={open ? "true" : undefined}
        className="block space-y-1.5 p-3 text-sm outline-none hover:bg-muted/60 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset aria-[current]:lg:bg-muted"
      >
        <span className="line-clamp-2 font-medium" lang={item.language}>
          {item.firstQuestion}
        </span>
        <span className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
          <span className="tabular-nums">
            {formatDhakaDateTime(item.lastMessageAt)} · {item.messageCount} messages
          </span>
          <ConversationStatusBadge status={item.status} />
        </span>
      </Link>
    </li>
  );
}

function PageLink({ href, children }: { href: string | null; children: string }) {
  return href ? (
    <Button asChild size="sm" variant="outline">
      <Link href={href}>{children}</Link>
    </Button>
  ) : (
    <Button type="button" size="sm" variant="outline" disabled>
      {children}
    </Button>
  );
}
