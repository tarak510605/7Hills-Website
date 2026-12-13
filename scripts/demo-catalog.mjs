// Fills Supabase with DEMO products and generated product photos, so you can
// see the site with a full catalogue before the real photos and details exist.
//
// Usage:
//   npm run catalog:demo              builds catalog-demo/ and imports it (published)
//   npm run catalog:demo -- --draft   imports the demo products as drafts (admin only)
//   npm run catalog:demo -- --remove  deletes every demo product and its photos
//
// Demo products come from src/lib/data/sample-catalog.json. Their slugs start
// with "demo-" and their descriptions say they are demo items, so they are easy
// to spot and remove. The specs and prices are illustrative, not real figures:
// run --remove before the site goes live.
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { createClient } from "@supabase/supabase-js";
import sharp from "sharp";

const OUT = resolve("catalog-demo");
const SIZE = 1200;
const PREFIX = "demo-";
const BUCKET = "product-images";

/* ── Drawing ─────────────────────────────────────────────────── */

const FINISH = {
  white: { base: "#f4f4f0", rim: "#ffffff", inside: "#dcdcd5", edge: "#c9cac2" },
  "kraft brown": { base: "#b8895a", rim: "#c99b6b", inside: "#8f6740", edge: "#8a6440" },
  black: { base: "#2b2d2c", rim: "#4a4d4b", inside: "#161817", edge: "#121313" },
  silver: { base: "#c8ccd0", rim: "#e3e6e9", inside: "#a9aeb3", edge: "#9097a0" },
  clear: { base: "#e3eef3", rim: "#f6fbfd", inside: "#d2e2ea", edge: "#9fb6c2", clear: true },
};

function finishFor(color) {
  return FINISH[(color ?? "white").toLowerCase()] ?? FINISH.white;
}

const fmt = (n) => Math.round(n * 10) / 10;

/** One upright cup, drawn as a frustum from the product's own dimensions. */
function cup({ cx, ty, top, bottom, height, f, wall, print, uid, opening = true }) {
  const tr = top / 2;
  const br = bottom / 2;
  const by = ty + height;
  const tRy = tr * 0.2;
  const bRy = br * 0.2;
  const body = `M ${fmt(cx - tr)} ${fmt(ty)} L ${fmt(cx - br)} ${fmt(by)} A ${fmt(br)} ${fmt(bRy)} 0 0 0 ${fmt(cx + br)} ${fmt(by)} L ${fmt(cx + tr)} ${fmt(ty)} A ${fmt(tr)} ${fmt(tRy)} 0 0 1 ${fmt(cx - tr)} ${fmt(ty)} Z`;
  const parts = [`<clipPath id="b${uid}"><path d="${body}"/></clipPath>`];
  parts.push(`<path d="${body}" fill="${f.base}" fill-opacity="${f.clear ? 0.55 : 1}"/>`);

  const extras = [];
  if (wall === "ripple") {
    // Vertical flutes, spaced by cosine so they bunch towards the edges like a round wall.
    for (let i = 1; i < 28; i++) {
      const t = -Math.cos((i / 28) * Math.PI);
      extras.push(`<line x1="${fmt(cx + t * tr)}" y1="${fmt(ty)}" x2="${fmt(cx + t * br)}" y2="${fmt(by + bRy)}" stroke="#000" stroke-opacity="0.16" stroke-width="${fmt(top / 140)}"/>`);
    }
  }
  if (print === "printed") {
    // A plain printed band: the generic look of a stock printed cup, no real brand.
    const y1 = ty + height * 0.34;
    const y2 = ty + height * 0.62;
    extras.push(`<rect x="${fmt(cx - tr)}" y="${fmt(y1)}" width="${fmt(top)}" height="${fmt(y2 - y1)}" fill="#1f4d33"/>`);
    extras.push(`<rect x="${fmt(cx - tr)}" y="${fmt(y1 + (y2 - y1) * 0.42)}" width="${fmt(top)}" height="${fmt((y2 - y1) * 0.16)}" fill="#d2da3a"/>`);
  }
  if (wall === "double") {
    // The outer wall stops just under the rim.
    const y = ty + height * 0.07;
    const r = tr - (tr - br) * 0.07;
    extras.push(`<path d="M ${fmt(cx - r)} ${fmt(y)} A ${fmt(r)} ${fmt(r * 0.2)} 0 0 0 ${fmt(cx + r)} ${fmt(y)}" fill="none" stroke="#000" stroke-opacity="0.35" stroke-width="${fmt(top / 120)}"/>`);
  }
  // Round-body shading: dark edges, a soft highlight left of centre.
  extras.push(`<rect x="${fmt(cx - tr)}" y="${fmt(ty - tRy)}" width="${fmt(top)}" height="${fmt(height + tRy + bRy * 2)}" fill="url(#shade)"/>`);
  parts.push(`<g clip-path="url(#b${uid})">${extras.join("")}</g>`);
  parts.push(`<path d="${body}" fill="none" stroke="${f.edge}" stroke-opacity="${f.clear ? 0.9 : 0.35}" stroke-width="${fmt(top / 220)}"/>`);

  if (opening) {
    parts.push(`<ellipse cx="${fmt(cx)}" cy="${fmt(ty)}" rx="${fmt(tr)}" ry="${fmt(tRy)}" fill="${f.inside}" fill-opacity="${f.clear ? 0.6 : 1}"/>`);
    parts.push(`<ellipse cx="${fmt(cx)}" cy="${fmt(ty + tRy * 0.25)}" rx="${fmt(tr * 0.96)}" ry="${fmt(tRy * 0.8)}" fill="url(#inner)"/>`);
  }
  // Rolled rim. In a stack, the back of a lower cup's rim is hidden behind the cup inside it.
  parts.push(
    opening
      ? `<ellipse cx="${fmt(cx)}" cy="${fmt(ty)}" rx="${fmt(tr)}" ry="${fmt(tRy)}" fill="none" stroke="${f.rim}" stroke-width="${fmt(top / 40)}"/>`
      : `<path d="M ${fmt(cx - tr)} ${fmt(ty)} A ${fmt(tr)} ${fmt(tRy)} 0 0 0 ${fmt(cx + tr)} ${fmt(ty)}" fill="none" stroke="${f.rim}" stroke-width="${fmt(top / 40)}"/>`,
  );
  parts.push(`<path d="M ${fmt(cx - tr)} ${fmt(ty)} A ${fmt(tr)} ${fmt(tRy)} 0 0 0 ${fmt(cx + tr)} ${fmt(ty)}" fill="none" stroke="#000" stroke-opacity="0.12" stroke-width="${fmt(top / 120)}" transform="translate(0 ${fmt(top / 70)})"/>`);
  return parts.join("");
}

