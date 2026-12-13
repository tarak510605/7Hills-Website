"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { AlertTriangle, ArrowLeft, ExternalLink, Eye, EyeOff, Loader2, Plus, Save, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { Controller, useFieldArray, useForm, useWatch, type FieldErrors } from "react-hook-form";
import { ProductDetailView } from "@/components/product/product-detail";
import { Button } from "@/components/ui/button";
import { describedBy, Field, Input, Select, Textarea } from "@/components/ui/field";
import { toast } from "@/components/ui/toast";
import { saveProduct } from "@/lib/admin/actions";
import { formatINR, isValidMoney, mlToOz, slugify } from "@/lib/domain/format";
import { PRICE_UNIT_LABEL, QTY_UNIT_LABEL } from "@/lib/domain/price";
import { formToPreview } from "@/lib/domain/product-form";
import { productFormSchema, toNullableMoney, toNullableNumber, type ProductFormOutput, type ProductFormValues } from "@/lib/domain/product-schema";
import { PRINT_LABEL, TEMP_LABEL, USAGE_LABEL, WALL_LABEL } from "@/lib/domain/specs";
import { PRICE_UNITS, PRINT_TYPES, QTY_UNITS, TEMPERATURES, USAGE_TAGS, WALL_TYPES, type Category } from "@/types/catalog";
import { ImageManager } from "./image-manager";
import { Panel } from "./ui";

function errorAt(errors: FieldErrors<ProductFormValues>, path: string): string | undefined {
  let cur: unknown = errors;
  for (const k of path.split(".")) cur = cur && typeof cur === "object" ? (cur as Record<string, unknown>)[k] : undefined;
  const m = cur && typeof cur === "object" ? (cur as { message?: unknown }).message : undefined;
  return typeof m === "string" ? m : undefined;
}

