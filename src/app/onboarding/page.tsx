import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Logo } from "@/components/brand/logo";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { requireUser, getAccount } from "@/server/dal";
import { OnboardingForm } from "./onboarding-form";

export const metadata: Metadata = { title: "Set up your store" };

export default function OnboardingPage() {
  return (
    <main className="flex min-h-svh items-center justify-center bg-muted p-6">
      <div className="w-full max-w-lg space-y-6">
        <Logo />
        <Card>
          <CardHeader>
            <CardTitle className="text-xl">Set up your store</CardTitle>
            <CardDescription>
              Tell us the basics. Customers see your phone and WhatsApp when they ask for a human.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Suspense fallback={<FormSkeleton />}>
              <OnboardingGate />
            </Suspense>
          </CardContent>
        </Card>
      </div>
    </main>
  );
}

/** Reads the session, so it streams inside the Suspense boundary. */
async function OnboardingGate() {
  await requireUser();
  const account = await getAccount();
  if (account?.store) {
    redirect("/app");
  }
  return <OnboardingForm />;
}

function FormSkeleton() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Loading">
      <Skeleton className="h-9 w-full" />
      <Skeleton className="h-9 w-full" />
      <Skeleton className="h-9 w-full" />
      <Skeleton className="h-9 w-32" />
    </div>
  );
}
