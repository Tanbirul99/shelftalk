import Link from "next/link";
import { Calculator, Languages, ShieldCheck } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { isDemoMode } from "@/server/demo-mode";

const FEATURES = [
  {
    icon: Calculator,
    title: "Data decides, AI talks",
    text: "Prices, stock, offers, totals and delivery charges are calculated by code from the store's database, never guessed by the AI.",
  },
  {
    icon: Languages,
    title: "Built for Bangladeshi stores",
    text: "Understands English, Bangla and Banglish, district-based delivery charges and cash on delivery.",
  },
  {
    icon: ShieldCheck,
    title: "Explainable and safe",
    text: "Every answer comes with a trace of how it was produced, and invented numbers are blocked.",
  },
];

export default function HomePage() {
  const demo = isDemoMode();
  return (
    <div className="flex min-h-svh flex-col">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-6 py-5">
        <Logo />
        <nav className="flex items-center gap-2">
          {demo ? (
            <Button asChild>
              <Link href="/login">Open the dashboard</Link>
            </Button>
          ) : (
            <>
              <Button asChild variant="ghost">
                <Link href="/login">Log in</Link>
              </Button>
              <Button asChild>
                <Link href="/register">Get started</Link>
              </Button>
            </>
          )}
        </nav>
      </header>

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center px-6 py-16">
        <p className="mb-4 text-sm font-medium text-primary">
          AI customer support for online stores
        </p>
        <h1 className="max-w-3xl text-4xl font-semibold tracking-tight text-balance sm:text-5xl">
          The shopping assistant that never invents a price.
        </h1>
        <p className="mt-6 max-w-2xl text-lg text-pretty text-muted-foreground">
          ShelfTalk answers “Do you have 1kg honey? How much for 3? Delivery to Rangpur?” instantly
          and correctly, from your real catalog, offers and delivery zones.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Button asChild size="lg">
            {/* A full page load, like any other website: the demo adds the widget script. */}
            <a href="/demo">Try the demo shop</a>
          </Button>
          <Button asChild size="lg" variant="outline">
            {demo ? (
              <Link href="/login">See the owner&apos;s dashboard</Link>
            ) : (
              <Link href="/register">Create a store</Link>
            )}
          </Button>
        </div>

        <ul className="mt-16 grid gap-6 sm:grid-cols-3">
          {FEATURES.map(({ icon: Icon, title, text }) => (
            <li key={title} className="rounded-xl border p-5">
              <Icon className="mb-3 size-5 text-primary" aria-hidden />
              <h2 className="font-medium">{title}</h2>
              <p className="mt-1 text-sm text-muted-foreground">{text}</p>
            </li>
          ))}
        </ul>
      </main>

      <footer className="mx-auto w-full max-w-6xl px-6 py-6 text-xs text-muted-foreground">
        Portfolio project · Demo store data is fictional.
      </footer>
    </div>
  );
}
