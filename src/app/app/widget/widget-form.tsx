"use client";

import { useState, useTransition, type FormEvent } from "react";
import { Loader2, MessageCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { nativeSelectClass } from "@/components/forms/native-select";
import { brandStyle, ChatFrame, ReplyChips } from "@/components/widget/chat-frame";
import { Composer, Welcome } from "@/components/widget/widget-chat";
import type { StoreLanguage } from "@/core/store/schema";
import { MAX_DOMAINS } from "@/core/widget/domains";
import { DEFAULT_COLOR, MAX_SUGGESTIONS, type WidgetSettings } from "@/core/widget/schema";
import { cn } from "@/lib/utils";
import { saveWidgetAction } from "./actions";

const COLORS = [
  { value: "#047857", name: "Green" },
  { value: "#1d4ed8", name: "Blue" },
  { value: "#7e22ce", name: "Purple" },
  { value: "#be123c", name: "Red" },
  { value: "#c2410c", name: "Orange" },
  { value: "#facc15", name: "Yellow" },
  { value: "#171717", name: "Black" },
];
const isColor = (value: string) => /^#[0-9a-f]{6}$/i.test(value);

const withEmpty = (suggestions: readonly string[]) =>
  Array.from({ length: MAX_SUGGESTIONS }, (_, i) => suggestions[i] ?? "");

export function WidgetForm({
  settings,
  allowedDomains,
  language,
}: {
  settings: WidgetSettings;
  allowedDomains: string[];
  language: StoreLanguage;
}) {
  const [pending, startTransition] = useTransition();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [form, setForm] = useState({ ...settings, suggestions: withEmpty(settings.suggestions) });
  const [websites, setWebsites] = useState(allowedDomains.join("\n"));
  const [previewLanguage, setPreviewLanguage] = useState(language);

  const set = (change: Partial<typeof form>) => setForm((f) => ({ ...f, ...change }));
  const err = (path: string) => errors[path];
  // Errors of list items come with their position, e.g. "allowedDomains.1".
  const listErr = (path: string) =>
    Object.entries(errors).find(([key]) => key === path || key.startsWith(`${path}.`))?.[1];

  function save(event: FormEvent) {
    event.preventDefault();
    startTransition(async () => {
      const result = await saveWidgetAction({
        settings: form,
        allowedDomains: websites.split("\n"),
      });
      if (!result.ok) {
        setErrors(result.fieldErrors ?? {});
        toast.error(result.error);
        return;
      }
      setErrors({});
      setForm({
        ...result.data.settings,
        suggestions: withEmpty(result.data.settings.suggestions),
      });
      setWebsites(result.data.allowedDomains.join("\n"));
      toast.success("Widget saved");
    });
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_400px]">
      <form onSubmit={save} className="space-y-6" noValidate>
        <Card>
          <CardHeader>
            <CardTitle>Look</CardTitle>
          </CardHeader>
          <CardContent>
            <FieldGroup>
              <Field data-invalid={!!err("settings.botName") || undefined}>
                <FieldLabel htmlFor="botName">Assistant name</FieldLabel>
                <Input
                  id="botName"
                  value={form.botName}
                  onChange={(e) => set({ botName: e.target.value })}
                  maxLength={60}
                  aria-invalid={!!err("settings.botName") || undefined}
                />
                {err("settings.botName") && <FieldError>{err("settings.botName")}</FieldError>}
              </Field>
              <Field data-invalid={!!err("settings.color") || undefined}>
                <FieldLabel htmlFor="color">Brand colour</FieldLabel>
                <div className="flex flex-wrap items-center gap-2">
                  {COLORS.map((c) => (
                    <button
                      key={c.value}
                      type="button"
                      aria-label={c.name}
                      aria-pressed={form.color.toLowerCase() === c.value}
                      title={c.name}
                      style={{ backgroundColor: c.value }}
                      className="size-8 rounded-full border outline-none focus-visible:ring-3 focus-visible:ring-ring aria-pressed:ring-2 aria-pressed:ring-foreground aria-pressed:ring-offset-2"
                      onClick={() => set({ color: c.value })}
                    />
                  ))}
                  <input
                    type="color"
                    aria-label="Pick another colour"
                    value={isColor(form.color) ? form.color : DEFAULT_COLOR}
                    onChange={(e) => set({ color: e.target.value })}
                    className="h-8 w-10 cursor-pointer rounded-lg border bg-transparent p-1"
                  />
                  <Input
                    id="color"
                    value={form.color}
                    onChange={(e) => set({ color: e.target.value })}
                    maxLength={7}
                    spellCheck={false}
                    className="w-28 font-mono"
                    aria-invalid={!!err("settings.color") || undefined}
                  />
                </div>
                <FieldDescription>
                  Text on this colour turns black or white, whichever is easier to read.
                </FieldDescription>
                {err("settings.color") && <FieldError>{err("settings.color")}</FieldError>}
              </Field>
              <Field>
                <FieldLabel htmlFor="position">Button position</FieldLabel>
                <select
                  id="position"
                  className={cn(nativeSelectClass, "w-full sm:w-48")}
                  value={form.position}
                  onChange={(e) => set({ position: e.target.value as "left" | "right" })}
                >
                  <option value="right">Bottom right</option>
                  <option value="left">Bottom left</option>
                </select>
              </Field>
            </FieldGroup>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>First message</CardTitle>
            <CardDescription>
              The chat starts in your store&apos;s language and then follows the customer&apos;s.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <FieldGroup>
              {(["en", "bn"] as const).map((lang) => {
                const error = err(`settings.welcome.${lang}`);
                return (
                  <Field key={lang} data-invalid={!!error || undefined}>
                    <FieldLabel htmlFor={`welcome-${lang}`}>
                      {lang === "en" ? "Welcome in English" : "Welcome in Bangla"}
                    </FieldLabel>
                    <Textarea
                      id={`welcome-${lang}`}
                      lang={lang}
                      rows={2}
                      maxLength={200}
                      value={form.welcome[lang]}
                      onChange={(e) =>
                        set({ welcome: { ...form.welcome, [lang]: e.target.value } })
                      }
                      onFocus={() => setPreviewLanguage(lang)}
                      aria-invalid={!!error || undefined}
                    />
                    {error && <FieldError>{error}</FieldError>}
                  </Field>
                );
              })}
              <Field data-invalid={!!listErr("settings.suggestions") || undefined}>
                <FieldLabel htmlFor="suggestion-0">Suggested questions (optional)</FieldLabel>
                <div className="grid gap-2 sm:grid-cols-2">
                  {form.suggestions.map((text, i) => (
                    <Input
                      key={i}
                      id={`suggestion-${i}`}
                      aria-label={`Suggested question ${i + 1}`}
                      value={text}
                      maxLength={60}
                      placeholder={["Do you have honey?", "Any offers today?"][i]}
                      onChange={(e) =>
                        set({
                          suggestions: form.suggestions.map((s, j) =>
                            j === i ? e.target.value : s,
                          ),
                        })
                      }
                    />
                  ))}
                </div>
                <FieldDescription>Customers can tap these instead of typing.</FieldDescription>
                {listErr("settings.suggestions") && (
                  <FieldError>{listErr("settings.suggestions")}</FieldError>
                )}
              </Field>
            </FieldGroup>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Allowed websites</CardTitle>
            <CardDescription>
              The chat appears only on these websites. One address per line, up to {MAX_DOMAINS}.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Field data-invalid={!!listErr("allowedDomains") || undefined}>
              <FieldLabel htmlFor="websites" className="sr-only">
                Allowed websites
              </FieldLabel>
              <Textarea
                id="websites"
                rows={3}
                value={websites}
                onChange={(e) => setWebsites(e.target.value)}
                placeholder={"https://your-shop.com\nhttps://www.your-shop.com"}
                spellCheck={false}
                className="font-mono text-sm"
                aria-invalid={!!listErr("allowedDomains") || undefined}
              />
              <FieldDescription>
                With and without www count as two addresses, so add both if you use both.
              </FieldDescription>
              {listErr("allowedDomains") && <FieldError>{listErr("allowedDomains")}</FieldError>}
            </Field>
          </CardContent>
        </Card>

        <Button type="submit" disabled={pending}>
          {pending && <Loader2 className="animate-spin" aria-hidden />} Save changes
        </Button>
      </form>

      <Preview form={form} language={previewLanguage} onLanguage={setPreviewLanguage} />
    </div>
  );
}

