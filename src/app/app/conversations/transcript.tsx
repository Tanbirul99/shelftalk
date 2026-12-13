"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { ArrowLeft, CheckCircle2, Loader2, RotateCcw, ThumbsDown, ThumbsUp } from "lucide-react";
import { toast } from "sonner";
import { MessageCards } from "@/components/chat/cards";
import { MessageBubble } from "@/components/chat/message-bubble";
import { TracePanel } from "@/components/chat/trace-panel";
import { ConversationStatusBadge } from "@/components/dashboard/conversation-status";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { formatDhakaDateTime } from "@/core/time/dhaka";
import type { Transcript } from "@/server/repositories/inbox";
import { setResolvedAction } from "./actions";

export function TranscriptView({
  conversation,
  backHref,
}: {
  conversation: Transcript;
  backHref: string;
}) {
  const [pending, startTransition] = useTransition();
  const [whyId, setWhyId] = useState<string | null>(null);
  const why = conversation.messages.find((m) => m.id === whyId);
  const resolved = conversation.status === "CLOSED";

  function toggleResolved() {
    startTransition(async () => {
      const result = await setResolvedAction(conversation.id, !resolved);
      if (result.ok) toast.success(resolved ? "Reopened" : "Marked as resolved");
      else toast.error(result.error);
    });
  }

  return (
    <section aria-label="Conversation" className="flex min-w-0 flex-col rounded-xl border">
      <header className="flex flex-wrap items-center gap-2 border-b p-3">
        <Button asChild variant="ghost" size="icon" className="lg:hidden">
          <Link href={backHref} aria-label="Back to the list">
            <ArrowLeft aria-hidden />
          </Link>
        </Button>
        <p className="mr-auto text-sm">
          <span className="font-medium">Visitor</span>{" "}
          <span className="text-muted-foreground">
            since {formatDhakaDateTime(conversation.createdAt)}
          </span>
        </p>
        <ConversationStatusBadge status={conversation.status} />
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={pending}
          onClick={toggleResolved}
        >
          {pending ? (
            <Loader2 className="animate-spin" aria-hidden />
          ) : resolved ? (
            <RotateCcw aria-hidden />
          ) : (
            <CheckCircle2 aria-hidden />
          )}
          {resolved ? "Reopen" : "Mark resolved"}
        </Button>
      </header>

      <ol className="space-y-4 p-4">
        {conversation.messages.map((m) => (
          <li key={m.id}>
            {m.role === "CUSTOMER" ? (
              <MessageBubble role="customer">
                <span className="sr-only">Customer: </span>
                {m.content}
              </MessageBubble>
            ) : (
              <MessageBubble
                role="bot"
                onSelect={m.trace ? () => setWhyId(m.id) : undefined}
                footer={
                  <MessageCards cards={m.cards} language={m.trace?.language ?? "en"} disabled />
                }
                meta={
                  <span className="flex items-center gap-2 text-xs text-muted-foreground">
                    <Badge variant="secondary" className="h-5 px-1.5 text-[11px]">
                      {m.usedAi ? "AI" : "Template"}
                    </Badge>
                    {m.feedback === 1 && (
                      <span className="flex items-center gap-1 text-success">
                        <ThumbsUp className="size-3" aria-hidden /> Helpful
                      </span>
                    )}
                    {m.feedback === -1 && (
                      <span className="flex items-center gap-1 text-destructive">
                        <ThumbsDown className="size-3" aria-hidden /> Not helpful
                      </span>
                    )}
                  </span>
                }
              >
                <span className="sr-only">Assistant: </span>
                {m.content}
              </MessageBubble>
            )}
          </li>
        ))}
      </ol>

      <Sheet open={!!why} onOpenChange={(open) => !open && setWhyId(null)}>
        <SheetContent className="overflow-y-auto sm:max-w-md">
          <SheetHeader>
            <SheetTitle>Why this answer?</SheetTitle>
            <SheetDescription>
              How the assistant understood and answered the message.
            </SheetDescription>
          </SheetHeader>
          <div className="px-4 pb-6">
            {why?.trace && why.outcome && <TracePanel trace={why.trace} outcome={why.outcome} />}
          </div>
        </SheetContent>
      </Sheet>
    </section>
  );
}
