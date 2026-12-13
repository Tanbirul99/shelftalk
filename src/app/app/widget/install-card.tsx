"use client";

import { useState } from "react";
import { Check, Copy, ExternalLink } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

const GUIDES: { id: string; label: string; steps: string[] }[] = [
  {
    id: "html",
    label: "Any website",
    steps: [
      "Open the HTML template that all your pages share.",
      "Paste the line just before </body> and publish.",
    ],
  },
  {
    id: "wordpress",
    label: "WordPress",
    steps: [
      "Install a plugin that adds code to the footer, such as WPCode.",
      "Paste the line into its Footer box and save.",
      "If you use a caching plugin, clear its cache.",
    ],
  },
  {
    id: "shopify",
    label: "Shopify",
    steps: [
      "Go to Online Store → Themes → ⋯ → Edit code.",
      "Open layout/theme.liquid, paste the line just before </body> and save.",
    ],
  },
];

export function InstallCard({
  origin,
  publicKey,
  hasWebsite,
}: {
  origin: string;
  publicKey: string;
  hasWebsite: boolean;
}) {
  const [copied, setCopied] = useState(false);
  const snippet = `<script src="${origin}/widget.js" data-key="${publicKey}" async></script>`;

  async function copy() {
    try {
      await navigator.clipboard.writeText(snippet);
      setCopied(true);
      setTimeout(() => setCopied(false), 2_000);
    } catch {
      toast.error("Couldn't copy. Select the line and copy it yourself.");
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Add it to your website</CardTitle>
        <CardDescription>
          {hasWebsite
            ? "Paste this one line into your website. Changes you save above appear there within a minute."
            : "First add your website under Allowed websites above. Then paste this one line into it."}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-start">
          <pre
            className="min-w-0 flex-1 overflow-x-auto rounded-lg border bg-muted p-3 font-mono text-xs [overflow-wrap:anywhere] whitespace-pre-wrap"
            aria-label="Install code"
          >
            {snippet}
          </pre>
          <Button type="button" onClick={copy}>
            {copied ? <Check aria-hidden /> : <Copy aria-hidden />}
            <span aria-live="polite">{copied ? "Copied" : "Copy code"}</span>
          </Button>
        </div>
        <Tabs defaultValue="html">
          <TabsList aria-label="Guides">
            {GUIDES.map((g) => (
              <TabsTrigger key={g.id} value={g.id}>
                {g.label}
              </TabsTrigger>
            ))}
          </TabsList>
          {GUIDES.map((g) => (
            <TabsContent key={g.id} value={g.id}>
              <ol className="list-decimal space-y-1 pl-5 text-sm text-muted-foreground">
                {g.steps.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ol>
            </TabsContent>
          ))}
        </Tabs>
        <Button asChild variant="outline" size="sm">
          <a href={`/embed/${publicKey}`} target="_blank" rel="noopener">
            <ExternalLink aria-hidden /> Try the saved chat in a new tab
          </a>
        </Button>
      </CardContent>
    </Card>
  );
}
