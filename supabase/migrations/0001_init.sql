-- ════════════════════════════════════════════════════════════════
-- 7 Hills Paper Products: initial schema
-- Run once in Supabase → SQL Editor (or `supabase db push`).
-- Then run supabase/seed.sql to load the SAMPLE catalog (optional).
--
-- Security model
--   • Row Level Security is ON for every table.
--   • Anonymous visitors can only READ published, non-deleted products
--     (and their images/specs/slabs), categories and public settings.
--   • Enquiries are written ONLY by the server (service-role key) after
--     validation, captcha and rate limiting. There is no anon insert policy.
--   • The owner is an authenticated user whose app_metadata.role = 'owner'
--     (set by SQL, see README). Public sign-ups must be disabled.
-- ════════════════════════════════════════════════════════════════

-- gen_random_uuid() is built into Postgres 13+, no extension needed.

-- ── Helpers ────────────────────────────────────────────────────
create or replace function public.is_owner()
returns boolean
language sql
stable
set search_path = ''
as $$
  select coalesce((auth.jwt() -> 'app_metadata' ->> 'role') = 'owner', false);
$$;

create or replace function public.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ── Enums ──────────────────────────────────────────────────────
create type public.wall_type as enum ('single', 'double', 'ripple');
create type public.price_mode as enum ('show', 'from', 'request');
create type public.price_unit as enum ('per_1000', 'per_carton', 'per_piece');
create type public.qty_unit as enum ('pieces', 'sleeves', 'cartons');
create type public.temperature as enum ('hot', 'cold', 'both');
create type public.print_type as enum ('plain', 'printed', 'custom');
create type public.category_kind as enum ('cup', 'plate', 'plastic-cup', 'other');
create type public.enquiry_status as enum ('new', 'contacted', 'quoted', 'won', 'lost');
create type public.enquiry_kind as enum ('catalog', 'custom_print');

