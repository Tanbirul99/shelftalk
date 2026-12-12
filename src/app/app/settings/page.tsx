import type { Metadata } from "next";
import { PageHeader } from "@/components/dashboard/page-header";
import { getNavItem } from "@/components/dashboard/nav";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { requireStore } from "@/server/dal";

export const metadata: Metadata = { title: "Settings" };

const LANGUAGE_LABELS: Record<string, string> = { en: "English", bn: "বাংলা (Bangla)" };

function Row({ label, value, mono }: { label: string; value: string | null; mono?: boolean }) {
  return (
    <div className="grid gap-1 py-3 sm:grid-cols-3 sm:gap-4">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className={`text-sm sm:col-span-2 ${mono ? "font-mono" : ""}`}>
        {value || <span className="text-muted-foreground">Not set</span>}
      </dd>
    </div>
  );
}

export default async function SettingsPage() {
  const { user, store } = await requireStore();
  const nav = getNavItem("/app/settings");

  return (
    <div className="space-y-6">
      <PageHeader
        title={nav.title}
        description={nav.description}
        actions={<Badge variant="secondary">Editing arrives in Phase 2</Badge>}
      />
      <Card>
        <CardHeader>
          <CardTitle>Store profile</CardTitle>
          <CardDescription>Shown to customers when they ask to talk to a human.</CardDescription>
        </CardHeader>
        <CardContent>
          <dl className="divide-y">
            <Row label="Store name" value={store.name} />
            <Row label="Phone" value={store.phone} />
            <Row label="WhatsApp" value={store.whatsapp} />
            <Row
              label="Default language"
              value={LANGUAGE_LABELS[store.defaultLanguage] ?? store.defaultLanguage}
            />
            <Row label="Currency" value={store.currency} />
            <Row label="Public widget key" value={store.publicKey} mono />
          </dl>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Account</CardTitle>
        </CardHeader>
        <CardContent>
          <dl className="divide-y">
            <Row label="Name" value={user.name} />
            <Row label="Email" value={user.email} />
          </dl>
        </CardContent>
      </Card>
    </div>
  );
}
