"use client";

import { closestCenter, DndContext, KeyboardSensor, PointerSensor, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { arrayMove, SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Copy, Eye, EyeOff, GripVertical, Pencil, RotateCcw, Search, Star, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useMemo, useState, useTransition } from "react";
import { ProductArt } from "@/components/product/cup-art";
import { controlClass } from "@/components/ui/field";
import { toast } from "@/components/ui/toast";
import { deleteProduct, duplicateProduct, purgeProduct, reorderProducts, restoreProduct, setFeatured, setPublished } from "@/lib/admin/actions";
import type { AdminProduct } from "@/lib/admin/queries";
import { getPriceView, priceToText } from "@/lib/domain/price";
import { specChips } from "@/lib/domain/specs";
import type { Category } from "@/types/catalog";
import { StatusPill } from "./ui";

const FILTERS = [
  { key: "all", label: "All" },
  { key: "published", label: "Published" },
  { key: "draft", label: "Hidden" },
  { key: "sample", label: "Samples" },
] as const;

function Thumb({ p, kind }: { p: AdminProduct; kind: Category["kind"] }) {
  const img = p.images[0];
  return (
    <div className="size-14 shrink-0 overflow-hidden rounded-control bg-paper-deep">
      {img ? (
        // eslint-disable-next-line @next/next/no-img-element -- admin thumbnail
        <img src={img.url} alt="" className="size-full object-contain p-1 mix-blend-multiply" loading="lazy" />
      ) : (
        <ProductArt className="size-full" spec={{ kind, color: p.color, wall: p.wall_type, print: p.print_type, top: p.top_diameter_mm, bottom: p.bottom_diameter_mm, height: p.height_mm }} />
      )}
    </div>
  );
}

function Row({
  p,
  category,
  canDrag,
  onChange,
  onRemove,
}: {
  p: AdminProduct;
  category: Category | undefined;
  canDrag: boolean;
  onChange: (patch: Partial<AdminProduct>) => void;
  onRemove: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: p.id, disabled: !canDrag });
  const router = useRouter();
  const [pending, start] = useTransition();
  const style = { transform: CSS.Transform.toString(transform), transition };

  const togglePublish = () =>
    start(async () => {
      const next = !p.is_published;
      onChange({ is_published: next });
      const r = await setPublished(p.id, next);
      if (!r.ok) {
        onChange({ is_published: !next });
        toast(r.error, { tone: "error" });
      } else toast(next ? `“${p.name}” is now live on the website` : `“${p.name}” is hidden from the website`);
    });

  const toggleFeatured = () =>
    start(async () => {
      onChange({ is_featured: !p.is_featured });
      const r = await setFeatured(p.id, !p.is_featured);
      if (!r.ok) {
        onChange({ is_featured: p.is_featured });
        toast(r.error, { tone: "error" });
      }
    });

  const duplicate = () =>
    start(async () => {
      const r = await duplicateProduct(p.id);
      if (!r.ok) return void toast(r.error, { tone: "error" });
      toast("Copy created. Opening it for editing…");
      router.push(`/admin/products/${r.data.id}`);
    });

  const remove = () =>
    start(async () => {
      onRemove();
      const r = await deleteProduct(p.id);
      if (!r.ok) {
        router.refresh();
        return void toast(r.error, { tone: "error" });
      }
      toast(`Deleted “${p.name}”`, {
        action: {
          label: "Undo",
          onClick: async () => {
            const u = await restoreProduct(p.id);
            if (u.ok) toast("Restored. It's hidden; publish it again when ready.");
            router.refresh();
          },
        },
      });
      router.refresh();
    });

  const iconBtn = "inline-flex size-10 items-center justify-center rounded-full text-ink-soft hover:bg-paper-deep hover:text-ink disabled:opacity-40";

  return (
    <li ref={setNodeRef} style={style} className={`flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-line bg-card px-3 py-3 last:border-0 sm:flex-nowrap ${isDragging ? "relative z-10 shadow-lift" : ""}`}>
      {canDrag && (
        <button type="button" className={`${iconBtn} cursor-grab touch-none`} aria-label={`Drag to reorder ${p.name}`} {...attributes} {...listeners}>
          <GripVertical className="size-4" aria-hidden />
        </button>
      )}
      <Thumb p={p} kind={category?.kind ?? "cup"} />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <Link href={`/admin/products/${p.id}`} className="truncate font-semibold hover:underline">
            {p.name}
          </Link>
          {p.is_sample ? <StatusPill status="sample">Sample</StatusPill> : <StatusPill status={p.is_published ? "published" : "draft"}>{p.is_published ? "Live" : "Hidden"}</StatusPill>}
        </div>
        <p className="truncate text-sm text-ink-muted">
          {category?.name} · {specChips(p).join(" · ")} · <span className="tnum">{priceToText(getPriceView(p))}</span>
        </p>
      </div>
      {/* On phones the actions get their own line under the name, so the name stays readable. */}
      <div className="flex w-full shrink-0 items-center justify-end sm:w-auto">
        <button type="button" className={iconBtn} onClick={toggleFeatured} disabled={pending} aria-pressed={p.is_featured} aria-label={p.is_featured ? `Unmark ${p.name} as popular` : `Mark ${p.name} as popular`} title="Popular (shown on home page)">
          <Star className={`size-4 ${p.is_featured ? "fill-hill text-hill" : ""}`} aria-hidden />
        </button>
        <button
          type="button"
          className={iconBtn}
          onClick={togglePublish}
          disabled={pending || p.is_sample}
          aria-label={p.is_published ? `Hide ${p.name}` : `Publish ${p.name}`}
          title={p.is_sample ? "Sample products can't be published" : p.is_published ? "Hide from website" : "Publish"}
        >
          {p.is_published ? <Eye className="size-4" aria-hidden /> : <EyeOff className="size-4" aria-hidden />}
        </button>
        <Link href={`/admin/products/${p.id}`} className={iconBtn} aria-label={`Edit ${p.name}`} title="Edit">
          <Pencil className="size-4" aria-hidden />
        </Link>
        <button type="button" className={iconBtn} onClick={duplicate} disabled={pending} aria-label={`Duplicate ${p.name}`} title="Duplicate">
          <Copy className="size-4" aria-hidden />
        </button>
        <button type="button" className={`${iconBtn} hover:!text-danger`} onClick={remove} disabled={pending} aria-label={`Delete ${p.name}`} title="Delete">
          <Trash2 className="size-4" aria-hidden />
        </button>
      </div>
    </li>
  );
}

