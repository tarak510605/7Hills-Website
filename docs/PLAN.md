# Plan & architecture

## Concept

**"Die-line & carton."** The visual language of the packaging trade: cutting die-lines, crease lines, carton labels and spec sheets.

- **Colours:** from the original 7 Hills logo (`docs/original-logo.webp`): hill green `#1f4d33`, leaf `#3d8a3c` and the logo's yellow-green `#d2da3a` as the single accent, on coated-board white `#f5f6f1`. One kraft section for material.
- **Type:** Archivo throughout. Condensed heavy headings, normal-width body, tabular figures for specs. Self-hosted through `next/font`.
- **The one bold element:** the home hero is the cup range standing on a measuring shelf, drawn to scale from real product dimensions, on the logo's deep green with its hills behind. The die-line of the flat cup blank explains manufacturing further down the page.
- **Signature features:** parametric cup/plate spec diagram drawn from product data, Cup Finder, side-by-side compare (≤ 3), Size & GSM buyer's guide.
- **Placeholders:** products without photos get an SVG illustration generated from their own dimensions, colour, wall type and print type.

See [DESIGN-SYSTEM.md](DESIGN-SYSTEM.md) for tokens and rules.

## Architecture

```
Browser ──► Netlify CDN ──► static HTML (ISR, revalidate 1 h + on-demand)
   │                          ▲
   │                          │ revalidatePath('/', 'layout') after every admin save
   │  /api/enquiry, /api/custom-print (Netlify Functions, service-role key)
   │        ├─ zod validation, honeypot, rate limit (Postgres), Turnstile
   │        ├─ insert enquiry (Supabase Postgres)
   │        └─ notify: Resend email (owner + visitor), Telegram
   │
   └─ /admin (proxy.ts refreshes session) ─► Server Actions ─► Supabase (RLS: owner only)
                                         └─ direct image upload to Supabase Storage (owner only)
Netlify scheduled function (daily) ─► Supabase ping (prevents free-tier pause)
```

- Public pages read Supabase with the anonymous key, without cookies, so they stay fully static.
- **Demo mode:** with no Supabase env vars, the public site renders the SAMPLE catalogue from `src/lib/data/sample-catalog.json`. Enquiries are validated but not stored, and `robots.txt` blocks indexing.

## File tree (key parts)

```
src/
  app/
    (site)/            public pages: home, products, product detail, enquiry, cup-finder,
                       compare, guide, custom-printing, about, contact, privacy, terms
    (print)/spec-sheet printable A4 spec sheets
    admin/             login, auth callback, (panel)/ dashboard, products, prices,
                       import, categories, enquiries, settings
    api/               enquiry + custom-print submission routes
    sitemap.ts robots.ts opengraph-image.tsx icon.svg not-found.tsx
  components/          brand/ (logo, hill lines), ui/, site/, home/, product/, catalog/,
                       enquiry/, finder/, compare/, guide/, printing/, forms/, admin/
  lib/
    domain/            pure, tested logic: price, filter, specs, finder, enquiry & product schemas
    data/              catalog queries, row mappers, sample data
    admin/             auth guard, queries, server actions, CSV
    server/            rate limit + Turnstile guard, enquiry service
    notify/            email provider interface (Resend), Telegram
    settings/          settings schema + claim-free defaults
    seo/               JSON-LD, OG image
    client/            localStorage stores (enquiry list, compare)
  i18n/ content/en/    UI strings and page copy, ready for a Telugu file later
  types/               shared types
supabase/migrations/0001_init.sql   schema, RLS, storage, RPCs
supabase/seed.sql                   SAMPLE products (generated)
netlify/functions/keepalive.mts     daily Supabase ping
tests/unit  tests/e2e  tests/db
```

## Assumptions

- One owner account; the owner is marked by `app_metadata.role = 'owner'` (set via SQL).
- Prices are indicative and exclude GST; quantities are whole numbers in pieces, sleeves or cartons.
- English only; strings are separated so Telugu can be added (`src/i18n`, `src/content`).
- Product images are compressed in the browser to WebP (≤ 1800 px) before upload, so they're far below Supabase's 50 MB file limit and Netlify's function payload limit doesn't apply (uploads go straight to Storage).
- Artwork uploads go through a Netlify Function, so they're capped at **4 MB** (Netlify buffers at most 6 MB per request, and binary data is base64-encoded).
