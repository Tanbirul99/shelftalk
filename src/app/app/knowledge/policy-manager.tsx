"use client";

import { useState, useTransition, type FormEvent } from "react";
import { FileText, Loader2, Pencil, Plus } from "lucide-react";
import { toast } from "sonner";
import { POLICY_LABELS, POLICY_TYPES, type PolicyType } from "@/core/knowledge/schema";
import { formatDhakaDate } from "@/core/time/dhaka";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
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
import { savePolicyAction } from "./actions";
import { PublishToggle } from "./faq-manager";

type Editing = { type: PolicyType; policy: KnowledgeItem | null };

export function PolicyManager({ policies }: { policies: KnowledgeItem[] }) {
  const [editing, setEditing] = useState<Editing | null>(null);
  const byType = (type: PolicyType) =>
    policies.find((p) => p.policyType === type && p.published) ??
    policies.find((p) => p.policyType === type) ??
    null;

  return (
    <>
      <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {POLICY_TYPES.map((type) => {
          const policy = byType(type);
          return (
            <li key={type}>
              <Card className="h-full">
                <CardHeader>
                  <div className="flex items-start justify-between gap-2">
                    <CardTitle className="flex items-center gap-2 text-base">
                      <FileText className="size-4 text-primary" aria-hidden /> {POLICY_LABELS[type]}
                    </CardTitle>
                    {!policy ? (
                      <Badge variant="outline" className="text-warning">
                        Missing
                      </Badge>
                    ) : policy.published ? (
                      <Badge variant="secondary" className="bg-success/10 text-success">
                        Published
                      </Badge>
                    ) : (
                      <Badge variant="secondary">Draft</Badge>
                    )}
                  </div>
                  <CardDescription>
                    {policy
                      ? `Updated ${formatDhakaDate(policy.updatedAt)}`
                      : "Customers ask about this often."}
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  {policy && (
                    <p className="line-clamp-3 text-sm text-muted-foreground">{policy.content}</p>
                  )}
                  <div className="flex items-center justify-between">
                    {policy ? (
                      <PublishToggle
                        id={policy.id}
                        title={POLICY_LABELS[type]}
                        published={policy.published}
                      />
                    ) : (
                      <span />
                    )}
                    <Button
                      variant={policy ? "ghost" : "outline"}
                      size="sm"
                      onClick={() => setEditing({ type, policy })}
                    >
                      {policy ? <Pencil aria-hidden /> : <Plus aria-hidden />}{" "}
                      {policy ? "Edit" : "Write it"}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </li>
          );
        })}
      </ul>
      <Dialog open={editing !== null} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent className="sm:max-w-2xl">
          {editing && (
            <PolicyForm key={editing.type} {...editing} onDone={() => setEditing(null)} />
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}

function PolicyForm({ type, policy, onDone }: Editing & { onDone: () => void }) {
  const [pending, startTransition] = useTransition();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [title, setTitle] = useState(policy?.title ?? POLICY_LABELS[type]);
  const [content, setContent] = useState(policy?.content ?? "");
  const [published, setPublished] = useState(policy?.published ?? true);

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    startTransition(async () => {
      const result = await savePolicyAction(policy?.id ?? null, {
        policyType: type,
        title,
        content,
        published,
      });
      if (result.ok) {
        toast.success("Policy saved");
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
        <DialogTitle>{POLICY_LABELS[type]}</DialogTitle>
        <DialogDescription>
          Plain sentences work best. The assistant quotes this when customers ask.
        </DialogDescription>
      </DialogHeader>
      <FieldGroup>
        <Field data-invalid={!!errors.title || undefined}>
          <FieldLabel htmlFor="policy-title">Title</FieldLabel>
          <Input id="policy-title" value={title} onChange={(e) => setTitle(e.target.value)} />
          {errors.title && <FieldError>{errors.title}</FieldError>}
        </Field>
        <Field data-invalid={!!errors.content || undefined}>
          <FieldLabel htmlFor="policy-content">Policy text</FieldLabel>
          <Textarea
            id="policy-content"
            value={content}
            onChange={(e) => setContent(e.target.value)}
            rows={12}
            maxLength={10000}
          />
          <FieldDescription className="text-right tabular-nums">
            {content.length.toLocaleString()} / 10,000
          </FieldDescription>
          {errors.content && <FieldError>{errors.content}</FieldError>}
        </Field>
        {errors.policyType && <FieldError>{errors.policyType}</FieldError>}
        <Field orientation="horizontal">
          <Switch id="policy-published" checked={published} onCheckedChange={setPublished} />
          <FieldLabel htmlFor="policy-published">Published</FieldLabel>
        </Field>
      </FieldGroup>
      <DialogFooter>
        <Button type="submit" disabled={pending}>
          {pending && <Loader2 className="animate-spin" aria-hidden />}
          Save policy
        </Button>
      </DialogFooter>
    </form>
  );
}
