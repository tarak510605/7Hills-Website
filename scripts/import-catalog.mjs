// Imports categories, products and product photos from a folder into Supabase.
//
// Usage:
//   npm run catalog:import                 imports ./catalog
//   npm run catalog:import -- my-folder    imports another folder
//   npm run catalog:import -- --dry-run    checks the file and photos, changes nothing
//   npm run catalog:import -- --publish    publishes every product in the file
//
// The folder holds products.json (see catalog/products.example.json) and an
// images/ folder. Products are matched by slug, so running the import again
// updates them instead of making copies. Photos are resized to WebP like the
// admin does. A product's photos are only replaced when the file lists photos
// for it (or images/ has files named after its slug); otherwise the photos
// already uploaded in the admin are kept.
//
// Needs NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env.local.
// The service role key never leaves this machine and is never printed.
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { basename, extname, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { createClient } from "@supabase/supabase-js";
import sharp from "sharp";
import { z } from "zod";

const BUCKET = "product-images";
const MAX_SIDE = 1800;
const MAX_IMAGES = 12;
const PHOTO_EXT = /\.(jpe?g|png|webp|avif|tiff?)$/i;

const slug = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "use lower-case letters, numbers and single hyphens");
const opt = (s) => s.nullish().transform((v) => v ?? null);
const text = (max) => opt(z.string().max(max));
const int = (min, max) => opt(z.number().int().min(min).max(max));
const mm = opt(z.number().positive());
// Prices may be written as numbers (450) or text ("450.00").
const money = z.union([z.number(), z.string().regex(/^\d+(\.\d{1,2})?$/, "use a number like 450 or 450.50").transform(Number)]).pipe(z.number().min(0));

const categorySchema = z.object({
  slug,
  name: z.string().min(1).max(80),
  description: text(600),
  kind: z.enum(["cup", "plate", "plastic-cup", "other"]).default("cup"),
  sort_order: z.number().int().optional(),
});

const qtyUnit = z.enum(["pieces", "sleeves", "cartons"]);
const imageSchema = z.union([
  z.string().min(1),
  z.object({ file: z.string().min(1), alt: z.string().max(200).optional() }),
]);

const productSchema = z
  .object({
    category: slug,
    slug,
    name: z.string().min(1).max(120),
    short_description: text(300),
    description: text(5000),
    capacity_ml: int(1, 10000),
    gsm: int(20, 1000),
    wall_type: opt(z.enum(["single", "double", "ripple"])),
    material: text(80),
    color: text(60),
    print_type: z.enum(["plain", "printed", "custom"]).default("plain"),
    temperature: opt(z.enum(["hot", "cold", "both"])),
    usage_tags: z.array(z.string()).default([]),
    top_diameter_mm: mm,
    bottom_diameter_mm: mm,
    height_mm: mm,
    pieces_per_sleeve: int(1, 1e7),
    sleeves_per_carton: int(1, 1e7),
    moq: int(1, 1e9),
    moq_unit: qtyUnit.default("cartons"),
    lead_time: text(80),
    price_mode: z.enum(["show", "from", "request"]).default("request"),
    price: opt(money),
    price_unit: z.enum(["per_piece", "per_100", "per_1000", "per_sleeve", "per_carton"]).default("per_1000"),
    is_published: z.boolean().default(false),
    is_featured: z.boolean().default(false),
    sort_order: z.number().int().optional(),
    seo_title: text(70),
    seo_description: text(170),
    specs: z.array(z.object({ label: z.string().min(1).max(60), value: z.string().min(1).max(200) })).default([]),
    slabs: z
      .array(
        z.object({
          min_qty: z.number().int().min(0),
          max_qty: z.number().int().nullish().transform((v) => v ?? null),
          qty_unit: qtyUnit.default("cartons"),
          price: money,
        }),
      )
      .default([]),
    images: z.array(imageSchema).max(MAX_IMAGES).optional(),
  })
  .refine((p) => p.price_mode === "request" || p.price != null, {
    message: "price is required when price_mode is 'show' or 'from'",
    path: ["price"],
  });

const fileSchema = z.object({
  categories: z.array(categorySchema).default([]),
  products: z.array(productSchema),
});

function fail(message) {
  console.error(`\n✗ ${message}\n`);
  process.exit(1);
}

function parseArgs(argv) {
  const flags = new Set(argv.filter((a) => a.startsWith("--")));
  const folder = argv.find((a) => !a.startsWith("--")) ?? "catalog";
  return { folder: resolve(folder), dryRun: flags.has("--dry-run"), publish: flags.has("--publish") };
}

