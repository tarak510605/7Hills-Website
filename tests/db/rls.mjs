// Database security test: runs the real migration + seed in embedded Postgres (PGlite)
// with a minimal Supabase stub (auth.jwt, storage, roles), then checks RLS and RPCs
// as an anonymous visitor, a signed-in non-owner and the owner. Run: npm run test:db
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";

const db = new PGlite();
const ok = (label) => console.log("  ✓", label);
const fail = (label, e) => { console.log("  ✗", label, "→", e?.message ?? e); process.exitCode = 1; };

async function expectOk(label, fn) { try { await fn(); ok(label); } catch (e) { fail(label, e); } }
async function expectError(label, fn, re) {
  try { await fn(); fail(label, "expected an error"); }
  catch (e) {
    if (re && !re.test(e.message)) fail(label, `wrong error: ${e.message}`);
    else ok(`${label} (blocked: ${e.message.slice(0, 70)})`);
  }
}

await db.exec(`
  create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
  create schema auth;
  create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb $$;
  create schema storage;
  create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
  create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text);
  alter table storage.objects enable row level security;
  grant usage on schema public, auth, storage to anon, authenticated, service_role;
  grant execute on all functions in schema auth to anon, authenticated, service_role;
  alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
  alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
`);
console.log("Migration");
await expectOk("0001_init.sql applies", () => db.exec(readFileSync("./supabase/migrations/0001_init.sql", "utf8")));
await expectOk("seed.sql applies", () => db.exec(readFileSync("./supabase/seed.sql", "utf8")));
await db.exec(`grant select, insert, update, delete on all tables in schema public to authenticated, service_role; grant select on all tables in schema public to anon; revoke insert, update, delete on all tables in schema public from anon;`);

const as = async (role, claims, sql, params) => {
  await db.exec(`reset role; select set_config('request.jwt.claims', '${JSON.stringify(claims)}', false); set role ${role};`);
  try { return await db.query(sql, params); } finally { await db.exec("reset role;"); }
};
const ANON = ["anon", {}];
const STRANGER = ["authenticated", { sub: "u1", role: "authenticated", app_metadata: {} }];
const OWNER = ["authenticated", { sub: "u2", role: "authenticated", app_metadata: { role: "owner" } }];

console.log("Anonymous visitor");
await expectOk("sees 0 products while all are unpublished samples", async () => {
  const r = await as(...ANON, "select count(*)::int n from products");
  if (r.rows[0].n !== 0) throw new Error(`saw ${r.rows[0].n}`);
});
await expectOk("can read categories", async () => {
  const r = await as(...ANON, "select count(*)::int n from categories");
  if (r.rows[0].n !== 3) throw new Error(`saw ${r.rows[0].n}`);
});
await expectError("cannot insert an enquiry directly", () => as(...ANON, "insert into enquiries (reference,name,phone,email,city,consent_at) values ('x','ab','1','a@b.c','c',now())"));
await expectOk("cannot read enquiries (0 rows)", async () => {
  await db.exec("insert into enquiries (reference,name,phone,email,city,consent_at) values ('7H-TEST-0001','Asha','9876543210','a@b.c','Tirupati',now())");
  const r = await as(...ANON, "select count(*)::int n from enquiries");
  if (r.rows[0].n !== 0) throw new Error(`saw ${r.rows[0].n}`);
});
await expectOk("cannot read private notification settings", async () => {
  const r = await as(...ANON, "select count(*)::int n from settings where key='notifications'");
  if (r.rows[0].n !== 0) throw new Error("leaked");
});
await expectError("cannot call hit_rate_limit", () => as(...ANON, "select public.hit_rate_limit('x', 60, 5)"));
await expectError("cannot call save_product", () => as(...ANON, "select public.save_product('{}'::jsonb)"));

console.log("Signed-in user who is NOT the owner");
await expectOk("cannot read enquiries", async () => {
  const r = await as(...STRANGER, "select count(*)::int n from enquiries");
  if (r.rows[0].n !== 0) throw new Error(`saw ${r.rows[0].n}`);
});
await expectOk("cannot update products (0 rows affected)", async () => {
  const r = await as(...STRANGER, "update products set name='hacked' returning id");
  if (r.rows.length) throw new Error("updated rows");
});
await expectError("cannot save_product", () => as(...STRANGER, "select public.save_product($1::jsonb)", [JSON.stringify({ id: "00000000-0000-4000-8000-000000000101" })]), /not allowed/);

