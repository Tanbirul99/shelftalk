import type { Metadata } from "next";
import { PageHeader } from "@/components/dashboard/page-header";
import { getNavItem } from "@/components/dashboard/nav";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { requireStore } from "@/server/dal";
import { StoreProfileForm } from "./store-profile-form";

export const metadata: Metadata = { title: "Settings" };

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
      <PageHeader title={nav.title} description={nav.description} />
      <Card>
        <CardHeader>
          <CardTitle>Store profile</CardTitle>
          <CardDescription>Customers see the numbers when they ask for a person.</CardDescription>
        </CardHeader>
        <CardContent>
          <StoreProfileForm
            profile={{
              name: store.name,
              phone: store.phone,
              whatsapp: store.whatsapp,
              defaultLanguage: store.defaultLanguage,
            }}
          />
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
            <Row label="Currency" value={store.currency} />
            <Row label="Public widget key" value={store.publicKey} mono />
          </dl>
        </CardContent>
      </Card>
    </div>
  );
}
