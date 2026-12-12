"use client";

import { useState, useTransition, type FormEvent } from "react";
import { Check, Pencil, Plus, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { ConfirmDelete } from "@/components/dashboard/confirm-delete";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { createCategoryAction, deleteCategoryAction, renameCategoryAction } from "./actions";

type Category = { id: string; name: string; _count: { products: number } };

export function CategoriesPanel({ categories }: { categories: Category[] }) {
  const [pending, startTransition] = useTransition();
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);

  function add(event: FormEvent) {
    event.preventDefault();
    startTransition(async () => {
      const result = await createCategoryAction({ name });
      if (result.ok) {
        setName("");
        setError(null);
        toast.success("Category added");
      } else {
        setError(result.fieldErrors?.name ?? result.error);
      }
    });
  }

  return (
    <div className="max-w-xl space-y-4">
      <form onSubmit={add} className="flex gap-2">
        <Input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="New category, e.g. Honey"
          aria-label="New category name"
          aria-invalid={!!error || undefined}
          maxLength={60}
        />
        <Button type="submit" disabled={pending || !name.trim()}>
          <Plus aria-hidden /> Add
        </Button>
      </form>
      {error && (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      )}

      {categories.length === 0 ? (
        <p className="rounded-lg border border-dashed py-10 text-center text-sm text-muted-foreground">
          No categories yet. They group products and let one offer cover a whole category.
        </p>
      ) : (
        <ul className="divide-y rounded-xl border">
          {categories.map((c) => (
            <CategoryRow key={c.id} category={c} />
          ))}
        </ul>
      )}
    </div>
  );
}

function CategoryRow({ category }: { category: Category }) {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(category.name);
  const [pending, startTransition] = useTransition();

  const save = () =>
    startTransition(async () => {
      const result = await renameCategoryAction(category.id, { name });
      if (result.ok) {
        setEditing(false);
        toast.success("Renamed");
      } else toast.error(result.fieldErrors?.name ?? result.error);
    });

  return (
    <li className="flex items-center gap-2 px-4 py-2.5">
      {editing ? (
        <>
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            aria-label="Category name"
            className="h-7"
            autoFocus
            onKeyDown={(e) => {
              if (e.key === "Enter") save();
              if (e.key === "Escape") setEditing(false);
            }}
          />
          <Button
            size="icon-sm"
            variant="ghost"
            onClick={save}
            disabled={pending}
            aria-label="Save name"
          >
            <Check />
          </Button>
          <Button
            size="icon-sm"
            variant="ghost"
            onClick={() => setEditing(false)}
            aria-label="Cancel"
          >
            <X />
          </Button>
        </>
      ) : (
        <>
          <span className="flex-1 text-sm font-medium">{category.name}</span>
          <span className="text-xs text-muted-foreground tabular-nums">
            {category._count.products} product{category._count.products === 1 ? "" : "s"}
          </span>
          <Button
            size="icon-sm"
            variant="ghost"
            onClick={() => setEditing(true)}
            aria-label={`Rename ${category.name}`}
          >
            <Pencil />
          </Button>
          <ConfirmDelete
            trigger={
              <Button size="icon-sm" variant="ghost" aria-label={`Delete ${category.name}`}>
                <Trash2 />
              </Button>
            }
            title={`Delete "${category.name}"?`}
            description="Its products stay but become uncategorised. Offers that target this category are removed."
            onConfirm={() => deleteCategoryAction(category.id)}
          />
        </>
      )}
    </li>
  );
}