/** One plate seen from a low angle. */
function plate({ cx, cy, width, depth, f, uid }) {
  const rx = width / 2;
  const ry = rx * 0.32;
  const d = Math.max(depth, width * 0.035);
  return [
    `<ellipse cx="${fmt(cx)}" cy="${fmt(cy + d)}" rx="${fmt(rx * 0.97)}" ry="${fmt(ry * 0.97)}" fill="${f.edge}"/>`,
    `<ellipse cx="${fmt(cx)}" cy="${fmt(cy)}" rx="${fmt(rx)}" ry="${fmt(ry)}" fill="${f.rim}"/>`,
    `<ellipse cx="${fmt(cx)}" cy="${fmt(cy + d * 0.35)}" rx="${fmt(rx * 0.72)}" ry="${fmt(ry * 0.72)}" fill="${f.base}"/>`,
    `<ellipse cx="${fmt(cx)}" cy="${fmt(cy + d * 0.35)}" rx="${fmt(rx * 0.72)}" ry="${fmt(ry * 0.72)}" fill="url(#well${uid})"/>`,
    `<radialGradient id="well${uid}" cx="0.4" cy="0.35" r="0.8"><stop offset="0" stop-color="#fff" stop-opacity="0.35"/><stop offset="1" stop-color="#000" stop-opacity="0.1"/></radialGradient>`,
    `<ellipse cx="${fmt(cx)}" cy="${fmt(cy)}" rx="${fmt(rx)}" ry="${fmt(ry)}" fill="none" stroke="#000" stroke-opacity="0.12" stroke-width="2"/>`,
  ].join("");
}

const DEFS = `<defs>
  <linearGradient id="shade" x1="0" x2="1" y1="0" y2="0">
    <stop offset="0" stop-color="#000" stop-opacity="0.32"/>
    <stop offset="0.18" stop-color="#000" stop-opacity="0.08"/>
    <stop offset="0.36" stop-color="#fff" stop-opacity="0.28"/>
    <stop offset="0.55" stop-color="#fff" stop-opacity="0.04"/>
    <stop offset="0.85" stop-color="#000" stop-opacity="0.14"/>
    <stop offset="1" stop-color="#000" stop-opacity="0.34"/>
  </linearGradient>
  <linearGradient id="inner" x1="0" x2="0" y1="0" y2="1">
    <stop offset="0" stop-color="#000" stop-opacity="0.28"/>
    <stop offset="1" stop-color="#000" stop-opacity="0"/>
  </linearGradient>
  <filter id="soft" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="14"/></filter>
</defs>`;

const shadow = (cx, cy, rx) =>
  `<ellipse cx="${fmt(cx)}" cy="${fmt(cy)}" rx="${fmt(rx)}" ry="${fmt(rx * 0.16)}" fill="#000" fill-opacity="0.2" filter="url(#soft)"/>`;

