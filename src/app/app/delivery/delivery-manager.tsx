"use client";

import { useMemo, useState, useTransition, type FormEvent } from "react";
import { Banknote, Loader2, MapPin, Pencil, Plus, Star, Trash2, Truck } from "lucide-react";
import { toast } from "sonner";
import { formatDeliveryDays, quoteDelivery, type ZoneRule } from "@/core/delivery/quote";
import { districtsByDivision, getDistrict, normalizePlace } from "@/core/districts";
import { formatMoney } from "@/core/money/format";
import { ConfirmDelete } from "@/components/dashboard/confirm-delete";
import { EmptyState } from "@/components/dashboard/empty-state";
import { inputToMinor, minorToInput, MoneyInput } from "@/components/forms/money-input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Switch } from "@/components/ui/switch";
import { applyPresetAction, createZoneAction, deleteZoneAction, updateZoneAction } from "./actions";

export function DeliveryManager({ zones }: { zones: ZoneRule[] }) {
  const [editing, setEditing] = useState<ZoneRule | "new" | null>(null);
  const [pending, startTransition] = useTransition();
  const listed = new Set(zones.flatMap((z) => z.districts));
  const hasDefault = zones.some((z) => z.isDefault);

  if (zones.length === 0) {
    return (
      <>
        <EmptyState
          icon={Truck}
          title="No delivery zones yet"
          description="Set delivery charges by district so the assistant can answer “How much to Rangpur?” exactly."
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Button
                disabled={pending}
                onClick={() =>
                  startTransition(async () => {
                    const result = await applyPresetAction();
                    if (result.ok)
                      toast.success("Added Inside Dhaka, Dhaka Suburbs and Outside Dhaka");
                    else toast.error(result.error);
                  })
                }
              >
                {pending && <Loader2 className="animate-spin" aria-hidden />}
                Use Bangladesh preset
              </Button>
              <Button variant="outline" onClick={() => setEditing("new")}>
                <Plus aria-hidden /> Create a zone
              </Button>
            </div>
          }
        />
        <ZoneSheet zone={editing} zones={zones} onClose={() => setEditing(null)} />
      </>
    );
  }

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <div className="flex items-center justify-between text-sm">
          <span className="text-muted-foreground">
            {listed.size} of 64 districts listed
            {hasDefault ? "; the rest use the default zone" : ""}
          </span>
          <Button onClick={() => setEditing("new")}>
            <Plus aria-hidden /> Add zone
          </Button>
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-muted" aria-hidden>
          <div
            className="h-full bg-primary"
            style={{ width: hasDefault ? "100%" : `${(listed.size / 64) * 100}%` }}
          />
        </div>
        {!hasDefault && (
          <p className="text-xs text-warning">
            No default zone: the assistant will say you don&apos;t deliver to the {64 - listed.size}{" "}
            unlisted districts.
          </p>
        )}
      </div>

      <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {zones.map((zone) => (
          <li key={zone.id}>
            <Card className="h-full">
              <CardHeader>
                <div className="flex items-start justify-between gap-2">
                  <CardTitle className="text-base">{zone.name}</CardTitle>
                  {zone.isDefault && (
                    <Badge variant="secondary" className="gap-1">
                      <Star className="size-3" aria-hidden /> Default
                    </Badge>
                  )}
                </div>
                <CardDescription>
                  {zone.isDefault && zone.districts.length === 0
                    ? "All districts not listed in another zone"
                    : zone.districts.map((d) => getDistrict(d)?.en ?? d).join(", ")}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                <p className="text-2xl font-semibold tabular-nums">
                  {formatMoney(zone.chargeMinor)}
                </p>
                <ul className="space-y-1 text-muted-foreground">
                  <li className="flex items-center gap-2">
                    <Truck className="size-3.5" aria-hidden />{" "}
                    {formatDeliveryDays(zone.minDays, zone.maxDays)}
                  </li>
                  <li className="flex items-center gap-2">
                    <Banknote className="size-3.5" aria-hidden />{" "}
                    {zone.cod ? "Cash on delivery" : "Advance payment only"}
                  </li>
                  {zone.freeAboveMinor !== null && (
                    <li>Free delivery from {formatMoney(zone.freeAboveMinor)}</li>
                  )}
                </ul>
                <div className="flex justify-end gap-1 pt-2">
                  <Button variant="ghost" size="sm" onClick={() => setEditing(zone)}>
                    <Pencil aria-hidden /> Edit
                  </Button>
                  <ConfirmDelete
                    trigger={
                      <Button variant="ghost" size="sm" className="text-destructive">
                        <Trash2 aria-hidden /> Delete
                      </Button>
                    }
                    title={`Delete "${zone.name}"?`}
                    description="The assistant will stop quoting this zone's charge."
                    onConfirm={() => deleteZoneAction(zone.id)}
                  />
                </div>
              </CardContent>
            </Card>
          </li>
        ))}
      </ul>

      <QuickTest zones={zones} />
      <ZoneSheet zone={editing} zones={zones} onClose={() => setEditing(null)} />
    </div>
  );
}

