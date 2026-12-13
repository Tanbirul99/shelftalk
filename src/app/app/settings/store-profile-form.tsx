"use client";

import { useState, useTransition, type FormEvent } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { StoreProfileFields } from "@/components/forms/store-profile-fields";
import { Button } from "@/components/ui/button";
import { FieldGroup } from "@/components/ui/field";
import type { CreateStoreData } from "@/core/store/schema";
import { saveStoreProfileAction } from "./actions";

export function StoreProfileForm({
  profile,
}: {
  profile: Record<keyof CreateStoreData, string | null>;
}) {
  const [pending, startTransition] = useTransition();
  const [errors, setErrors] = useState<Record<string, string>>({});

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const input = Object.fromEntries(new FormData(event.currentTarget));
    startTransition(async () => {
      const result = await saveStoreProfileAction(input);
      setErrors(result.ok ? {} : (result.fieldErrors ?? {}));
      if (result.ok) toast.success("Store profile saved");
      else toast.error(result.error);
    });
  }

  return (
    <form onSubmit={save} noValidate>
      <FieldGroup>
        <StoreProfileFields values={profile} errors={errors} />
        <Button type="submit" disabled={pending} className="w-fit">
          {pending && <Loader2 className="animate-spin" aria-hidden />}
          Save changes
        </Button>
      </FieldGroup>
    </form>
  );
}