/** view 1: the product on its own. view 2: a nested stack (cups) or a pile (plates). */
export function productSvg(p, view = 1) {
  const f = finishFor(p.color);
  const body = [];
  if (p.top_diameter_mm && !p.bottom_diameter_mm) {
    const width = SIZE * 0.72;
    const depth = (p.height_mm ?? 15) * (width / p.top_diameter_mm) * 0.5;
    const count = view === 2 ? 5 : 1;
    const step = depth * 0.9;
    const cy = SIZE / 2 - ((count - 1) * step) / 2;
    body.push(shadow(SIZE / 2, cy + (count - 1) * step + depth + width * 0.12, width * 0.48));
    for (let i = count - 1; i >= 0; i--) body.push(plate({ cx: SIZE / 2, cy: cy + i * step, width, depth, f, uid: `${view}${i}` }));
  } else {
    const top = p.top_diameter_mm ?? 80;
    const bottom = p.bottom_diameter_mm ?? top * 0.7;
    const height = p.height_mm ?? top * 1.2;
    const count = view === 2 ? 4 : 1;
    const step = height * 0.13;
    // Fit the whole drawing (rim ellipse to stacked base) into 74% of the frame.
    const totalH = height + (count - 1) * step + top * 0.2 + bottom * 0.2;
    const scale = Math.min((SIZE * 0.74) / totalH, (SIZE * 0.62) / top);
    const w = top * scale;
    const h = height * scale;
    const ty = (SIZE - totalH * scale) / 2 + w * 0.1;
    body.push(shadow(SIZE / 2, ty + h + (count - 1) * step * scale + bottom * scale * 0.08, bottom * scale * 0.62));
    // Innermost (highest) cup first; each lower cup wraps the one above it.
    for (let i = 0; i < count; i++) {
      body.push(
        cup({
          cx: SIZE / 2,
          ty: ty + i * step * scale,
          top: w,
          bottom: bottom * scale,
          height: h,
          f,
          wall: p.wall_type,
          print: p.print_type,
          uid: `${view}${i}`,
          opening: i === 0,
        }),
      );
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}" viewBox="0 0 ${SIZE} ${SIZE}">${DEFS}<rect width="100%" height="100%" fill="#ffffff"/>${body.join("")}</svg>`;
}

/* ── Build, import, remove ───────────────────────────────────── */

async function build({ draft }) {
  const sample = JSON.parse(readFileSync("src/lib/data/sample-catalog.json", "utf8"));
  rmSync(OUT, { recursive: true, force: true });
  mkdirSync(join(OUT, "images"), { recursive: true });

  const products = [];
  for (const p of sample.products) {
    const slug = `${PREFIX}${p.slug}`;
    const images = [];
    for (const view of [1, 2]) {
      const file = `${slug}-${view}.webp`;
      await sharp(Buffer.from(productSvg(p, view))).webp({ quality: 86 }).toFile(join(OUT, "images", file));
      images.push({ file, alt: view === 1 ? `${p.name} (demo image)` : `A stack of ${p.name} (demo image)` });
    }
    const { slabs, specs, ...rest } = p;
    delete rest.id;
    products.push({
      ...rest,
      slug,
      description: `Demo product with illustrative specs and prices, not real 7 Hills figures. ${p.description ?? ""}`.trim().slice(0, 5000),
      is_published: !draft,
      slabs,
      specs,
      images,
    });
  }
  const categories = sample.categories.map((c) => ({ slug: c.slug, name: c.name, description: c.description, kind: c.kind, sort_order: c.sort_order }));
  writeFileSync(join(OUT, "products.json"), JSON.stringify({ categories, products }, null, 2));
  console.log(`Built ${products.length} demo products with ${products.length * 2} images in catalog-demo/\n`);
}

async function remove() {
  for (const f of [".env.local", ".env"]) if (existsSync(f)) process.loadEnvFile(f);
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/+$/, "");
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set in .env.local.");
  const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });

  const { data, error } = await db.from("products").select("id, slug").like("slug", `${PREFIX}%`);
  if (error) throw new Error(error.message);
  if (!data.length) return console.log("No demo products found.");
  const ids = data.map((p) => p.id);
  const { data: imgs } = await db.from("product_images").select("path").in("product_id", ids);
  const paths = (imgs ?? []).map((i) => i.path);
  for (let i = 0; i < paths.length; i += 100) await db.storage.from(BUCKET).remove(paths.slice(i, i + 100));
  const { error: delErr } = await db.from("products").delete().in("id", ids);
  if (delErr) throw new Error(delErr.message);
  console.log(`Removed ${data.length} demo products and ${paths.length} images.`);
  console.log("Categories are kept. Delete them in the admin if you don't need them.");
}

async function main() {
  const args = new Set(process.argv.slice(2));
  if (args.has("--remove")) return remove();
  await build({ draft: args.has("--draft") });
  if (args.has("--build-only")) return;
  const r = spawnSync(process.execPath, ["scripts/import-catalog.mjs", OUT], { stdio: "inherit" });
  if (r.status !== 0) process.exit(r.status ?? 1);
  if (!args.has("--draft")) console.log("\nDemo products are published. Run `npm run catalog:demo -- --remove` before launch.");
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  main().catch((e) => {
    console.error(`\n✗ ${e instanceof Error ? e.message : e}\n`);
    process.exit(1);
  });
}
