"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import { BookOpen, Loader2, Pencil, Plus, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { ConfirmDelete } from "@/components/dashboard/confirm-delete";
import { EmptyState } from "@/components/dashboard/empty-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import type { KnowledgeItem } from "@/server/repositories/knowledge";
import { deleteKnowledgeAction, saveFaqAction, setPublishedAction } from "./actions";

export function FaqManager({ faqs, question }: { faqs: KnowledgeItem[]; question: string }) {
  const router = useRouter();
  const [editing, setEditing] = useState<KnowledgeItem | "new" | null>(question ? "new" : null);

  function close() {
    setEditing(null);
    // Drop the question from the address, so "Add FAQ" starts empty next time.
    if (question) router.replace("/app/knowledge");
  }

  return (
    <div className="space-y-4">
      {faqs.length === 0 ? (
        <EmptyState
          icon={BookOpen}
          title="No FAQs yet"
          description="Add the questions customers ask every day. Alternative phrasings help the assistant match Banglish and Bangla questions."
          action={
            <Button onClick={() => setEditing("new")}>
              <Plus aria-hidden /> Add your first FAQ
            </Button>
          }
        />
      ) : (
        <>
          <div className="flex justify-end">
            <Button onClick={() => setEditing("new")}>
              <Plus aria-hidden /> Add FAQ
            </Button>
          </div>
          <ul className="divide-y rounded-xl border">
            {faqs.map((faq) => (
              <li key={faq.id} className="flex gap-3 p-4">
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-medium">{faq.title}</p>
                    {!faq.published && <Badge variant="secondary">Draft</Badge>}
                    {faq.altQuestions.length > 0 && (
                      <Badge variant="outline">+{faq.altQuestions.length} phrasings</Badge>
                    )}
                  </div>
                  <p className="line-clamp-2 text-sm text-muted-foreground">{faq.content}</p>
                </div>
                <div className="flex items-start gap-1">
                  <PublishToggle id={faq.id} title={faq.title} published={faq.published} />
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`Edit ${faq.title}`}
                    onClick={() => setEditing(faq)}
                  >
                    <Pencil />
                  </Button>
                  <ConfirmDelete
                    trigger={
                      <Button variant="ghost" size="icon-sm" aria-label={`Delete ${faq.title}`}>
                        <Trash2 />
                      </Button>
                    }
                    title="Delete this FAQ?"
                    description="The assistant will stop using this answer."
                    onConfirm={() => deleteKnowledgeAction(faq.id)}
                  />
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
      <Dialog open={editing !== null} onOpenChange={(open) => !open && close()}>
        <DialogContent className="sm:max-w-lg">
          {editing !== null && (
            <FaqForm
              key={editing === "new" ? "new" : editing.id}
              faq={editing === "new" ? null : editing}
              question={question}
              onDone={close}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

export function PublishToggle({
  id,
  title,
  published,
}: {
  id: string;
  title: string;
  published: boolean;
}) {
  const [pending, startTransition] = useTransition();
  return (
    <Switch
      checked={published}
      disabled={pending}
      aria-label={`${title}: ${published ? "published" : "draft"}`}
      className="mt-1 mr-2"
      onCheckedChange={(on) =>
        startTransition(async () => {
          const result = await setPublishedAction(id, on);
          if (result.ok) toast.success(on ? "Published" : "Moved to drafts");
          else toast.error(result.error);
        })
      }
    />
  );
}

function FaqForm({
  faq,
  question,
  onDone,
}: {
  faq: KnowledgeItem | null;
  question: string;
  onDone: () => void;
}) {
  const [pending, startTransition] = useTransition();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [title, setTitle] = useState(faq?.title ?? question);
  const [content, setContent] = useState(faq?.content ?? "");
  const [alts, setAlts] = useState<string[]>(
    faq?.altQuestions.length ? [...faq.altQuestions] : [""],
  );
  const [published, setPublished] = useState(faq?.published ?? true);

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    startTransition(async () => {
      const result = await saveFaqAction(faq?.id ?? null, {
        title,
        content,
        altQuestions: alts,
        published,
      });
      if (result.ok) {
        toast.success(faq ? "FAQ saved" : "FAQ added");
        onDone();
      } else {
        setErrors(result.fieldErrors ?? {});
        toast.error(result.error);
      }
    });
  }

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      <DialogHeader>
        <DialogTitle>{faq ? "Edit FAQ" : "New FAQ"}</DialogTitle>
        <DialogDescription>
          Write the answer the way you would reply to a customer.
        </DialogDescription>
      </DialogHeader>
      <FieldGroup>
        <Field data-invalid={!!errors.title || undefined}>
          <FieldLabel htmlFor="faq-title">Question</FieldLabel>
          <Input
            id="faq-title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Do you deliver outside Dhaka?"
          />
          {errors.title && <FieldError>{errors.title}</FieldError>}
        </Field>
        <Field data-invalid={!!errors.content || undefined}>
          <FieldLabel htmlFor="faq-content">Answer</FieldLabel>
          <Textarea
            id="faq-content"
            value={content}
            onChange={(e) => setContent(e.target.value)}
            rows={5}
            maxLength={2000}
          />
          <FieldDescription className="text-right tabular-nums">
            {content.length} / 2000
          </FieldDescription>
          {errors.content && <FieldError>{errors.content}</FieldError>}
        </Field>
        <div className="space-y-2">
          <p className="text-sm font-medium">Other ways customers ask it</p>
          {errors.altQuestions && <FieldError>{errors.altQuestions}</FieldError>}
          {alts.map((alt, i) => (
            <div key={i} className="flex gap-2">
              <Input
                aria-label={`Alternative phrasing ${i + 1}`}
                value={alt}
                onChange={(e) =>
                  setAlts((list) => list.map((a, j) => (j === i ? e.target.value : a)))
                }
                placeholder={i === 0 ? "Dhakar baire delivery den?" : "ঢাকার বাইরে ডেলিভারি দেন?"}
              />
              {alts.length > 1 && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={`Remove phrasing ${i + 1}`}
                  onClick={() => setAlts((list) => list.filter((_, j) => j !== i))}
                >
                  <X />
                </Button>
              )}
            </div>
          ))}
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={alts.length >= 10}
            onClick={() => setAlts((list) => [...list, ""])}
          >
            <Plus aria-hidden /> Add phrasing
          </Button>
        </div>
        <Field orientation="horizontal">
          <Switch id="faq-published" checked={published} onCheckedChange={setPublished} />
          <FieldLabel htmlFor="faq-published">Published (the assistant can use it)</FieldLabel>
        </Field>
      </FieldGroup>
      <DialogFooter>
        <Button type="submit" disabled={pending}>
          {pending && <Loader2 className="animate-spin" aria-hidden />}
          {faq ? "Save FAQ" : "Add FAQ"}
        </Button>
      </DialogFooter>
    </form>
  );
}
