import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";

type Values = Partial<Record<"name" | "phone" | "whatsapp" | "defaultLanguage", string | null>>;

/** The store's name, contact numbers and language, shared by onboarding and Settings. */
export function StoreProfileFields({
  values,
  errors,
  autoFocus,
}: {
  values: Values;
  errors: { [field: string]: string | undefined };
  autoFocus?: boolean;
}) {
  return (
    <>
      <Field data-invalid={!!errors.name || undefined}>
        <FieldLabel htmlFor="name">Store name</FieldLabel>
        <Input
          id="name"
          name="name"
          placeholder="e.g. Deshi Pantry"
          defaultValue={values.name ?? ""}
          aria-invalid={!!errors.name || undefined}
          required
          autoFocus={autoFocus}
        />
        {errors.name && <FieldError>{errors.name}</FieldError>}
      </Field>

      <div className="grid gap-4 sm:grid-cols-2">
        {(
          [
            ["phone", "Phone (optional)"],
            ["whatsapp", "WhatsApp (optional)"],
          ] as const
        ).map(([name, label]) => (
          <Field key={name} data-invalid={!!errors[name] || undefined}>
            <FieldLabel htmlFor={name}>{label}</FieldLabel>
            <Input
              id={name}
              name={name}
              type="tel"
              placeholder="+8801XXXXXXXXX"
              defaultValue={values[name] ?? ""}
              aria-invalid={!!errors[name] || undefined}
            />
            {errors[name] && <FieldError>{errors[name]}</FieldError>}
          </Field>
        ))}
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
    </>
  );
}
