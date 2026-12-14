"use client";

import { AlertTriangle, CheckCircle2, Download, FileSpreadsheet, Loader2, Upload } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { importProducts } from "@/lib/admin/actions";
import { checkImportRow, IMPORT_FIELDS, importColumnFor, importLabel, type ImportCheck, type RawImportRow } from "@/lib/domain/product-schema";

/** Maps each row's headings ("Size (ml)", or the old "capacity_ml") to fields; unknown columns are ignored. */
function toRaw(records: Array<Record<string, unknown>>): RawImportRow[] {
  return records.map((rec) => {
    const out: RawImportRow = {};
    for (const [k, v] of Object.entries(rec)) {
      const key = importColumnFor(k);
      if (key) out[key] = v;
    }
    return out;
  });
}

async function readFile(file: File): Promise<RawImportRow[]> {
  if (/\.xlsx$/i.test(file.name)) {
    const { readSheet } = await import("read-excel-file/browser");
    const sheet = (await readSheet(file)) as unknown as unknown[][];
    const [header, ...body] = sheet;
    if (!header) return [];
    const keys = header.map((h) => String(h ?? ""));
    return toRaw(body.map((row) => Object.fromEntries(keys.map((k, i) => [k, row[i]]))));
  }
  const Papa = (await import("papaparse")).default;
  const text = await file.text();
  const parsed = Papa.parse<Record<string, string>>(text.replace(/^﻿/, ""), { header: true, skipEmptyLines: "greedy" });
  // Undo the export's formula-injection guard.
  return toRaw(parsed.data.map((r) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, typeof v === "string" ? v.replace(/^'(?=[=+\-@])/, "") : v]))));
}

export function Importer({ categories, existingNames }: { categories: Array<{ slug: string; name: string }>; existingNames: string[] }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [checks, setChecks] = useState<ImportCheck[] | null>(null);
  const [fileName, setFileName] = useState("");
  const [busy, setBusy] = useState(false);
  // Rows are matched to existing products by name (ignoring case and spaces at the ends).
  const nameKey = (n: string) => n.trim().toLowerCase();
  const existingSet = new Set(existingNames.map(nameKey));
  const existing = { has: (name: string) => existingSet.has(nameKey(name)) };

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    if (!/\.(csv|xlsx)$/i.test(file.name)) return toast("Please choose a .csv or .xlsx file.", { tone: "error" });
    if (file.size > 5 * 1024 * 1024) return toast("That file is over 5 MB. Split it into smaller files.", { tone: "error" });
    setBusy(true);
    try {
      const rows = await readFile(file);
      if (!rows.length) toast("No rows found. Is the first row the column headings?", { tone: "error" });
      const seen = new Set<string>();
      setChecks(
        rows.slice(0, 1000).map((r, i) => {
          const c = checkImportRow(r, i + 2, categories);
          if (c.data) {
            if (seen.has(nameKey(c.data.name))) return { ...c, data: null, errors: [`"${c.data.name}" appears more than once in this file.`] };
            seen.add(nameKey(c.data.name));
          }
          return c;
        }),
      );
      setFileName(file.name);
    } catch {
      toast("Couldn't read that file. Save it as .csv or .xlsx and try again.", { tone: "error" });
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  };

  const valid = checks?.filter((c) => c.data) ?? [];
  const invalid = checks?.filter((c) => !c.data) ?? [];

  const runImport = async () => {
    if (!valid.length) return;
    setBusy(true);
    const r = await importProducts(valid.map((c) => ({ data: c.data, provided: c.provided })));
    setBusy(false);
    if (!r.ok) return toast(r.error, { tone: "error" });
    toast(`Imported: ${r.data.created} new, ${r.data.updated} updated.`);
    setChecks(null);
    router.refresh();
  };

  return (
    <div className="space-y-6">
      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-card border border-line bg-card p-5">
          <h2 className="font-display text-xl">1. Get the spreadsheet</h2>
          <p className="mt-1 text-sm text-ink-muted">Download your current products, edit them in Excel or Google Sheets, then upload. Or start from the template.</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <a href="/admin/products/export" download className="inline-flex h-10 items-center gap-2 rounded-control bg-forest px-4 text-sm font-semibold text-paper">
              <Download className="size-4" aria-hidden /> Export products (CSV)
            </a>
            <a href="/admin/products/export?template=1" download className="inline-flex h-10 items-center gap-2 rounded-control border border-line-strong px-4 text-sm font-semibold">
              <FileSpreadsheet className="size-4" aria-hidden /> Blank template
            </a>
          </div>
        </div>
        <div className="rounded-card border border-line bg-card p-5">
          <h2 className="font-display text-xl">2. Upload to check</h2>
          <p className="mt-1 text-sm text-ink-muted">Nothing is changed yet. You&apos;ll see a preview with any problems first.</p>
          <Button className="mt-4" onClick={() => input.current?.click()} disabled={busy}>
            {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Upload className="size-4" aria-hidden />} Choose .csv or .xlsx
          </Button>
          <input ref={input} type="file" accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" className="sr-only" tabIndex={-1} aria-hidden onChange={(e) => void onFile(e.target.files?.[0])} />
        </div>
      </div>

      <details className="rounded-card border border-line bg-card p-5 text-sm">
        <summary className="cursor-pointer font-semibold">Column guide</summary>
        <div className="mt-3 space-y-3 text-ink-soft">
          <p>
            Only <strong className="text-ink">Product name</strong> and <strong className="text-ink">Category</strong> are required ({categories.map((c) => c.name).join(", ")}).
            Fill in the rest when you know it; the website only shows what&apos;s filled in.
          </p>
          <p>
            <strong className="text-ink">New products</strong> go live on the website straight away. A price that&apos;s filled in is shown
            exactly (per piece); with no price, the product shows &ldquo;Price on request&rdquo;.
          </p>
          <p>
            <strong className="text-ink">Updating products:</strong> rows are matched to existing products by <strong className="text-ink">name</strong>. Only cells
            that have something in them change; blank cells keep the current value. To rename a product or clear a value, use the product editor.
          </p>
          <ul className="grid gap-1 sm:grid-cols-2">
            {IMPORT_FIELDS.map((f) => (
              <li key={f.key}>{f.header}</li>
            ))}
          </ul>
        </div>
      </details>

      {checks && (
        <section aria-labelledby="preview-h" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="preview-h" className="font-display text-2xl">
              3. Preview: {fileName}
            </h2>
            <div className="flex gap-2">
              <Button variant="ghost" onClick={() => setChecks(null)}>
                Cancel
              </Button>
              <Button onClick={runImport} disabled={busy || !valid.length}>
                {busy && <Loader2 className="size-4 animate-spin" aria-hidden />} Import {valid.length} row{valid.length === 1 ? "" : "s"}
              </Button>
            </div>
          </div>
          <p className="text-sm">
            <span className="font-semibold text-success">{valid.length} ready</span> ({valid.filter((c) => c.data && existing.has(c.data.name)).length} update existing,{" "}
            {valid.filter((c) => c.data && !existing.has(c.data.name)).length} new, going live)
            {invalid.length > 0 && <span className="font-semibold text-danger"> · {invalid.length} with problems (will be skipped)</span>}
          </p>
          <div className="max-h-[32rem] overflow-auto rounded-card border border-line bg-card">
            <table className="w-full min-w-[40rem] text-sm">
              <thead className="sticky top-0 bg-paper-deep text-left">
                <tr>
                  <th scope="col" className="px-3 py-2">Row</th>
                  <th scope="col" className="px-3 py-2">Status</th>
                  <th scope="col" className="px-3 py-2">Product</th>
                  <th scope="col" className="px-3 py-2">Details</th>
                </tr>
              </thead>
              <tbody>
                {checks.map((c) => (
                  <tr key={c.row} className={`border-t border-line align-top ${c.data ? "" : "bg-danger-soft/50"}`}>
                    <td className="px-3 py-2 tnum">{c.row}</td>
                    <td className="px-3 py-2">
                      {c.data ? (
                        <span className="inline-flex items-center gap-1 text-success">
                          <CheckCircle2 className="size-4" aria-hidden /> {existing.has(c.data.name) ? "Update" : "New"}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-danger">
                          <AlertTriangle className="size-4" aria-hidden /> Problem
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2 font-medium">{c.data?.name ?? "—"}</td>
                    <td className="px-3 py-2 text-ink-soft">
                      {c.data ? (
                        existing.has(c.data.name) ? (
                          `Changes: ${c.provided.filter((k) => k !== "name" && k !== "category").map(importLabel).join(", ") || "nothing besides name and category"}`
                        ) : (
                          `${categories.find((x) => x.slug === c.data!.category)?.name ?? c.data.category}, ${c.data.capacity_ml ?? "–"} ml, ${c.data.gsm ?? "–"} GSM, ${c.data.price_mode === "request" ? "price on request" : `₹${c.data.price}`}`
                        )
                      ) : (
                        <ul className="list-disc pl-4 text-danger">
                          {c.errors.map((err) => (
                            <li key={err}>{err}</li>
                          ))}
                        </ul>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
