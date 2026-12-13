"use client";

import { Loader2, RotateCcw, Save, Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { controlClass } from "@/components/ui/field";
import { toast } from "@/components/ui/toast";
import { bulkUpdatePrices } from "@/lib/admin/actions";
import { normaliseMoneyInput } from "@/lib/domain/format";
import { PRICE_UNIT_LABEL } from "@/lib/domain/price";
import { PRICE_MODES, PRICE_UNITS, type PriceMode, type PriceUnit } from "@/types/catalog";

export interface PriceRow {
  id: string;
  name: string;
  category: string;
  is_sample: boolean;
  price_mode: PriceMode;
  price: string | null;
  price_unit: PriceUnit;
}

const MODE_LABEL: Record<PriceMode, string> = { show: "Show", from: "From", request: "On request" };

/** Spreadsheet-like editor for changing many prices at once. Only changed rows are saved. */
export function PriceTable({ rows }: { rows: PriceRow[] }) {
  const router = useRouter();
  const [edits, setEdits] = useState<Record<string, { price_mode: PriceMode; price: string; price_unit: PriceUnit }>>({});
  const [q, setQ] = useState("");
  const [saving, setSaving] = useState(false);
  const original = useMemo(() => new Map(rows.map((r) => [r.id, r])), [rows]);

  const current = (r: PriceRow) => edits[r.id] ?? { price_mode: r.price_mode, price: r.price ?? "", price_unit: r.price_unit };
  const changedIds = Object.keys(edits).filter((id) => {
    const o = original.get(id);
    const e = edits[id];
    return o && e && (o.price_mode !== e.price_mode || (o.price ?? "") !== e.price || o.price_unit !== e.price_unit);
  });
  const invalid = changedIds.filter((id) => {
    const e = edits[id]!;
    return e.price_mode !== "request" && normaliseMoneyInput(e.price) === null;
  });

  useEffect(() => {
    if (!changedIds.length) return;
    const h = (ev: BeforeUnloadEvent) => ev.preventDefault();
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [changedIds.length]);

  const set = (r: PriceRow, patch: Partial<{ price_mode: PriceMode; price: string; price_unit: PriceUnit }>) =>
    setEdits((all) => ({ ...all, [r.id]: { ...current(r), ...patch } }));

  const save = async () => {
    if (invalid.length) return toast("Some prices aren't valid numbers. Fix the red cells.", { tone: "error" });
    setSaving(true);
    const payload = changedIds.map((id) => {
      const e = edits[id]!;
      return { id, price_mode: e.price_mode, price: e.price.trim() ? normaliseMoneyInput(e.price) : null, price_unit: e.price_unit };
    });
    const r = await bulkUpdatePrices(payload);
    setSaving(false);
    if (!r.ok) return toast(r.error, { tone: "error" });
    toast(`${r.data.updated} price${r.data.updated === 1 ? "" : "s"} updated. The website refreshes within seconds.`);
    setEdits({});
    router.refresh();
  };

  const term = q.trim().toLowerCase();
  const visible = rows.filter((r) => !term || `${r.name} ${r.category}`.toLowerCase().includes(term));

  return (
    <div className="space-y-4 pb-24">
      <div className="relative max-w-md">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-ink-muted" aria-hidden />
        <label htmlFor="price-q" className="sr-only">
          Search
        </label>
        <input id="price-q" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find a product…" className={`${controlClass} pl-10`} />
      </div>
      <div className="relative overflow-x-auto rounded-card border border-line bg-card" tabIndex={0} role="region" aria-label="Prices table">
        <table className="w-full min-w-[44rem] text-sm">
          <caption className="sr-only">Product prices</caption>
          <thead className="bg-paper-deep/60 text-left">
            <tr>
              <th scope="col" className="px-4 py-3 font-semibold">Product</th>
              <th scope="col" className="px-2 py-3 font-semibold">Display</th>
              <th scope="col" className="px-2 py-3 font-semibold">Price (₹ excl. GST)</th>
              <th scope="col" className="px-2 py-3 font-semibold">Per</th>
              <th scope="col" className="px-2 py-3">
                <span className="sr-only">Undo</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {visible.map((r) => {
              const c = current(r);
              const changed = changedIds.includes(r.id);
              const bad = invalid.includes(r.id);
              return (
                <tr key={r.id} className={`border-t border-line ${changed ? "bg-hill-soft/40" : ""}`}>
                  <th scope="row" className="px-4 py-2 text-left font-medium">
                    {r.name}
                    <span className="block text-xs font-normal text-ink-muted">
                      {r.category}
                      {r.is_sample ? " · SAMPLE" : ""}
                    </span>
                  </th>
                  <td className="px-2 py-2">
                    <select aria-label={`Price display for ${r.name}`} value={c.price_mode} onChange={(e) => set(r, { price_mode: e.target.value as PriceMode })} className={`${controlClass} py-1.5`}>
                      {PRICE_MODES.map((m) => (
                        <option key={m} value={m}>
                          {MODE_LABEL[m]}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="px-2 py-2">
                    <input
                      aria-label={`Price for ${r.name}`}
                      inputMode="decimal"
                      value={c.price}
                      onChange={(e) => set(r, { price: e.target.value })}
                      aria-invalid={bad}
                      placeholder={c.price_mode === "request" ? "optional" : "required"}
                      className={`${controlClass} w-32 py-1.5 text-right tnum`}
                    />
                  </td>
                  <td className="px-2 py-2">
                    <select aria-label={`Price unit for ${r.name}`} value={c.price_unit} onChange={(e) => set(r, { price_unit: e.target.value as PriceUnit })} className={`${controlClass} py-1.5`}>
                      {PRICE_UNITS.map((u) => (
                        <option key={u} value={u}>
                          {PRICE_UNIT_LABEL[u]}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="px-2 py-2">
                    {changed && (
                      <button
                        type="button"
                        onClick={() =>
                          setEdits((all) => {
                            const next = { ...all };
                            delete next[r.id];
                            return next;
                          })
                        }
                        className="inline-flex size-9 items-center justify-center rounded-full hover:bg-paper-deep"
                        aria-label={`Undo change to ${r.name}`}
                      >
                        <RotateCcw className="size-4" aria-hidden />
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-card/95 backdrop-blur lg:left-64">
        <div className="flex items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-10">
          <p className="text-sm text-ink-muted" aria-live="polite">
            {changedIds.length ? `${changedIds.length} unsaved change${changedIds.length > 1 ? "s" : ""}` : "No changes"}
          </p>
          <div className="flex gap-2">
            {changedIds.length > 0 && (
              <Button variant="ghost" onClick={() => setEdits({})}>
                Discard
              </Button>
            )}
            <Button onClick={save} disabled={!changedIds.length || saving}>
              {saving ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Save className="size-4" aria-hidden />} Save prices
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
