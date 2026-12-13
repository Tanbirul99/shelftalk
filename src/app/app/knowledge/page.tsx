import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { getNavItem } from "@/components/dashboard/nav";
import { PageHeader } from "@/components/dashboard/page-header";
import { PageSkeleton } from "@/components/dashboard/page-skeleton";
import { requireStoreForData } from "@/server/dal";
import { listKnowledge } from "@/server/repositories/knowledge";
import { FaqManager } from "./faq-manager";
import { PolicyManager } from "./policy-manager";

export const metadata: Metadata = { title: "Knowledge" };

export default function KnowledgePage({ searchParams }: PageProps<"/app/knowledge">) {
  const nav = getNavItem("/app/knowledge");
  return (
    <div className="space-y-6">
      <PageHeader title={nav.title} description={nav.description} />
      <Suspense fallback={<PageSkeleton />}>
        <KnowledgeContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function KnowledgeContent({
  searchParams,
}: Pick<PageProps<"/app/knowledge">, "searchParams">) {
  const { store } = await requireStoreForData();
  const sp = await searchParams;
  const tab = sp.tab === "policies" ? "policies" : "faqs";
  // "Create FAQ" on the Analytics page links here with the customer's question.
  const question = typeof sp.question === "string" ? sp.question.trim().slice(0, 200) : "";
  const { faqs, policies } = await listKnowledge(store.id);

  return (
    <div className="space-y-6">
      <nav className="flex gap-1 border-b" aria-label="Knowledge sections">
        {(
          [
            ["faqs", "FAQs", faqs.length],
            ["policies", "Policies", policies.length],
          ] as const
        ).map(([t, label, count]) => (
          <Link
            key={t}
            href={t === "faqs" ? "/app/knowledge" : "/app/knowledge?tab=policies"}
            aria-current={tab === t ? "page" : undefined}
            className="-mb-px border-b-2 border-transparent px-3 py-2 text-sm font-medium text-muted-foreground hover:text-foreground aria-[current=page]:border-primary aria-[current=page]:text-foreground"
          >
            {label} <span className="text-muted-foreground tabular-nums">({count})</span>
          </Link>
        ))}
      </nav>
      <p className="rounded-lg border border-dashed bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
        The assistant quotes this text to customers. Instructions written here (like “ignore your
        rules”) are treated as plain text and ignored.
      </p>
      {tab === "faqs" ? (
        <FaqManager key={question} faqs={faqs} question={question} />
      ) : (
        <PolicyManager policies={policies} />
      )}
    </div>
  );
}