-- ── Categories ─────────────────────────────────────────────────
create table public.categories (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null check (char_length(name) between 1 and 80),
  description text check (char_length(description) <= 600),
  kind public.category_kind not null default 'cup',
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index categories_sort_idx on public.categories (sort_order);
create trigger categories_touch before update on public.categories
  for each row execute function public.touch_updated_at();

-- ── Products ───────────────────────────────────────────────────
create table public.products (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null check (char_length(name) between 1 and 120),
  category_id uuid not null references public.categories (id) on delete restrict,
  short_description text check (char_length(short_description) <= 300),
  description text check (char_length(description) <= 5000),

  capacity_ml integer check (capacity_ml between 1 and 10000),
  gsm integer check (gsm between 20 and 1000),
  wall_type public.wall_type,
  material text check (char_length(material) <= 80),
  color text check (char_length(color) <= 60),
  print_type public.print_type not null default 'plain',
  temperature public.temperature,
  usage_tags text[] not null default '{}',

  top_diameter_mm numeric(7, 1) check (top_diameter_mm > 0),
  bottom_diameter_mm numeric(7, 1) check (bottom_diameter_mm > 0),
  height_mm numeric(7, 1) check (height_mm > 0),

  pieces_per_sleeve integer check (pieces_per_sleeve > 0),
  sleeves_per_carton integer check (sleeves_per_carton > 0),
  moq integer check (moq > 0),
  moq_unit public.qty_unit not null default 'cartons',
  lead_time text check (char_length(lead_time) <= 80),

  price_mode public.price_mode not null default 'request',
  price numeric(12, 2) check (price >= 0),
  price_unit public.price_unit not null default 'per_1000',

  is_published boolean not null default false,
  is_sample boolean not null default false,
  is_featured boolean not null default false,
  sort_order integer not null default 0,

  seo_title text check (char_length(seo_title) <= 70),
  seo_description text check (char_length(seo_description) <= 170),

  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  -- SAMPLE products can never be published by accident.
  constraint sample_never_published check (not (is_sample and is_published)),
  -- A shown price needs a value.
  constraint price_required_when_shown check (price_mode = 'request' or price is not null)
);
create index products_public_idx on public.products (category_id, sort_order)
  where is_published and deleted_at is null;
create index products_updated_idx on public.products (updated_at desc);
create index products_usage_idx on public.products using gin (usage_tags);
create trigger products_touch before update on public.products
  for each row execute function public.touch_updated_at();

-- ── Product images ─────────────────────────────────────────────
create table public.product_images (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete cascade,
  path text not null check (char_length(path) <= 300),
  alt text not null default '' check (char_length(alt) <= 200),
  width integer,
  height integer,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);
create index product_images_product_idx on public.product_images (product_id, sort_order);

-- ── Custom key-value specs ─────────────────────────────────────
create table public.product_specs (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete cascade,
  label text not null check (char_length(label) between 1 and 60),
  value text not null check (char_length(value) between 1 and 200),
  sort_order integer not null default 0
);
create index product_specs_product_idx on public.product_specs (product_id, sort_order);

-- ── Indicative price slabs ─────────────────────────────────────
create table public.price_slabs (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete cascade,
  min_qty integer not null check (min_qty >= 0),
  max_qty integer check (max_qty is null or max_qty >= min_qty),
  qty_unit public.qty_unit not null default 'cartons',
  price numeric(12, 2) not null check (price >= 0),
  sort_order integer not null default 0
);
create index price_slabs_product_idx on public.price_slabs (product_id, min_qty);

-- ── Enquiries ──────────────────────────────────────────────────
create table public.enquiries (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique,
  kind public.enquiry_kind not null default 'catalog',
  status public.enquiry_status not null default 'new',
  is_read boolean not null default false,

  name text not null check (char_length(name) between 2 and 100),
  company text check (char_length(company) <= 120),
  phone text not null check (char_length(phone) <= 20),
  email text not null check (char_length(email) <= 254),
  city text not null check (char_length(city) <= 80),
  gstin text check (gstin is null or gstin ~ '^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$'),
  message text check (char_length(message) <= 2000),
  consent_at timestamptz not null,

  print_cup_size text check (char_length(print_cup_size) <= 80),
  print_quantity text check (char_length(print_quantity) <= 80),
  print_colors text check (char_length(print_colors) <= 80),
  print_timeline text check (char_length(print_timeline) <= 80),
  artwork_path text check (char_length(artwork_path) <= 300),

  owner_notes text check (char_length(owner_notes) <= 5000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index enquiries_created_idx on public.enquiries (created_at desc);
create index enquiries_status_idx on public.enquiries (status, created_at desc);
create index enquiries_unread_idx on public.enquiries (is_read) where not is_read;
create trigger enquiries_touch before update on public.enquiries
  for each row execute function public.touch_updated_at();

create table public.enquiry_items (
  id uuid primary key default gen_random_uuid(),
  enquiry_id uuid not null references public.enquiries (id) on delete cascade,
  product_id uuid references public.products (id) on delete set null,
  -- Snapshots so the enquiry still reads correctly if the product changes later.
  product_name text not null check (char_length(product_name) <= 120),
  product_slug text,
  quantity integer not null check (quantity > 0),
  unit public.qty_unit not null,
  note text check (char_length(note) <= 300),
  sort_order integer not null default 0
);
create index enquiry_items_enquiry_idx on public.enquiry_items (enquiry_id, sort_order);
create index enquiry_items_product_idx on public.enquiry_items (product_id);

-- ── Settings (key → JSON) ──────────────────────────────────────
create table public.settings (
  key text primary key check (key ~ '^[a-z_]+$'),
  value jsonb not null,
  is_public boolean not null default true,
  updated_at timestamptz not null default now()
);
create trigger settings_touch before update on public.settings
  for each row execute function public.touch_updated_at();

-- ── Rate limiting (server only; stores salted IP hashes, never raw IPs) ──
create table public.rate_limits (
  bucket text not null,
  window_start timestamptz not null,
  hits integer not null default 1,
  primary key (bucket, window_start)
);

create or replace function public.hit_rate_limit(p_bucket text, p_window_seconds integer, p_max integer)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  w timestamptz := to_timestamp(floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds);
  n integer;
begin
  insert into public.rate_limits (bucket, window_start, hits)
  values (p_bucket, w, 1)
  on conflict (bucket, window_start) do update set hits = public.rate_limits.hits + 1
  returning hits into n;
  -- Opportunistic cleanup of old windows.
  delete from public.rate_limits where window_start < now() - interval '2 days';
  return n <= p_max;
end;
$$;
revoke all on function public.hit_rate_limit(text, integer, integer) from public, anon, authenticated;
grant execute on function public.hit_rate_limit(text, integer, integer) to service_role;

-- Atomic product reorder for the admin drag-and-drop list.
create or replace function public.reorder_products(p_ids uuid[])
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if not public.is_owner() then
    raise exception 'not allowed';
  end if;
  update public.products p
     set sort_order = o.ord
    from unnest(p_ids) with ordinality as o(id, ord)
   where p.id = o.id;
end;
$$;
revoke all on function public.reorder_products(uuid[]) from public, anon;
grant execute on function public.reorder_products(uuid[]) to authenticated;

-- Atomic product save for the admin editor: upserts the product and replaces
-- its custom specs, price slabs and image list in one transaction.
create or replace function public.save_product(p jsonb)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  pid uuid := (p ->> 'id')::uuid;
begin
  if not public.is_owner() then
    raise exception 'not allowed';
  end if;

  insert into public.products as t (
    id, slug, name, category_id, short_description, description,
    capacity_ml, gsm, wall_type, material, color, print_type, temperature, usage_tags,
    top_diameter_mm, bottom_diameter_mm, height_mm,
    pieces_per_sleeve, sleeves_per_carton, moq, moq_unit, lead_time,
    price_mode, price, price_unit,
    is_published, is_sample, is_featured, sort_order, seo_title, seo_description
  ) values (
    pid, p ->> 'slug', p ->> 'name', (p ->> 'category_id')::uuid,
    nullif(p ->> 'short_description', ''), nullif(p ->> 'description', ''),
    (p ->> 'capacity_ml')::integer, (p ->> 'gsm')::integer,
    (p ->> 'wall_type')::public.wall_type, nullif(p ->> 'material', ''), nullif(p ->> 'color', ''),
    (p ->> 'print_type')::public.print_type, (p ->> 'temperature')::public.temperature,
    coalesce(array(select jsonb_array_elements_text(p -> 'usage_tags')), '{}'),
    (p ->> 'top_diameter_mm')::numeric, (p ->> 'bottom_diameter_mm')::numeric, (p ->> 'height_mm')::numeric,
    (p ->> 'pieces_per_sleeve')::integer, (p ->> 'sleeves_per_carton')::integer,
    (p ->> 'moq')::integer, (p ->> 'moq_unit')::public.qty_unit, nullif(p ->> 'lead_time', ''),
    (p ->> 'price_mode')::public.price_mode, (p ->> 'price')::numeric, (p ->> 'price_unit')::public.price_unit,
    coalesce((p ->> 'is_published')::boolean, false), coalesce((p ->> 'is_sample')::boolean, false),
    coalesce((p ->> 'is_featured')::boolean, false),
    coalesce((p ->> 'sort_order')::integer, (select coalesce(max(sort_order), 0) + 1 from public.products)),
    nullif(p ->> 'seo_title', ''), nullif(p ->> 'seo_description', '')
  )
  on conflict (id) do update set
    slug = excluded.slug, name = excluded.name, category_id = excluded.category_id,
    short_description = excluded.short_description, description = excluded.description,
    capacity_ml = excluded.capacity_ml, gsm = excluded.gsm, wall_type = excluded.wall_type,
    material = excluded.material, color = excluded.color, print_type = excluded.print_type,
    temperature = excluded.temperature, usage_tags = excluded.usage_tags,
    top_diameter_mm = excluded.top_diameter_mm, bottom_diameter_mm = excluded.bottom_diameter_mm,
    height_mm = excluded.height_mm, pieces_per_sleeve = excluded.pieces_per_sleeve,
    sleeves_per_carton = excluded.sleeves_per_carton, moq = excluded.moq, moq_unit = excluded.moq_unit,
    lead_time = excluded.lead_time, price_mode = excluded.price_mode, price = excluded.price,
    price_unit = excluded.price_unit, is_published = excluded.is_published, is_sample = excluded.is_sample,
    is_featured = excluded.is_featured, seo_title = excluded.seo_title, seo_description = excluded.seo_description;

  delete from public.product_specs where product_id = pid;
  insert into public.product_specs (product_id, label, value, sort_order)
  select pid, s ->> 'label', s ->> 'value', (o - 1)::integer
    from jsonb_array_elements(coalesce(p -> 'specs', '[]')) with ordinality as x(s, o);

  delete from public.price_slabs where product_id = pid;
  insert into public.price_slabs (product_id, min_qty, max_qty, qty_unit, price, sort_order)
  select pid, (s ->> 'min_qty')::integer, (s ->> 'max_qty')::integer, (s ->> 'qty_unit')::public.qty_unit,
         (s ->> 'price')::numeric, (o - 1)::integer
    from jsonb_array_elements(coalesce(p -> 'slabs', '[]')) with ordinality as x(s, o);

  delete from public.product_images
   where product_id = pid
     and id not in (select (i ->> 'id')::uuid from jsonb_array_elements(coalesce(p -> 'images', '[]')) as i);
  insert into public.product_images (id, product_id, path, alt, width, height, sort_order)
  select (i ->> 'id')::uuid, pid, i ->> 'path', coalesce(i ->> 'alt', ''),
         (i ->> 'width')::integer, (i ->> 'height')::integer, (o - 1)::integer
    from jsonb_array_elements(coalesce(p -> 'images', '[]')) with ordinality as x(i, o)
  on conflict (id) do update set alt = excluded.alt, sort_order = excluded.sort_order,
    width = excluded.width, height = excluded.height;

  return pid;
end;
$$;
revoke all on function public.save_product(jsonb) from public, anon;
grant execute on function public.save_product(jsonb) to authenticated;

-- Lightweight keep-alive used by the scheduled Netlify function.
create or replace function public.ping()
returns text
language sql
stable
set search_path = ''
as $$ select 'ok'::text; $$;
grant execute on function public.ping() to anon, authenticated;

-- ════════════════════════════════════════════════════════════════
-- Row Level Security
-- ════════════════════════════════════════════════════════════════
alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.product_images enable row level security;
alter table public.product_specs enable row level security;
alter table public.price_slabs enable row level security;
alter table public.enquiries enable row level security;
alter table public.enquiry_items enable row level security;
alter table public.settings enable row level security;
alter table public.rate_limits enable row level security;

-- Public read
create policy "public reads categories" on public.categories
  for select to anon, authenticated using (true);

create policy "public reads published products" on public.products
  for select to anon, authenticated
  using (is_published and deleted_at is null);

create policy "public reads images of published products" on public.product_images
  for select to anon, authenticated
  using (exists (select 1 from public.products p
                 where p.id = product_id and p.is_published and p.deleted_at is null));

create policy "public reads specs of published products" on public.product_specs
  for select to anon, authenticated
  using (exists (select 1 from public.products p
                 where p.id = product_id and p.is_published and p.deleted_at is null));

create policy "public reads slabs of published products" on public.price_slabs
  for select to anon, authenticated
  using (exists (select 1 from public.products p
                 where p.id = product_id and p.is_published and p.deleted_at is null));

create policy "public reads public settings" on public.settings
  for select to anon, authenticated using (is_public);

-- Owner: full access
create policy "owner manages categories" on public.categories
  for all to authenticated using (public.is_owner()) with check (public.is_owner());
create policy "owner manages products" on public.products
  for all to authenticated using (public.is_owner()) with check (public.is_owner());
create policy "owner manages images" on public.product_images
  for all to authenticated using (public.is_owner()) with check (public.is_owner());
create policy "owner manages specs" on public.product_specs
  for all to authenticated using (public.is_owner()) with check (public.is_owner());
create policy "owner manages slabs" on public.price_slabs
  for all to authenticated using (public.is_owner()) with check (public.is_owner());
create policy "owner manages settings" on public.settings
  for all to authenticated using (public.is_owner()) with check (public.is_owner());

-- Enquiries: owner may read and update (status, notes). No insert/delete for anyone
-- but the service role, which bypasses RLS from the server route.
create policy "owner reads enquiries" on public.enquiries
  for select to authenticated using (public.is_owner());
create policy "owner updates enquiries" on public.enquiries
  for update to authenticated using (public.is_owner()) with check (public.is_owner());
create policy "owner reads enquiry items" on public.enquiry_items
  for select to authenticated using (public.is_owner());
-- rate_limits: no policies → only the service role can touch it.

-- Column privileges: anon never needs to write anything.
revoke insert, update, delete on all tables in schema public from anon;

-- ════════════════════════════════════════════════════════════════
-- Storage
-- ════════════════════════════════════════════════════════════════
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('product-images', 'product-images', true, 5242880, array['image/webp', 'image/jpeg', 'image/png', 'image/avif']),
  ('enquiry-attachments', 'enquiry-attachments', false, 4194304,
   array['application/pdf', 'image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do nothing;

-- Product images: anyone can view (public bucket); only the owner can write.
create policy "owner uploads product images" on storage.objects
  for insert to authenticated with check (bucket_id = 'product-images' and public.is_owner());
create policy "owner updates product images" on storage.objects
  for update to authenticated using (bucket_id = 'product-images' and public.is_owner());
create policy "owner deletes product images" on storage.objects
  for delete to authenticated using (bucket_id = 'product-images' and public.is_owner());

-- Enquiry attachments: written by the server (service role); only the owner can read.
create policy "owner reads attachments" on storage.objects
  for select to authenticated using (bucket_id = 'enquiry-attachments' and public.is_owner());

-- ════════════════════════════════════════════════════════════════
-- Default settings (claim-free; business facts left blank on purpose)
-- ════════════════════════════════════════════════════════════════
insert into public.settings (key, value, is_public) values
  ('notifications', '{"emails": [], "telegram_chat_id": "", "send_visitor_confirmation": true}', false)
on conflict (key) do nothing;
