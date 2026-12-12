import Link from "next/link";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { nativeSelectClass } from "@/components/forms/native-select";
import { Input } from "@/components/ui/input";

/** Plain GET form: filters live in the URL, so they work without JS and can be shared. */
export function ProductFilters({
  categories,
  q,
  categoryId,
  status,
}: {
  categories: { id: string; name: string }[];
  q: string;
  categoryId?: string;
  status?: string;
}) {
  return (
    <form method="get" className="flex flex-wrap items-center gap-2" role="search">
      <div className="relative min-w-56 flex-1">
        <Search
          className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden
        />
        <Input
          name="q"
          defaultValue={q}
          placeholder="Search name, brand, alias or SKU"
          className="pl-8"
          aria-label="Search products"
        />
      </div>
      <select
        name="category"
        defaultValue={categoryId ?? ""}
        className={nativeSelectClass}
        aria-label="Category"
      >
        <option value="">All categories</option>
        <option value="none">Uncategorised</option>
        {categories.map((c) => (
          <option key={c.id} value={c.id}>
            {c.name}
          </option>
        ))}
      </select>
      <select
        name="status"
        defaultValue={status ?? ""}
        className={nativeSelectClass}
        aria-label="Status"
      >
        <option value="">Any status</option>
        <option value="ACTIVE">Active</option>
        <option value="DRAFT">Draft</option>
        <option value="ARCHIVED">Archived</option>
      </select>
      <Button type="submit" variant="secondary">
        Filter
      </Button>
      {(q || categoryId || status) && (
        <Button asChild variant="ghost">
          <Link href="/app/products">Clear</Link>
        </Button>
      )}
    </form>
  );
}