export function ProductEditor({
  initial,
  categories,
  isNew,
  suggestions,
  hideAllPrices,
}: {
  initial: ProductFormValues;
  categories: Category[];
  isNew: boolean;
  suggestions: { materials: string[]; colors: string[] };
  hideAllPrices: boolean;
}) {
  const router = useRouter();
  const [preview, setPreview] = useState(false);
  const [slugTouched, setSlugTouched] = useState(!isNew);

  const form = useForm<ProductFormValues, unknown, ProductFormOutput>({
    resolver: zodResolver(productFormSchema),
    defaultValues: initial,
    mode: "onBlur",
  });
  const { register, control, handleSubmit, formState, setValue, setError, reset } = form;
  const { errors, isDirty, isSubmitting } = formState;
  const specs = useFieldArray({ control, name: "specs" });
  const slabs = useFieldArray({ control, name: "slabs" });
  const values = useWatch({ control }) as Partial<ProductFormValues>;
  // How this product's price will read on the site, from what's typed so far.
  const unitLabel = PRICE_UNIT_LABEL[values.price_unit ?? "per_1000"];
  const typedPrice = values.price != null ? String(values.price) : "";
  const pricePreview = isValidMoney(typedPrice) ? `${formatINR(typedPrice)} ${unitLabel}` : null;

  const category = categories.find((c) => c.id === values.category_id) ?? categories[0];
  const isPlate = category?.kind === "plate";
  const e = (path: string) => errorAt(errors, path);
  const num = { setValueAs: toNullableNumber };

  // Warn before leaving with unsaved changes (browser navigation and in-app links).
  useEffect(() => {
    if (!isDirty) return;
    const beforeUnload = (ev: BeforeUnloadEvent) => {
      ev.preventDefault();
    };
    const onClick = (ev: MouseEvent) => {
      const a = (ev.target as HTMLElement | null)?.closest("a");
      if (!a || a.target === "_blank" || ev.defaultPrevented || ev.metaKey || ev.ctrlKey) return;
      if (!window.confirm("You have unsaved changes. Leave without saving?")) {
        ev.preventDefault();
        ev.stopPropagation();
      }
    };
    window.addEventListener("beforeunload", beforeUnload);
    document.addEventListener("click", onClick, true);
    return () => {
      window.removeEventListener("beforeunload", beforeUnload);
      document.removeEventListener("click", onClick, true);
    };
  }, [isDirty]);

  const onSave = handleSubmit(
    async (data) => {
      const r = await saveProduct(data);
      if (!r.ok) {
        for (const [path, message] of Object.entries(r.fieldErrors ?? {})) setError(path as keyof ProductFormValues, { message });
        toast(r.error, { tone: "error" });
        return;
      }
      reset(data as ProductFormValues);
      toast(data.is_published ? "Saved. The website updates within a few seconds." : "Saved (hidden from the website).");
      if (isNew) router.replace(`/admin/products/${r.data.id}`);
      router.refresh();
    },
    () => toast("Please fix the highlighted fields.", { tone: "error" }),
  );

  // Ctrl/Cmd + S saves.
  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => {
      if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === "s") {
        ev.preventDefault();
        void onSave();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onSave]);

  const previewProduct = useMemo(() => (category ? formToPreview(values, category) : null), [values, category]);
  const autoTitle = values.name || "Product name";
  const autoDescription = (values.short_description || `${values.name ?? ""}: bulk supply from 7 Hills Paper Products.`).slice(0, 160);

  return (
    <form onSubmit={onSave} noValidate className="pb-28">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link href="/admin/products" className="inline-flex size-10 items-center justify-center rounded-full hover:bg-paper-deep" aria-label="Back to products">
            <ArrowLeft className="size-5" aria-hidden />
          </Link>
          <h1 className="font-display text-2xl sm:text-3xl">{isNew ? "New product" : values.name || "Edit product"}</h1>
        </div>
        <div className="flex gap-2">
          {!isNew && initial.is_published && category && (
            <a href={`/products/${category.slug}/${initial.slug}`} target="_blank" className="inline-flex h-10 items-center gap-1.5 rounded-control px-3 text-sm font-semibold text-forest hover:bg-paper-deep">
              View live <ExternalLink className="size-4" aria-hidden />
            </a>
          )}
          <Button variant="outline" size="sm" onClick={() => setPreview((p) => !p)} aria-pressed={preview}>
            {preview ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />} {preview ? "Hide preview" : "Live preview"}
          </Button>
        </div>
      </div>

      {values.is_sample && (
        <div className="mb-6 flex gap-3 rounded-card border border-dashed border-hill-ink/60 bg-warning-soft p-4 text-sm">
          <AlertTriangle className="size-5 shrink-0 text-hill-ink" aria-hidden />
          <p>
            <strong>This is a SAMPLE product</strong> with made-up specs and prices. Replace them with your real details, then switch off “Sample product” at
            the bottom before publishing.
          </p>
        </div>
      )}

      <div className={preview ? "grid gap-6 2xl:grid-cols-2" : ""}>
        <div className="space-y-6">
          <Panel title="Basics">
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label="Product name" htmlFor="name" error={e("name")} className="sm:col-span-2">
                <Input
                  id="name"
                  {...describedBy("name", e("name"))}
                  {...register("name", {
                    onChange: (ev: React.ChangeEvent<HTMLInputElement>) => {
                      if (!slugTouched) setValue("slug", slugify(ev.target.value), { shouldDirty: true });
                    },
                  })}
                  placeholder="e.g. 150 ml Coffee Cup"
                />
              </Field>
              <Field label="Category" htmlFor="category_id" error={e("category_id")}>
                <Select id="category_id" {...register("category_id")}>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Web address" htmlFor="slug" error={e("slug")} hint={category ? `/products/${category.slug}/${values.slug || "…"}` : undefined}>
                <Input id="slug" {...describedBy("slug", e("slug"), true)} {...register("slug", { onChange: () => setSlugTouched(true) })} />
              </Field>
              <Field label="Short description" htmlFor="short_description" optional error={e("short_description")} hint="One line shown under the name and in search results." className="sm:col-span-2">
                <Input id="short_description" maxLength={300} {...register("short_description")} />
              </Field>
              <Field label="Full description" htmlFor="description" optional error={e("description")} className="sm:col-span-2">
                <Textarea id="description" rows={4} {...register("description")} />
              </Field>
            </div>
          </Panel>

          <Panel title="Photos">
            <Controller
              control={control}
              name="images"
              render={({ field }) => (
                <ImageManager productId={initial.id} value={field.value} onChange={field.onChange} defaultAlt={values.name || ""} />
              )}
            />
            {e("images") && <p className="mt-2 text-sm text-danger">{e("images")}</p>}
          </Panel>

          <Panel title="Specifications" description="Leave anything you don't know blank; it simply won't be shown.">
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {!isPlate && (
                <Field
                  label="Capacity (ml)"
                  htmlFor="capacity_ml"
                  optional
                  error={e("capacity_ml")}
                  hint={typeof values.capacity_ml === "number" && values.capacity_ml > 0 ? `≈ ${mlToOz(values.capacity_ml)} oz` : undefined}
                >
                  <Input id="capacity_ml" type="number" inputMode="numeric" {...register("capacity_ml", num)} />
                </Field>
              )}
              <Field label="Paper weight (GSM)" htmlFor="gsm" optional error={e("gsm")}>
                <Input id="gsm" type="number" inputMode="numeric" {...register("gsm", num)} />
              </Field>
              {!isPlate && (
                <Field label="Wall type" htmlFor="wall_type" optional>
                  <Select id="wall_type" {...register("wall_type", { setValueAs: (v: string) => (v ? v : null) })}>
                    <option value="">Not applicable</option>
                    {WALL_TYPES.map((w) => (
                      <option key={w} value={w}>
                        {WALL_LABEL[w]}
                      </option>
                    ))}
                  </Select>
                </Field>
              )}
              <Field label="Material" htmlFor="material" optional error={e("material")}>
                <Input id="material" list="materials" {...register("material")} placeholder="e.g. PE-coated paperboard" />
                <datalist id="materials">
                  {suggestions.materials.map((m) => (
                    <option key={m} value={m} />
                  ))}
                </datalist>
              </Field>
              <Field label="Colour" htmlFor="color" optional error={e("color")}>
                <Input id="color" list="colors" {...register("color")} placeholder="e.g. White" />
                <datalist id="colors">
                  {suggestions.colors.map((m) => (
                    <option key={m} value={m} />
                  ))}
                </datalist>
              </Field>
              <Field label="Print" htmlFor="print_type">
                <Select id="print_type" {...register("print_type")}>
                  {PRINT_TYPES.map((p) => (
                    <option key={p} value={p}>
                      {PRINT_LABEL[p]}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Hot or cold" htmlFor="temperature" optional>
                <Select id="temperature" {...register("temperature", { setValueAs: (v: string) => (v ? v : null) })}>
                  <option value="">Not applicable</option>
                  {TEMPERATURES.map((t) => (
                    <option key={t} value={t}>
                      {TEMP_LABEL[t]}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label={isPlate ? "Diameter (mm)" : "Top diameter (mm)"} htmlFor="top_diameter_mm" optional error={e("top_diameter_mm")}>
                <Input id="top_diameter_mm" type="number" inputMode="decimal" step="0.1" {...register("top_diameter_mm", num)} />
              </Field>
              {!isPlate && (
                <Field label="Bottom diameter (mm)" htmlFor="bottom_diameter_mm" optional error={e("bottom_diameter_mm")}>
                  <Input id="bottom_diameter_mm" type="number" inputMode="decimal" step="0.1" {...register("bottom_diameter_mm", num)} />
                </Field>
              )}
              <Field label={isPlate ? "Depth (mm)" : "Height (mm)"} htmlFor="height_mm" optional error={e("height_mm")}>
                <Input id="height_mm" type="number" inputMode="decimal" step="0.1" {...register("height_mm", num)} />
              </Field>
            </div>
            <fieldset className="mt-6">
              <legend className="text-sm font-semibold">Typical uses</legend>
              <div className="mt-2 flex flex-wrap gap-2">
                {USAGE_TAGS.map((t) => (
                  <label key={t} className="inline-flex cursor-pointer items-center gap-2 rounded-control border border-line-strong px-3 py-1.5 text-sm has-[:checked]:border-forest has-[:checked]:bg-forest has-[:checked]:text-paper">
                    <input type="checkbox" value={t} className="sr-only" {...register("usage_tags")} />
                    {USAGE_LABEL[t]}
                  </label>
                ))}
              </div>
            </fieldset>

            <div className="mt-6">
              <p className="text-sm font-semibold">More specifications</p>
              <p className="text-xs text-ink-muted">Anything else buyers ask about, e.g. “Coating: Double PE” or “Lid size: 80 mm”.</p>
              <ul className="mt-3 space-y-2">
                {specs.fields.map((f, i) => (
                  <li key={f.id} className="flex gap-2">
                    <label className="sr-only" htmlFor={`spec-l-${i}`}>
                      Label
                    </label>
                    <Input id={`spec-l-${i}`} placeholder="Label" aria-invalid={Boolean(e(`specs.${i}.label`))} {...register(`specs.${i}.label`)} />
                    <label className="sr-only" htmlFor={`spec-v-${i}`}>
                      Value
                    </label>
                    <Input id={`spec-v-${i}`} placeholder="Value" aria-invalid={Boolean(e(`specs.${i}.value`))} {...register(`specs.${i}.value`)} />
                    <button type="button" onClick={() => specs.remove(i)} className="inline-flex size-11 shrink-0 items-center justify-center rounded-full text-danger hover:bg-danger-soft" aria-label={`Remove specification ${i + 1}`}>
                      <Trash2 className="size-4" aria-hidden />
                    </button>
                  </li>
                ))}
              </ul>
              <Button variant="ghost" size="sm" className="mt-2" onClick={() => specs.append({ label: "", value: "" })}>
                <Plus className="size-4" aria-hidden /> Add specification
              </Button>
            </div>
          </Panel>

          <Panel title="Packing & ordering">
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              <Field label="Pieces per sleeve" htmlFor="pieces_per_sleeve" optional error={e("pieces_per_sleeve")}>
                <Input id="pieces_per_sleeve" type="number" inputMode="numeric" {...register("pieces_per_sleeve", num)} />
              </Field>
              <Field label="Sleeves per carton" htmlFor="sleeves_per_carton" optional error={e("sleeves_per_carton")}>
                <Input id="sleeves_per_carton" type="number" inputMode="numeric" {...register("sleeves_per_carton", num)} />
              </Field>
              <Field label="Typical lead time" htmlFor="lead_time" optional error={e("lead_time")}>
                <Input id="lead_time" placeholder="e.g. 3–5 working days" {...register("lead_time")} />
              </Field>
              <Field label="Minimum order" htmlFor="moq" optional error={e("moq")}>
                <Input id="moq" type="number" inputMode="numeric" {...register("moq", num)} />
              </Field>
              <Field label="Minimum order unit" htmlFor="moq_unit">
                <Select id="moq_unit" {...register("moq_unit")}>
                  {QTY_UNITS.map((u) => (
                    <option key={u} value={u}>
                      {QTY_UNIT_LABEL[u].many}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>
          </Panel>

          <Panel title="Price" description={hideAllPrices ? "Note: all prices are currently hidden site-wide (Settings → Pricing)." : "All prices are shown as excluding GST."}>
            <fieldset>
              <legend className="text-sm font-semibold">How should the price appear?</legend>
              <div className="mt-2 grid gap-2 sm:grid-cols-3">
                {(
                  [
                    ["show", "Show price", pricePreview ?? `e.g. ₹180 ${unitLabel}`],
                    ["from", "Starting from", pricePreview ? `From ${pricePreview}` : `e.g. From ₹180 ${unitLabel}`],
                    ["request", "Request price", "“Price on request”"],
                  ] as const
                ).map(([v, label, ex]) => (
                  <label key={v} className="flex cursor-pointer flex-col rounded-card border-2 border-line p-3 has-[:checked]:border-forest">
                    <span className="flex items-center gap-2 font-semibold">
                      <input type="radio" value={v} className="accent-forest" {...register("price_mode")} /> {label}
                    </span>
                    <span className="mt-1 text-xs text-ink-muted">{ex}</span>
                  </label>
                ))}
              </div>
            </fieldset>
            {values.price_mode !== "request" && (
              <div className="mt-5 grid gap-5 sm:grid-cols-2">
                <Field label="Price (₹, excl. GST)" htmlFor="price" error={e("price")}>
                  <Input id="price" inputMode="decimal" className="tnum" {...describedBy("price", e("price"))} {...register("price", { setValueAs: toNullableMoney })} placeholder="e.g. 180 or 1.85" />
                </Field>
                <Field label="Price is" htmlFor="price_unit">
                  <Select id="price_unit" {...register("price_unit")}>
                    {PRICE_UNITS.map((u) => (
                      <option key={u} value={u}>
                        {PRICE_UNIT_LABEL[u]}
                      </option>
                    ))}
                  </Select>
                </Field>
              </div>
            )}
            {values.price_mode !== "request" && (
              <div className="mt-6">
                <p className="text-sm font-semibold">Quantity price slabs (optional)</p>
                <p className="text-xs text-ink-muted">Indicative prices for bigger orders. Leave “to” empty for “and above”.</p>
                {slabs.fields.length > 0 && (
                  <div className="relative mt-3 overflow-x-auto">
                    <table className="w-full min-w-[30rem] text-sm">
                      <thead>
                        <tr className="text-left text-ink-muted">
                          <th className="pb-1 font-medium">From</th>
                          <th className="pb-1 font-medium">To</th>
                          <th className="pb-1 font-medium">Unit</th>
                          <th className="pb-1 font-medium">Price (₹)</th>
                          <th>
                            <span className="sr-only">Remove</span>
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {slabs.fields.map((f, i) => (
                          <tr key={f.id}>
                            <td className="py-1 pr-2">
                              <Input aria-label={`Slab ${i + 1} from`} type="number" aria-invalid={Boolean(e(`slabs.${i}.min_qty`))} {...register(`slabs.${i}.min_qty`, num)} />
                            </td>
                            <td className="py-1 pr-2">
                              <Input aria-label={`Slab ${i + 1} to`} type="number" aria-invalid={Boolean(e(`slabs.${i}.max_qty`))} {...register(`slabs.${i}.max_qty`, num)} />
                            </td>
                            <td className="py-1 pr-2">
                              <Select aria-label={`Slab ${i + 1} unit`} {...register(`slabs.${i}.qty_unit`)}>
                                {QTY_UNITS.map((u) => (
                                  <option key={u} value={u}>
                                    {QTY_UNIT_LABEL[u].many}
                                  </option>
                                ))}
                              </Select>
                            </td>
                            <td className="py-1 pr-2">
                              <Input aria-label={`Slab ${i + 1} price`} inputMode="decimal" aria-invalid={Boolean(e(`slabs.${i}.price`))} {...register(`slabs.${i}.price`, { setValueAs: (v: unknown) => toNullableMoney(v) ?? "" })} />
                            </td>
                            <td>
                              <button type="button" onClick={() => slabs.remove(i)} className="inline-flex size-10 items-center justify-center rounded-full text-danger hover:bg-danger-soft" aria-label={`Remove slab ${i + 1}`}>
                                <Trash2 className="size-4" aria-hidden />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    {(errors.slabs?.length ?? 0) > 0 && <p className="mt-1 text-sm text-danger">Check the slab rows: each needs a “from” quantity and a valid price.</p>}
                  </div>
                )}
                <Button
                  variant="ghost"
                  size="sm"
                  className="mt-2"
                  onClick={() => {
                    const last = values.slabs?.at(-1);
                    const from = last && typeof last.max_qty === "number" ? last.max_qty + 1 : 1;
                    slabs.append({ min_qty: from, max_qty: null, qty_unit: values.moq_unit ?? "cartons", price: "" });
                  }}
                >
                  <Plus className="size-4" aria-hidden /> Add slab
                </Button>
              </div>
            )}
          </Panel>

          <Panel title="Search engines (SEO)" description="Optional. Left empty, these are written for you automatically.">
            <div className="space-y-5">
              <Field label="Page title" htmlFor="seo_title" optional error={e("seo_title")} hint={`${(values.seo_title || autoTitle).length}/70 characters`}>
                <Input id="seo_title" maxLength={70} placeholder={autoTitle} {...register("seo_title")} />
              </Field>
              <Field label="Description" htmlFor="seo_description" optional error={e("seo_description")} hint={`${(values.seo_description || autoDescription).length}/170 characters`}>
                <Textarea id="seo_description" rows={2} maxLength={170} placeholder={autoDescription} {...register("seo_description")} />
              </Field>
              <div className="rounded-card bg-paper p-4 text-sm" aria-label="Google preview">
                <p className="text-xs text-ink-muted">Google preview</p>
                <p className="mt-1 text-[1.05rem] font-medium text-forest">{values.seo_title || autoTitle} · 7 Hills Paper Products</p>
                <p className="text-ink-soft">{values.seo_description || autoDescription}</p>
              </div>
            </div>
          </Panel>

          <Panel title="Visibility">
            <div className="space-y-4">
              <label className="flex items-start gap-3">
                <input type="checkbox" className="mt-1 size-5 accent-forest" disabled={values.is_sample} {...register("is_published")} />
                <span>
                  <span className="font-semibold">Show on website</span>
                  <span className="block text-sm text-ink-muted">When off, the product is saved but hidden from visitors.</span>
                  {e("is_published") && <span className="block text-sm text-danger">{e("is_published")}</span>}
                </span>
              </label>
              <label className="flex items-start gap-3">
                <input type="checkbox" className="mt-1 size-5 accent-forest" {...register("is_featured")} />
                <span>
                  <span className="font-semibold">Popular</span>
                  <span className="block text-sm text-ink-muted">Highlighted on the home page and at the top of lists.</span>
                </span>
              </label>
              {(initial.is_sample || values.is_sample) && (
                <label className="flex items-start gap-3 rounded-card border border-dashed border-hill-ink/60 bg-warning-soft p-3">
                  <input
                    type="checkbox"
                    className="mt-1 size-5 accent-forest"
                    {...register("is_sample", {
                      onChange: (ev: React.ChangeEvent<HTMLInputElement>) => {
                        if (ev.target.checked) setValue("is_published", false);
                      },
                    })}
                  />
                  <span>
                    <span className="font-semibold">Sample product</span>
                    <span className="block text-sm text-ink-muted">Untick only after replacing ALL sample specs and prices with real ones.</span>
                  </span>
                </label>
              )}
            </div>
          </Panel>
        </div>

        {preview && previewProduct && (
          <aside aria-label="Live preview" className="2xl:sticky 2xl:top-6 2xl:max-h-[calc(100dvh-3rem)] 2xl:self-start 2xl:overflow-y-auto">
            <div className="overflow-hidden rounded-card border-4 border-forest/20 bg-paper">
              <p className="bg-forest/10 px-4 py-2 text-sm font-semibold text-forest">Live preview, not saved yet</p>
              <div className="pointer-events-none origin-top pb-10 [zoom:0.8]" inert>
                <ProductDetailView product={previewProduct} related={[]} hideAllPrices={hideAllPrices} whatsappHref={null} preview />
              </div>
            </div>
          </aside>
        )}
      </div>

      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-card/95 backdrop-blur lg:left-64">
        <div className="flex items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-10">
          <p className="text-sm text-ink-muted" aria-live="polite">
            {isDirty ? "You have unsaved changes" : isNew ? "Not saved yet" : "All changes saved"}
          </p>
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Save className="size-4" aria-hidden />}
            {isSubmitting ? "Saving…" : "Save product"}
          </Button>
        </div>
      </div>
    </form>
  );
}
