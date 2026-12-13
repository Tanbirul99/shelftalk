"use client";

import { useActionState } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { StoreProfileFields } from "@/components/forms/store-profile-fields";
import { FieldError, FieldGroup } from "@/components/ui/field";
import { createStore, type CreateStoreState } from "./actions";

const initialState: CreateStoreState = {};

export function OnboardingForm() {
  const [state, formAction, pending] = useActionState(createStore, initialState);
  const errors = state.fieldErrors ?? {};
  const values = state.values ?? {};

  return (
    <form action={formAction} noValidate>
      <FieldGroup>
        <StoreProfileFields values={values} errors={errors} autoFocus />

        {state.formError && <FieldError role="alert">{state.formError}</FieldError>}

        <Button type="submit" size="lg" disabled={pending} className="w-full sm:w-auto">
          {pending && <Loader2 className="animate-spin" aria-hidden />}
          {pending ? "Creating store…" : "Create store"}
        </Button>
      </FieldGroup>
    </form>
  );
}