function QuickTest({ zones }: { zones: ZoneRule[] }) {
  const [place, setPlace] = useState("Rangpur");
  const [amount, setAmount] = useState("1500");
  const subtotal = inputToMinor(amount);
  const quote = place.trim()
    ? quoteDelivery({
        place,
        zones,
        subtotalMinor: subtotal !== null && !Number.isNaN(subtotal) ? subtotal : undefined,
      })
    : null;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Quick test</CardTitle>
        <CardDescription>
          Type a district the way a customer would (English, Bangla or Banglish).
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4 sm:flex-row sm:items-end">
        <Field className="sm:w-56">
          <FieldLabel htmlFor="test-place">District</FieldLabel>
          <Input
            id="test-place"
            value={place}
            onChange={(e) => setPlace(e.target.value)}
            placeholder="Chittagong, কুমিল্লা…"
          />
        </Field>
        <Field className="sm:w-40">
          <FieldLabel htmlFor="test-amount">Order amount</FieldLabel>
          <MoneyInput id="test-amount" value={amount} onChange={setAmount} />
        </Field>
        <div className="min-h-9 flex-1 rounded-lg bg-muted/60 px-3 py-2 text-sm" aria-live="polite">
          {!quote ? null : quote.ok ? (
            <p>
              <MapPin className="mr-1 inline size-3.5" aria-hidden />
              <strong>{quote.district.en}</strong> ({quote.district.bn}) → {quote.zone.name}
              {quote.viaDefaultZone && " (default)"}:{" "}
              <strong className="tabular-nums">
                {quote.free ? "Free" : formatMoney(quote.chargeMinor)}
              </strong>
              , {formatDeliveryDays(quote.minDays, quote.maxDays)}
              {quote.freeDeliveryGapMinor !== null && (
                <span className="text-muted-foreground">
                  {" "}
                  · {formatMoney(quote.freeDeliveryGapMinor)} more for free delivery
                </span>
              )}
            </p>
          ) : quote.reason === "UNKNOWN_DISTRICT" ? (
            <p className="text-muted-foreground">Not a district we recognise.</p>
          ) : (
            <p className="text-warning">{quote.district.en} isn&apos;t covered by any zone.</p>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

function ZoneSheet({
  zone,
  zones,
  onClose,
}: {
  zone: ZoneRule | "new" | null;
  zones: ZoneRule[];
  onClose: () => void;
}) {
  return (
    <Sheet open={zone !== null} onOpenChange={(open) => !open && onClose()}>
      <SheetContent className="overflow-y-auto data-[side=right]:w-full data-[side=right]:sm:max-w-lg">
        {zone !== null && (
          <ZoneForm
            key={zone === "new" ? "new" : zone.id}
            zone={zone === "new" ? null : zone}
            zones={zones}
            onDone={onClose}
          />
        )}
      </SheetContent>
    </Sheet>
  );
}

function ZoneForm({
  zone,
  zones,
  onDone,
}: {
  zone: ZoneRule | null;
  zones: ZoneRule[];
  onDone: () => void;
}) {
  const [pending, startTransition] = useTransition();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [name, setName] = useState(zone?.name ?? "");
  const [districts, setDistricts] = useState<string[]>(zone?.districts ? [...zone.districts] : []);
  const [charge, setCharge] = useState(minorToInput(zone?.chargeMinor));
  const [freeAbove, setFreeAbove] = useState(minorToInput(zone?.freeAboveMinor));
  const [minDays, setMinDays] = useState(String(zone?.minDays ?? 1));
  const [maxDays, setMaxDays] = useState(String(zone?.maxDays ?? 3));
  const [cod, setCod] = useState(zone?.cod ?? true);
  const [isDefault, setIsDefault] = useState(zone?.isDefault ?? !zones.some((z) => z.isDefault));
  const [search, setSearch] = useState("");

  /** District code → name of the other zone that already has it. */
  const takenBy = useMemo(() => {
    const map = new Map<string, string>();
    for (const z of zones) if (z.id !== zone?.id) for (const d of z.districts) map.set(d, z.name);
    return map;
  }, [zones, zone?.id]);

  const query = normalizePlace(search);
  const groups = districtsByDivision()
    .map((g) => ({
      ...g,
      districts: g.districts.filter(
        (d) => !query || [d.en, d.bn, ...d.aliases].some((n) => normalizePlace(n).includes(query)),
      ),
    }))
    .filter((g) => g.districts.length > 0);

  const toggle = (code: string, on: boolean) =>
    setDistricts((list) => (on ? [...list, code] : list.filter((c) => c !== code)));

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    const toInt = (v: string) => (/^\d+$/.test(v.trim()) ? Number(v) : Number.NaN);
    const payload = {
      name,
      districts,
      chargeMinor: inputToMinor(charge) ?? Number.NaN,
      freeAboveMinor: inputToMinor(freeAbove),
      minDays: toInt(minDays),
      maxDays: toInt(maxDays),
      cod,
      isDefault,
    };
    startTransition(async () => {
      const result = zone
        ? await updateZoneAction(zone.id, payload)
        : await createZoneAction(payload);
      if (result.ok) {
        toast.success(zone ? "Zone saved" : "Zone added");
        onDone();
      } else {
        setErrors(result.fieldErrors ?? {});
        toast.error(result.error);
      }
    });
  }

  return (
    <form onSubmit={onSubmit} noValidate className="flex h-full flex-col">
      <SheetHeader>
        <SheetTitle>{zone ? `Edit ${zone.name}` : "New delivery zone"}</SheetTitle>
        <SheetDescription>One charge and delivery time for a group of districts.</SheetDescription>
      </SheetHeader>
      <div className="flex-1 space-y-5 px-4">
        <FieldGroup>
          <Field data-invalid={!!errors.name || undefined}>
            <FieldLabel htmlFor="zone-name">Zone name</FieldLabel>
            <Input
              id="zone-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Inside Dhaka"
            />
            {errors.name && <FieldError>{errors.name}</FieldError>}
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field data-invalid={!!errors.chargeMinor || undefined}>
              <FieldLabel htmlFor="zone-charge">Delivery charge</FieldLabel>
              <MoneyInput id="zone-charge" value={charge} onChange={setCharge} placeholder="70" />
              {errors.chargeMinor && <FieldError>Enter a valid amount</FieldError>}
            </Field>
            <Field>
              <FieldLabel htmlFor="zone-free">Free from (optional)</FieldLabel>
              <MoneyInput
                id="zone-free"
                value={freeAbove}
                onChange={setFreeAbove}
                placeholder="3000"
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="zone-min">Min days</FieldLabel>
              <Input
                id="zone-min"
                value={minDays}
                onChange={(e) => setMinDays(e.target.value)}
                inputMode="numeric"
              />
            </Field>
            <Field data-invalid={!!errors.maxDays || undefined}>
              <FieldLabel htmlFor="zone-max">Max days</FieldLabel>
              <Input
                id="zone-max"
                value={maxDays}
                onChange={(e) => setMaxDays(e.target.value)}
                inputMode="numeric"
              />
              {errors.maxDays && <FieldError>{errors.maxDays}</FieldError>}
            </Field>
          </div>
          <Field orientation="horizontal">
            <Switch id="zone-cod" checked={cod} onCheckedChange={setCod} />
            <FieldLabel htmlFor="zone-cod">Cash on delivery available</FieldLabel>
          </Field>
          <Field orientation="horizontal">
            <Switch id="zone-default" checked={isDefault} onCheckedChange={setIsDefault} />
            <div>
              <FieldLabel htmlFor="zone-default">Default zone</FieldLabel>
              <FieldDescription>
                Used for every district not listed in another zone.
              </FieldDescription>
            </div>
          </Field>
        </FieldGroup>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium">
              Districts{" "}
              <span className="text-muted-foreground tabular-nums">({districts.length})</span>
            </p>
            {districts.length > 0 && (
              <Button type="button" variant="link" size="sm" onClick={() => setDistricts([])}>
                Clear
              </Button>
            )}
          </div>
          {errors.districts && <FieldError>{errors.districts}</FieldError>}
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search: Comilla, কুমিল্লা…"
            aria-label="Search districts"
          />
          <div className="max-h-80 space-y-3 overflow-y-auto rounded-lg border p-3">
            {groups.map((g) => (
              <fieldset key={g.division.code}>
                <legend className="mb-1 text-xs font-medium text-muted-foreground">
                  {g.division.en} · {g.division.bn}
                </legend>
                <div className="grid grid-cols-2 gap-x-3 gap-y-1">
                  {g.districts.map((d) => {
                    const other = takenBy.get(d.code);
                    return (
                      <label
                        key={d.code}
                        className="flex items-center gap-2 text-sm aria-disabled:opacity-50"
                        aria-disabled={!!other || undefined}
                        title={other ? `In "${other}"` : undefined}
                      >
                        <Checkbox
                          aria-label={`${d.en} (${d.bn})`}
                          checked={districts.includes(d.code)}
                          disabled={!!other}
                          onCheckedChange={(on) => toggle(d.code, on === true)}
                        />
                        <span>
                          {d.en} <span className="text-muted-foreground">{d.bn}</span>
                        </span>
                      </label>
                    );
                  })}
                </div>
              </fieldset>
            ))}
            {groups.length === 0 && (
              <p className="text-sm text-muted-foreground">No district matches.</p>
            )}
          </div>
          <p className="text-xs text-muted-foreground">
            Greyed-out districts already belong to another zone.
          </p>
        </div>
      </div>
      <SheetFooter>
        <Button type="submit" disabled={pending}>
          {pending && <Loader2 className="animate-spin" aria-hidden />}
          {zone ? "Save zone" : "Add zone"}
        </Button>
      </SheetFooter>
    </form>
  );
}
