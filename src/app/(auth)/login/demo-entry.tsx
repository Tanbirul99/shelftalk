"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowRight, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field";
import { authClient } from "@/lib/auth-client";

/** Replaces the login form on a public demo: one click, no password. */
export function DemoEntry() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function open() {
    setPending(true);
    setError(null);
    const { error } = await authClient.$fetch("/sign-in/demo", { method: "POST" });
    if (error) {
      setPending(false);
      setError(
        error.status === 429
          ? "Too many visitors right now. Please try again in a moment."
          : "The demo dashboard couldn't be opened. Please try again.",
      );
      return;
    }
    router.push("/app");
    router.refresh();
  }

  return (
    <div className="space-y-4">
      <Button size="lg" className="w-full" disabled={pending} onClick={open}>
        {pending ? <Loader2 className="animate-spin" aria-hidden /> : <ArrowRight aria-hidden />}
        Open the demo dashboard
      </Button>
      {error && <FieldError role="alert">{error}</FieldError>}
      <p className="text-center text-sm text-muted-foreground">
        No account needed. You can look at everything and chat in the Playground; changes are
        switched off.
      </p>
    </div>
  );
}
