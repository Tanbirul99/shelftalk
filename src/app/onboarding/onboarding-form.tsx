"use client";

import { useActionState } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { createStore, type CreateStoreState } from "./actions";

const initialState: CreateStoreState = {};

export function OnboardingForm() {
  const [state, formAction, pending] = useActionState(createStore, initialState);
  const errors = state.fieldErrors ?? {};
  const values = state.values ?? {};

  return (
    <form action={formAction} noValidate>
      <FieldGroup>
        <Field data-invalid={!!errors.name || undefined}>
          <FieldLabel htmlFor="name">Store name</FieldLabel>
          <Input
            id="name"
            name="name"
            placeholder="e.g. Deshi Pantry"
            defaultValue={values.name}
            aria-invalid={!!errors.name || undefined}
            required
            autoFocus
          />
          {errors.name && <FieldError>{errors.name}</FieldError>}
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field data-invalid={!!errors.phone || undefined}>
            <FieldLabel htmlFor="phone">Phone (optional)</FieldLabel>
            <Input
              id="phone"
              name="phone"
              type="tel"
              placeholder="+8801XXXXXXXXX"
              defaultValue={values.phone}
              aria-invalid={!!errors.phone || undefined}
            />
            {errors.phone && <FieldError>{errors.phone}</FieldError>}
          </Field>
          <Field data-invalid={!!errors.whatsapp || undefined}>
            <FieldLabel htmlFor="whatsapp">WhatsApp (optional)</FieldLabel>
            <Input
              id="whatsapp"
              name="whatsapp"
              type="tel"
              placeholder="+8801XXXXXXXXX"
              defaultValue={values.whatsapp}
              aria-invalid={!!errors.whatsapp || undefined}
            />
            {errors.whatsapp && <FieldError>{errors.whatsapp}</FieldError>}
          </Field>
        </div>

        <FieldSet>
          <FieldLegend variant="label">Default reply language</FieldLegend>
          <FieldDescription>
            The assistant still replies in the customer&apos;s language.
          </FieldDescription>
          <div className="flex gap-3">
            {[
              { value: "en", label: "English" },
              { value: "bn", label: "বাংলা (Bangla)" },
            ].map((option) => (
              <label
                key={option.value}
                className="flex flex-1 cursor-pointer items-center gap-2 rounded-lg border p-3 text-sm has-checked:border-primary has-checked:bg-primary/5"
              >
                <input
                  type="radio"
                  name="defaultLanguage"
                  value={option.value}
                  defaultChecked={(values.defaultLanguage ?? "en") === option.value}
                  className="accent-primary"
                />
                {option.label}
              </label>
            ))}
          </div>
          {errors.defaultLanguage && <FieldError>{errors.defaultLanguage}</FieldError>}
        </FieldSet>

        {state.formError && <FieldError role="alert">{state.formError}</FieldError>}

        <Button type="submit" size="lg" disabled={pending} className="w-full sm:w-auto">
          {pending && <Loader2 className="animate-spin" aria-hidden />}
          {pending ? "Creating store…" : "Create store"}
        </Button>
      </FieldGroup>
    </form>
  );
}
