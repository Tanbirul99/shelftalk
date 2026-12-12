import Link from "next/link";
import { Calculator, MessageCircleQuestion, ShieldCheck } from "lucide-react";
import { Logo } from "@/components/brand/logo";

const points = [
  {
    icon: Calculator,
    title: "Exact prices, every time",
    text: "Totals, offers and delivery charges are calculated by code from your store data.",
  },
  {
    icon: MessageCircleQuestion,
    title: "Answers in your customers' language",
    text: "English, Bangla and Banglish questions about stock, price and delivery.",
  },
  {
    icon: ShieldCheck,
    title: "Explainable",
    text: "See why the assistant gave each answer, step by step.",
  },
];

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-svh lg:grid-cols-2">
      <aside className="hidden flex-col justify-between bg-muted p-10 lg:flex">
        <Link href="/" aria-label="ShelfTalk home">
          <Logo />
        </Link>
        <div className="max-w-md space-y-8">
          <h2 className="text-2xl font-semibold tracking-tight">
            The shopping assistant that never invents a price.
          </h2>
          <ul className="space-y-6">
            {points.map(({ icon: Icon, title, text }) => (
              <li key={title} className="flex gap-3">
                <Icon className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
                <div>
                  <p className="font-medium">{title}</p>
                  <p className="text-sm text-muted-foreground">{text}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
        <p className="text-xs text-muted-foreground">Portfolio project · Demo data is fictional.</p>
      </aside>
      <main className="flex items-center justify-center p-6">
        <div className="w-full max-w-sm">
          <Link href="/" className="mb-8 inline-block lg:hidden" aria-label="ShelfTalk home">
            <Logo />
          </Link>
          {children}
        </div>
      </main>
    </div>
  );
}
