"use client";

import { Loader2, Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { toast } from "@/components/ui/toast";
import { deleteCategory, saveCategory } from "@/lib/admin/actions";
import { slugify } from "@/lib/domain/format";
import type { Category } from "@/types/catalog";

const KINDS: Array<{ value: Category["kind"]; label: string }> = [
  { value: "cup", label: "Paper cup (cup illustration & diagram)" },
  { value: "plastic-cup", label: "Plastic cup (clear illustration)" },
  { value: "plate", label: "Plate (plate illustration & diagram)" },
  { value: "other", label: "Other" },
];

function CategoryForm({ initial, onDone }: { initial: Partial<Category>; onDone: () => void }) {
  const router = useRouter();
  const [v, setV] = useState({
    id: initial.id,
    name: initial.name ?? "",
    slug: initial.slug ?? "",
    description: initial.description ?? "",
    kind: initial.kind ?? "cup",
    sort_order: initial.sort_order ?? 0,
  });
  const [busy, setBusy] = useState(false);
  const idp = v.id ?? "new";

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const r = await saveCategory({ ...v, slug: v.slug || slugify(v.name), description: v.description || null });
    setBusy(false);
    if (!r.ok) return toast(r.error, { tone: "error" });
    toast("Category saved");
    onDone();
    router.refresh();
  };

  const remove = async () => {
    if (!v.id || !window.confirm(`Delete the category “${v.name}”?`)) return;
    const r = await deleteCategory(v.id);
    if (!r.ok) return toast(r.error, { tone: "error" });
    toast("Category deleted");
    router.refresh();
  };

  return (
    <form onSubmit={save} className="grid gap-4 sm:grid-cols-2">
      <Field label="Name" htmlFor={`c-name-${idp}`}>
        <Input
          id={`c-name-${idp}`}
          value={v.name}
          onChange={(e) => setV((s) => ({ ...s, name: e.target.value, slug: s.id ? s.slug : slugify(e.target.value) }))}
          required
        />
      </Field>
      <Field label="Web address" htmlFor={`c-slug-${idp}`} hint={`/products/${v.slug || "…"}`}>
        <Input id={`c-slug-${idp}`} value={v.slug} onChange={(e) => setV((s) => ({ ...s, slug: e.target.value }))} />
      </Field>
      <Field label="Type of product" htmlFor={`c-kind-${idp}`}>
        <Select id={`c-kind-${idp}`} value={v.kind} onChange={(e) => setV((s) => ({ ...s, kind: e.target.value as Category["kind"] }))}>
          {KINDS.map((k) => (
            <option key={k.value} value={k.value}>
              {k.label}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Order" htmlFor={`c-order-${idp}`} hint="Lower numbers come first">
        <Input id={`c-order-${idp}`} type="number" value={v.sort_order} onChange={(e) => setV((s) => ({ ...s, sort_order: Number(e.target.value) || 0 }))} />
      </Field>
      <Field label="Description" htmlFor={`c-desc-${idp}`} optional className="sm:col-span-2">
        <Textarea id={`c-desc-${idp}`} rows={2} value={v.description} onChange={(e) => setV((s) => ({ ...s, description: e.target.value }))} />
      </Field>
      <div className="flex gap-2 sm:col-span-2">
        <Button type="submit" size="sm" disabled={busy}>
          {busy && <Loader2 className="size-4 animate-spin" aria-hidden />} Save
        </Button>
        {v.id && (
          <Button variant="ghost" size="sm" onClick={remove} className="text-danger">
            <Trash2 className="size-4" aria-hidden /> Delete
          </Button>
        )}
      </div>
    </form>
  );
}

export function CategoryManager({ categories, counts }: { categories: Category[]; counts: Record<string, number> }) {
  const [adding, setAdding] = useState(false);
  return (
    <div className="space-y-4">
      {categories.map((c) => (
        <details key={c.id} className="rounded-card border border-line bg-card p-5">
          <summary className="flex cursor-pointer items-center justify-between gap-3">
            <span className="font-display text-xl">{c.name}</span>
            <span className="text-sm text-ink-muted tnum">{counts[c.id] ?? 0} products</span>
          </summary>
          <div className="mt-5">
            <CategoryForm initial={c} onDone={() => undefined} />
          </div>
        </details>
      ))}
      {adding ? (
        <div className="rounded-card border border-forest bg-card p-5">
          <h2 className="mb-4 font-display text-xl">New category</h2>
          <CategoryForm initial={{ sort_order: categories.length + 1 }} onDone={() => setAdding(false)} />
        </div>
      ) : (
        <Button variant="outline" onClick={() => setAdding(true)}>
          <Plus className="size-4" aria-hidden /> Add category
        </Button>
      )}
    </div>
  );
}