/** Built from the same parts as the real chat, so it shows exactly what customers get. */
function Preview({
  form,
  language,
  onLanguage,
}: {
  form: WidgetSettings;
  language: StoreLanguage;
  onLanguage: (language: StoreLanguage) => void;
}) {
  const color = isColor(form.color) ? form.color : DEFAULT_COLOR;
  return (
    <aside className="space-y-3 lg:sticky lg:top-20 lg:self-start" aria-label="Live preview">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-medium">Live preview</h2>
        <div className="flex gap-1" role="group" aria-label="Preview language">
          {(["en", "bn"] as const).map((lang) => (
            <Button
              key={lang}
              type="button"
              size="sm"
              variant={lang === language ? "secondary" : "ghost"}
              aria-pressed={lang === language}
              onClick={() => onLanguage(lang)}
            >
              {lang === "en" ? "English" : "বাংলা"}
            </Button>
          ))}
        </div>
      </div>
      <div inert className="space-y-4 rounded-xl border bg-muted/50 p-4">
        <ChatFrame
          color={color}
          botName={form.botName || "Assistant"}
          language={language}
          onClose={() => {}}
          className="h-[440px] overflow-hidden rounded-2xl shadow-lg"
          footer={<Composer value="" language={language} />}
        >
          <Welcome text={form.welcome[language]}>
            <ReplyChips
              items={[...new Set(form.suggestions.map((s) => s.trim()).filter(Boolean))]}
            />
          </Welcome>
        </ChatFrame>
        <div
          className={cn("flex", form.position === "right" ? "justify-end" : "justify-start")}
          style={brandStyle(color)}
        >
          <span className="flex size-14 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg">
            <MessageCircle className="size-7" aria-hidden />
          </span>
        </div>
      </div>
    </aside>
  );
}