function loadEnv() {
  for (const f of [".env.local", ".env"]) {
    if (existsSync(f)) {
      try {
        process.loadEnvFile(f);
      } catch {
        /* ignore unreadable env files */
      }
    }
  }
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/+$/, "");
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) fail("NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set in .env.local.");
  return { url, key };
}

/** Reads and checks products.json. Returns readable errors with the product they belong to. */
export function readCatalog(folder) {
  const file = join(folder, "products.json");
  if (!existsSync(file)) {
    fail(`No products.json in ${folder}.\n  Copy catalog/products.example.json to ${file} and fill it in.`);
  }
  let raw;
  try {
    raw = JSON.parse(readFileSync(file, "utf8"));
  } catch (e) {
    fail(`products.json is not valid JSON: ${e.message}`);
  }
  const parsed = fileSchema.safeParse(raw);
  if (!parsed.success) {
    const lines = parsed.error.issues.slice(0, 15).map((i) => {
      const [list, index, ...rest] = i.path;
      const item = typeof index === "number" ? raw?.[list]?.[index] : undefined;
      const where = item ? `${list === "products" ? "product" : "category"} "${item.slug ?? item.name ?? index + 1}"` : String(list ?? "file");
      return `  ${where}${rest.length ? `, ${rest.join(".")}` : ""}: ${i.message}`;
    });
    fail(`products.json has problems:\n${lines.join("\n")}`);
  }
  const data = parsed.data;
  // Which fields each product actually wrote (by slug). Existing products only update these.
  data.given = new Map(
    raw.products.map((r) => [r.slug, new Set(Object.keys(r).filter((k) => r[k] !== null && r[k] !== undefined && r[k] !== ""))]),
  );
  const dupes = (list) => list.map((x) => x.slug).filter((s, i, a) => a.indexOf(s) !== i);
  if (dupes(data.products).length) fail(`Duplicate product slugs: ${[...new Set(dupes(data.products))].join(", ")}`);
  if (dupes(data.categories).length) fail(`Duplicate category slugs: ${[...new Set(dupes(data.categories))].join(", ")}`);
  return data;
}

/** The photo files for a product: listed in the file, or found in images/ by slug (slug.jpg, slug-2.jpg…). */
export function photosFor(product, imagesDir) {
  if (product.images) {
    return product.images.map((img) => {
      const entry = typeof img === "string" ? { file: img } : img;
      const path = join(imagesDir, entry.file);
      if (!existsSync(path)) fail(`Product "${product.slug}": photo not found: images/${entry.file}`);
      return { path, alt: entry.alt ?? product.name };
    });
  }
  if (!existsSync(imagesDir)) return null;
  const found = readdirSync(imagesDir)
    .filter((f) => PHOTO_EXT.test(f))
    .filter((f) => {
      const stem = basename(f, extname(f));
      return stem === product.slug || new RegExp(`^${product.slug}[-_]\\d+$`).test(stem);
    })
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
    .slice(0, MAX_IMAGES);
  return found.length ? found.map((f) => ({ path: join(imagesDir, f), alt: product.name })) : null;
}

async function toWebp(path) {
  const { data, info } = await sharp(path)
    .rotate()
    .resize({ width: MAX_SIDE, height: MAX_SIDE, fit: "inside", withoutEnlargement: true })
    .webp({ quality: 82 })
    .toBuffer({ resolveWithObject: true });
  return { data, width: info.width, height: info.height };
}