console.log("Owner");
await expectOk("reads enquiries", async () => {
  const r = await as(...OWNER, "select count(*)::int n from enquiries");
  if (r.rows[0].n !== 1) throw new Error(`saw ${r.rows[0].n}`);
});
await expectError("cannot publish a SAMPLE product", () => as(...OWNER, "update products set is_published=true where id='00000000-0000-4000-8000-000000000101'"), /sample_never_published/);
const p = {
  id: "11111111-1111-4111-8111-111111111111", slug: "real-150ml", name: "Real 150 ml", category_id: "00000000-0000-4000-8000-0000000000c1",
  short_description: "", description: null, capacity_ml: 150, gsm: 210, wall_type: "single", material: "Board", color: "White", print_type: "plain",
  temperature: "hot", usage_tags: ["tea", "coffee"], top_diameter_mm: 70.5, bottom_diameter_mm: 50, height_mm: 70, pieces_per_sleeve: 50,
  sleeves_per_carton: 40, moq: 1, moq_unit: "cartons", lead_time: "", price_mode: "show", price: "410.50", price_unit: "per_1000",
  is_published: true, is_sample: false, is_featured: true, seo_title: "", seo_description: "",
  specs: [{ label: "Coating", value: "PE" }], slabs: [{ min_qty: 1, max_qty: 9, qty_unit: "cartons", price: "410.50" }, { min_qty: 10, max_qty: null, qty_unit: "cartons", price: "399" }],
  images: [{ id: "22222222-2222-4222-8222-222222222222", path: "x/a.webp", alt: "Cup", width: 800, height: 800 }],
};
await expectOk("save_product creates a product with specs, slabs and images", async () => {
  await as(...OWNER, "select public.save_product($1::jsonb)", [JSON.stringify(p)]);
  const r = await db.query("select price::text, (select count(*)::int from price_slabs where product_id=$1) s, (select count(*)::int from product_images where product_id=$1) i, usage_tags from products where id=$1", [p.id]);
  const row = r.rows[0];
  if (row.price !== "410.50" || row.s !== 2 || row.i !== 1 || row.usage_tags.length !== 2) throw new Error(JSON.stringify(row));
});
await expectOk("save_product updates and replaces children atomically", async () => {
  await as(...OWNER, "select public.save_product($1::jsonb)", [JSON.stringify({ ...p, name: "Renamed", slabs: [], images: [] })]);
  const r = await db.query("select name, (select count(*)::int from price_slabs where product_id=$1) s, (select count(*)::int from product_images where product_id=$1) i from products where id=$1", [p.id]);
  if (r.rows[0].name !== "Renamed" || r.rows[0].s !== 0 || r.rows[0].i !== 0) throw new Error(JSON.stringify(r.rows[0]));
});
await expectError("rejects a shown price without a value", () => as(...OWNER, "select public.save_product($1::jsonb)", [JSON.stringify({ ...p, price: null })]), /price_required_when_shown/);
await expectOk("anon now sees exactly the 1 published product + its specs", async () => {
  const r = await as(...ANON, "select (select count(*)::int from products) p, (select count(*)::int from product_specs) s");
  if (r.rows[0].p !== 1 || r.rows[0].s !== 1) throw new Error(JSON.stringify(r.rows[0]));
});
await expectOk("reorder_products works for owner", async () => {
  await as(...OWNER, "select public.reorder_products($1::uuid[])", [[p.id, "00000000-0000-4000-8000-000000000101"]]);
  const r = await db.query("select sort_order from products where id=$1", [p.id]);
  if (r.rows[0].sort_order !== 1) throw new Error(JSON.stringify(r.rows[0]));
});
await expectOk("soft-deleted products disappear for anon", async () => {
  await as(...OWNER, "update products set deleted_at=now() where id=$1", [p.id]);
  const r = await as(...ANON, "select count(*)::int n from products");
  if (r.rows[0].n !== 0) throw new Error(`saw ${r.rows[0].n}`);
});
await expectOk("owner can update enquiry status & notes", async () => {
  const r = await as(...OWNER, "update enquiries set status='quoted', owner_notes='Quoted 410' returning status");
  if (r.rows[0]?.status !== "quoted") throw new Error("not updated");
});
await expectError("GSTIN format enforced", () => db.query("insert into enquiries (reference,name,phone,email,city,consent_at,gstin) values ('7H-TEST-0002','Asha','1','a@b.c','c',now(),'BAD')"), /gstin/);

console.log("Rate limiting (service role)");
await expectOk("allows 3 then blocks the 4th within a window", async () => {
  const results = [];
  for (let i = 0; i < 4; i++) results.push((await as("service_role", {}, "select public.hit_rate_limit('enquiry:abc', 600, 3) ok")).rows[0].ok);
  if (JSON.stringify(results) !== "[true,true,true,false]") throw new Error(JSON.stringify(results));
});
console.log(process.exitCode ? "\nSOME CHECKS FAILED" : "\nAll database checks passed");