export function ProductList({
  initial,
  deleted,
  categories,
  initialFilter,
}: {
  initial: AdminProduct[];
  deleted: AdminProduct[];
  categories: Category[];
  initialFilter: string;
}) {
  const router = useRouter();
  const [items, setItems] = useState(initial);
  const [lastInitial, setLastInitial] = useState(initial);
  if (lastInitial !== initial) {
    setLastInitial(initial);
    setItems(initial);
  }
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState(FILTERS.some((f) => f.key === initialFilter) ? initialFilter : "all");
  const [category, setCategory] = useState("all");
  const catById = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);
  // A fixed id keeps dnd-kit's accessibility ids the same on the server and in the browser (no hydration mismatch).
  const dndId = useId();
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));

  const visible = items.filter((p) => {
    if (filter === "published" && !p.is_published) return false;
    if (filter === "draft" && (p.is_published || p.is_sample)) return false;
    if (filter === "sample" && !p.is_sample) return false;
    if (category !== "all" && p.category_id !== category) return false;
    const term = q.trim().toLowerCase();
    return !term || `${p.name} ${p.slug} ${p.material ?? ""} ${p.gsm ?? ""} ${p.capacity_ml ?? ""}`.toLowerCase().includes(term);
  });
  const canDrag = filter === "all" && category === "all" && !q.trim();

  const onDragEnd = async (e: DragEndEvent) => {
    if (!e.over || e.active.id === e.over.id) return;
    const from = items.findIndex((p) => p.id === e.active.id);
    const to = items.findIndex((p) => p.id === e.over?.id);
    const next = arrayMove(items, from, to);
    setItems(next);
    const r = await reorderProducts(next.map((p) => p.id));
    if (!r.ok) {
      setItems(items);
      toast(r.error, { tone: "error" });
    } else toast("Order saved");
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-ink-muted" aria-hidden />
          <label htmlFor="admin-q" className="sr-only">
            Search products
          </label>
          <input id="admin-q" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by name, size, GSM…" className={`${controlClass} pl-10`} />
        </div>
        <label htmlFor="admin-cat" className="sr-only">
          Category
        </label>
        <select id="admin-cat" value={category} onChange={(e) => setCategory(e.target.value)} className={`${controlClass} lg:w-52`}>
          <option value="all">All categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <div role="group" aria-label="Show" className="flex rounded-control border border-line bg-card p-1">
          {FILTERS.map((f) => (
            <button
              key={f.key}
              type="button"
              aria-pressed={filter === f.key}
              onClick={() => setFilter(f.key)}
              className="rounded-[4px] px-3.5 py-1.5 text-sm font-semibold text-ink-soft aria-pressed:bg-forest aria-pressed:text-paper"
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {visible.length === 0 ? (
        <div className="rounded-card border border-dashed border-line-strong p-10 text-center text-ink-muted">
          {items.length === 0 ? (
            <>
              No products yet.{" "}
              <Link href="/admin/products/new" className="font-semibold text-forest underline">
                Add your first product
              </Link>
              .
            </>
          ) : (
            "No products match. Try a different search or filter."
          )}
        </div>
      ) : (
        <DndContext id={dndId} sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
          <SortableContext items={visible.map((p) => p.id)} strategy={verticalListSortingStrategy}>
            <ul className="overflow-hidden rounded-card border border-line">
              {visible.map((p) => (
                <Row
                  key={p.id}
                  p={p}
                  category={catById.get(p.category_id)}
                  canDrag={canDrag}
                  onChange={(patch) => setItems((list) => list.map((x) => (x.id === p.id ? { ...x, ...patch } : x)))}
                  onRemove={() => setItems((list) => list.filter((x) => x.id !== p.id))}
                />
              ))}
            </ul>
          </SortableContext>
        </DndContext>
      )}
      {!canDrag && visible.length > 1 && <p className="text-sm text-ink-muted">Clear the search and filters to drag products into a new order.</p>}

      {deleted.length > 0 && (
        <details className="rounded-card border border-line bg-card p-4">
          <summary className="cursor-pointer font-semibold">Recently deleted ({deleted.length})</summary>
          <ul className="mt-3 divide-y divide-line">
            {deleted.map((p) => (
              <li key={p.id} className="flex items-center gap-3 py-2">
                <span className="flex-1 truncate">{p.name}</span>
                <button
                  type="button"
                  className="inline-flex items-center gap-1 rounded-control px-3 py-1.5 text-sm font-semibold text-forest hover:bg-paper-deep"
                  onClick={async () => {
                    const r = await restoreProduct(p.id);
                    toast(r.ok ? "Restored (hidden). Publish it when ready." : r.error, { tone: r.ok ? "success" : "error" });
                    router.refresh();
                  }}
                >
                  <RotateCcw className="size-4" aria-hidden /> Restore
                </button>
                <button
                  type="button"
                  className="rounded-control px-3 py-1.5 text-sm font-semibold text-danger hover:bg-danger-soft"
                  onClick={async () => {
                    if (!window.confirm(`Permanently delete “${p.name}” and its images? This cannot be undone.`)) return;
                    const r = await purgeProduct(p.id);
                    toast(r.ok ? "Permanently deleted" : r.error, { tone: r.ok ? "success" : "error" });
                    router.refresh();
                  }}
                >
                  Delete forever
                </button>
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