async function run() {
  const { folder, dryRun, publish } = parseArgs(process.argv.slice(2));
  const catalog = readCatalog(folder);
  const imagesDir = join(folder, "images");

  const photos = new Map(catalog.products.map((p) => [p.slug, photosFor(p, imagesDir)]));
  const photoCount = [...photos.values()].reduce((n, list) => n + (list?.length ?? 0), 0);
  console.log(`Read ${catalog.categories.length} categories, ${catalog.products.length} products and ${photoCount} photos from ${folder}`);

  if (dryRun) {
    for (const p of catalog.products) {
      const list = photos.get(p.slug);
      console.log(`  ${p.slug}: ${list ? `${list.length} photo(s)` : "keeps existing photos"}${publish || p.is_published ? ", published" : ", draft"}`);
    }
    console.log("\nDry run: nothing was changed.");
    return;
  }

  const { url, key } = loadEnv();
  const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const check = (error, what) => {
    if (error) fail(`${what}: ${error.message}`);
  };

  // Categories: upsert by slug, then map every slug the products use to an id.
  if (catalog.categories.length) {
    const rows = catalog.categories.map((c, i) => ({ ...c, sort_order: c.sort_order ?? i + 1 }));
    const { error } = await db.from("categories").upsert(rows, { onConflict: "slug" });
    check(error, "Saving categories");
  }
  const { data: cats, error: catErr } = await db.from("categories").select("id, slug");
  check(catErr, "Reading categories");
  const catId = new Map(cats.map((c) => [c.slug, c.id]));
  const missing = [...new Set(catalog.products.map((p) => p.category).filter((s) => !catId.has(s)))];
  if (missing.length) fail(`Unknown categories: ${missing.join(", ")}. Add them to "categories" in products.json.`);

  const { data: existing, error: exErr } = await db.from("products").select("id, slug, sort_order");
  check(exErr, "Reading products");
  const bySlug = new Map(existing.map((p) => [p.slug, p]));
  let nextSort = Math.max(0, ...existing.map((p) => p.sort_order)) + 1;

  let created = 0;
  let updated = 0;
  let uploaded = 0;
  for (const p of catalog.products) {
    const { category, specs, slabs, ...fields } = p;
    delete fields.images;
    const before = bySlug.get(p.slug);
    const given = catalog.given.get(p.slug) ?? new Set();
    let id;
    if (before) {
      // Existing product: change only what this file wrote, keep everything else.
      const patch = { category_id: catId.get(category), is_sample: false, deleted_at: null };
      for (const k of Object.keys(fields)) if (given.has(k)) patch[k] = fields[k];
      if (publish) patch.is_published = true;
      const { error } = await db.from("products").update(patch).eq("id", before.id);
      check(error, `Updating "${p.slug}"`);
      id = before.id;
      updated++;
    } else {
      const row = {
        ...fields,
        category_id: catId.get(category),
        is_published: publish || p.is_published,
        is_sample: false,
        sort_order: p.sort_order ?? nextSort++,
      };
      const { data: saved, error } = await db.from("products").insert(row).select("id").single();
      check(error, `Saving "${p.slug}"`);
      id = saved.id;
      created++;
    }

    // Specs and price slabs are replaced as a whole (like the admin form), when the file lists them.
    if (!before || given.has("specs")) {
      check((await db.from("product_specs").delete().eq("product_id", id)).error, `Clearing specs of "${p.slug}"`);
      if (specs.length) {
        const { error: e } = await db.from("product_specs").insert(specs.map((s, i) => ({ ...s, product_id: id, sort_order: i })));
        check(e, `Saving specs of "${p.slug}"`);
      }
    }
    if (!before || given.has("slabs")) {
      check((await db.from("price_slabs").delete().eq("product_id", id)).error, `Clearing prices of "${p.slug}"`);
      if (slabs.length) {
        const { error: e } = await db.from("price_slabs").insert(slabs.map((s, i) => ({ ...s, product_id: id, sort_order: i })));
        check(e, `Saving prices of "${p.slug}"`);
      }
    }

    const list = photos.get(p.slug);
    if (list) {
      const rows = [];
      for (const [i, photo] of list.entries()) {
        const { data, width, height } = await toWebp(photo.path);
        // Named by content, so importing the same photo again reuses the same file.
        const path = `${id}/${createHash("sha256").update(data).digest("hex").slice(0, 20)}.webp`;
        const { error: e } = await db.storage
          .from(BUCKET)
          .upload(path, data, { contentType: "image/webp", cacheControl: "31536000", upsert: true });
        check(e, `Uploading ${basename(photo.path)}`);
        uploaded++;
        rows.push({ product_id: id, path, alt: photo.alt.slice(0, 200), width, height, sort_order: i });
      }
      check((await db.from("product_images").delete().eq("product_id", id)).error, `Clearing photos of "${p.slug}"`);
      check((await db.from("product_images").insert(rows)).error, `Saving photos of "${p.slug}"`);

      // Remove files in this product's folder that are no longer used.
      const { data: files } = await db.storage.from(BUCKET).list(id, { limit: 100 });
      const keep = new Set(rows.map((r) => r.path));
      const stale = (files ?? []).map((f) => `${id}/${f.name}`).filter((f) => !keep.has(f));
      if (stale.length) await db.storage.from(BUCKET).remove(stale);
    }
    console.log(`  ✓ ${p.slug}${list ? ` (${list.length} photo${list.length === 1 ? "" : "s"})` : ""}`);
  }

  console.log(`\nDone: ${created} added, ${updated} updated, ${uploaded} photos uploaded.`);
  console.log("The dev server shows changes within 30 seconds. A production build or the live site shows them within an hour,");
  console.log("or straight away after you save any product in the admin.");
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  run().catch((e) => fail(e instanceof Error ? e.message : String(e)));
}
