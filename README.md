# 7 Hills Paper Products: website

A fast catalogue and enquiry (RFQ) website for a manufacturer of paper cups, paper plates and plastic cups, with an owner-friendly admin.

There is no checkout and no payments. Visitors build an **Enquiry List**, send it, and the owner follows up personally (email, Telegram alert and a WhatsApp click-to-chat fallback).

- **Stack:** Next.js 16 (App Router) · TypeScript (strict) · Tailwind CSS 4 · Supabase (Postgres, Auth, Storage, RLS) · Netlify · Framer Motion · zod · react-hook-form · Resend · Telegram Bot API · Cloudflare Turnstile
- **Docs:** [Owner's guide](docs/OWNERS-GUIDE.md) · [Design system](docs/DESIGN-SYSTEM.md) · [Plan & architecture](docs/PLAN.md)

---

## Contents

1. [Try it locally in 2 minutes](#1-try-it-locally-in-2-minutes)
2. [Verified platform limits](#2-verified-platform-limits-checked-10-dec-2026)
3. [Set up for real (step by step)](#3-set-up-for-real-step-by-step)
4. [How edits go live](#4-how-edits-go-live-revalidation-on-netlify)
5. [Security & privacy](#5-security--privacy)
6. [Tests & quality](#6-tests--quality)
7. [Launch checklist](#7-launch-checklist)
8. [What could not be verified here](#8-what-could-not-be-verified-here)

---

## 1. Try it locally in 2 minutes

Requirements: Node.js 22+.

```bash
npm install
npm run dev          # http://localhost:3000
```

With no `.env.local`, the site runs in **preview (demo) mode**:

- It shows the **SAMPLE** catalogue from `src/lib/data/sample-catalog.json`.
- Enquiry forms validate and show a reference number but **store nothing**.
- `robots.txt` blocks search engines.

The admin needs Supabase (step 3).

### Fill the catalogue by script

Both commands need `NEXT_PUBLIC_SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` in `.env.local`. They run only on your machine.

| Command | What it does |
|---|---|
| `npm run catalog:demo` | Adds 12 published **demo** products (slugs `demo-…`), each with two generated pictures. |
| `npm run catalog:demo -- --draft` | Adds the same products, hidden from the public site. |
| `npm run catalog:demo -- --remove` | Deletes every demo product and its pictures. **Run this before launch.** |
| `npm run catalog:import` | Imports real products and photos from `catalog/products.json` and `catalog/images/`. |
| `npm run catalog:import -- --dry-run` | Checks the file and photos without changing anything. |
| `npm run catalog:import -- --publish` | Imports and publishes every product in the file. |

Details on the import:

- Products and categories are matched by slug, so you can re-run an import safely.
- Photos are converted to WebP (at most 1800 px) and uploaded to the `product-images` bucket.
- See `catalog/products.example.json` for the format, and the [Owner's guide](docs/OWNERS-GUIDE.md) for the walkthrough.

## 2. Verified platform limits (checked 10 Dec 2026)

| Service | What was verified | Source |
|---|---|---|
| **Netlify + Next.js** | Next.js 13.5+ supported through the OpenNext adapter. ISR and on-demand `revalidatePath`/`revalidateTag` are fully supported. `next/image` uses **Netlify Image CDN** by default. Middleware/Proxy runs without Node filesystem APIs. | [docs.netlify.com: Next.js overview](https://docs.netlify.com/frameworks/next-js/overview/) |
| **Netlify Functions** | Synchronous timeout **60 s** (fixed). Buffered request/response **6 MB** (binary ≈ 4.5 MB after base64). Background 15 min. Scheduled functions 30 s. | [Functions configuration](https://docs.netlify.com/build/functions/configuration/) |
| **Netlify Free plan** | Commercial use **is allowed**. New accounts are credit-based: **300 credits/month** (production deploy 15 credits, bandwidth 20 credits/GB, web requests 2 credits/10k, compute 10 credits/GB-hour). If limits are exceeded the site is **suspended until the next month** unless you upgrade. Older accounts may still have the legacy allowance (100 GB bandwidth, 300 build minutes, 125k function invocations). | [netlify.com/pricing](https://www.netlify.com/pricing/), [Free plan announcement](https://www.netlify.com/blog/introducing-netlify-free-plan/), [Netlify support forum](https://answers.netlify.com/t/can-we-use-netlify-free-plan-for-commercial-purposes/41545) |
| **Supabase Free** | 500 MB database · 1 GB storage · 50 MB max file · 5 GB egress · 50k MAU · 2 active projects · **no automatic backups**. Projects **pause after 7 days of inactivity**; a paused project can be restored within 1 year. | [supabase.com/pricing](https://supabase.com/pricing), [Free plan pausing](https://supabase.com/docs/guides/platform/free-plan-pausing) |
| **Resend Free** | **3,000 emails/month, 100/day**, 3 domains, 30-day log retention. | [resend.com/pricing](https://resend.com/pricing) |
| **Next.js 16 caching** | `revalidateTag(tag, profile)` now needs a second argument. This project uses `revalidatePath('/', 'layout')` from Server Actions, which purges every page. | [nextjs.org: revalidateTag](https://nextjs.org/docs/app/api-reference/functions/revalidateTag) |

**How the design copes with these limits**

- **Supabase pause:** public pages are static, so a quiet week could leave the database idle. `netlify/functions/keepalive.mts` runs **daily** and makes one tiny query to keep it awake.
- **Netlify credits:** pages are static and cached at the CDN, and photos are compressed to WebP in the browser before upload. Each production deploy costs 15 credits, so avoid dozens of deploys a month. Admin edits do **not** need a deploy.
- **Payload limit:** artwork uploads are capped at **4 MB**. Product photos upload straight from the browser to Supabase Storage, so they never pass through a function.
- **Email limit:** 100/day covers roughly 50 enquiries a day (one owner email plus one visitor confirmation each). You can switch visitor confirmations off in Settings.
- **No backups on the free plan:** export products and enquiries (CSV) from the admin regularly, or upgrade to Supabase Pro for daily backups.

## 3. Set up for real (step by step)

### 3.1 Create the Supabase project

1. Sign up at [supabase.com](https://supabase.com) and click **New project**. Choose region **Mumbai (ap-south-1)** for Indian visitors, and save the database password somewhere safe.
2. Open **SQL Editor → New query**. Paste the whole of `supabase/migrations/0001_init.sql` and click **Run**.
3. *(Optional, for previewing the design)* Run `supabase/seed.sql` the same way. It adds 12 **SAMPLE** products that are unpublished and can't be published.
4. Go to **Authentication → Sign In / Providers**. Under Email, **turn OFF "Allow new users to sign up"**.
5. Go to **Authentication → URL Configuration**. Set **Site URL** to your domain (e.g. `https://www.7hills.in`). Add `https://www.7hills.in/admin/auth/callback` to **Redirect URLs** (this is needed for password reset).

### 3.2 Create the owner user

1. Go to **Authentication → Users → Add user → Create new user**. Enter the owner's email and a strong password, and tick **Auto Confirm User**.
2. Open **SQL Editor** and run (with the owner's email):

   ```sql
   update auth.users
      set raw_app_meta_data = raw_app_meta_data || '{"role":"owner"}'
    where email = 'owner@example.com';
   ```

   Only a user with this role can use the admin. The database's row-level security checks it too.

### 3.3 Email (Resend)

1. Sign up at [resend.com](https://resend.com). Under **Domains → Add domain**, enter your domain and add the DNS records it shows at your domain registrar. Wait for **Verified**.
2. Under **API Keys → Create API key** (sending access), copy the key.
3. You'll set `RESEND_API_KEY` and `EMAIL_FROM="7 Hills Paper Products <enquiries@yourdomain>"` in Netlify (step 3.6).

The email code sits behind a small interface (`src/lib/notify/email.ts`), so another provider can be swapped in later.

### 3.4 Telegram alerts (optional, free)

1. In Telegram, open **@BotFather**, send `/newbot`, and follow the prompts. Copy the **bot token**, which you'll set as `TELEGRAM_BOT_TOKEN` in Netlify.
2. After deploying: open your new bot in Telegram and send it "hi". In the admin, go to **Settings → Enquiry alerts → Find my chat**, pick your chat, then click **Test** and **Save**.

### 3.5 Spam protection (Cloudflare Turnstile, free)

1. Sign in at [dash.cloudflare.com](https://dash.cloudflare.com) and go to **Turnstile → Add widget**. Add your domain (and `localhost` for testing) and choose **Managed**.
2. Copy the **Site key** → `NEXT_PUBLIC_TURNSTILE_SITE_KEY` and the **Secret key** → `TURNSTILE_SECRET_KEY`.

If both are blank, the captcha is skipped. The honeypot field and rate limiting still apply.

### 3.6 Deploy to Netlify

1. Put this folder in a Git repository (GitHub, GitLab or Bitbucket) and push it.
2. In [app.netlify.com](https://app.netlify.com), click **Add new site → Import an existing project** and choose the repo. Netlify detects Next.js; `netlify.toml` already sets the build.
3. Go to **Site configuration → Environment variables** and add every variable from `.env.example`. Find the values in Supabase under **Project Settings → API**: the URL, the anon/publishable key, and the **service_role/secret key** (server only, never share it). Set `RATE_LIMIT_SALT` to any long random text.
4. Click **Deploy**. When it's live, open `/admin`, sign in, and work through the admin dashboard's **Launch checklist**.

### 3.7 Connect your domain

1. In Netlify, go to **Domain management → Add a domain** and follow the DNS instructions (point the domain at Netlify, or use Netlify DNS). HTTPS is issued automatically.
2. Set `NEXT_PUBLIC_SITE_URL` to `https://your-domain` (no trailing slash) and **redeploy**. This drives canonical URLs, the sitemap and links in emails.
3. Update the Supabase **Site URL / Redirect URLs** (3.1 step 5) and the Turnstile widget's domains to match.

### Environment variables

See [`.env.example`](.env.example). Secrets live **only** in Netlify environment variables (and `.env.local` for local development, which is git-ignored).

## 4. How edits go live (revalidation on Netlify)

- Public pages are **statically generated** at build time and cached at Netlify's CDN.
- Every admin save (product, price, settings, category, import) runs a Server Action that calls `revalidatePath('/', 'layout')`. The OpenNext adapter on Netlify supports this and purges the cached pages, so the next visitor gets a fresh page **within seconds**. No redeploy is needed.
- As a safety net, every page also revalidates at most hourly (`export const revalidate = 3600`).
- New products get their own page on first visit (`dynamicParams = true`) and are then cached.

## 5. Security & privacy

- **Row Level Security on every table.** Anonymous visitors can only read published, non-deleted products (and their images, specs and slabs), categories and *public* settings.
- **Enquiries are written only by the server.** Anonymous users have no insert policy. `/api/enquiry` and `/api/custom-print` validate with zod, check a honeypot, rate-limit by a **salted hash** of the IP (raw IPs are never stored), verify Turnstile, then insert with the service-role key.
- **Owner check in the database.** The `is_owner()` function reads `app_metadata.role`, which only an admin can set. A stray signed-up account still sees nothing.
- **Sample products cannot be published.** This is a database constraint (`sample_never_published`), not just a UI rule.
- **Uploads.** Artwork must be PDF, PNG, JPG or WEBP up to 4 MB. The real file type is checked from its magic bytes, the file gets a random storage name, and it goes in a **private** bucket the owner opens via 10-minute signed links. Product images can only be written by the owner.
- **Minimal data.** Nothing personal goes in logs. There are no tracking cookies. The enquiry list and the contact-form draft live only in the visitor's browser until submitted. Optional analytics are cookie-free Plausible-style, enabled only via env vars.
- **CSV exports** neutralise spreadsheet formula injection.
- The admin is `noindex` (headers + metadata) and private-cached.

## 6. Tests & quality

```bash
npm run typecheck   # strict TypeScript, no `any`
npm run lint
npm test            # 55 unit tests: price display, slabs, filters, enquiry validation, finder, import, CSV
npm run test:db     # runs the real migration in embedded Postgres (PGlite) and checks RLS + RPCs (23 checks)
npm run test:e2e    # Playwright (mobile + desktop): browse → add → submit, compare, finder, axe accessibility
```

- The e2e test builds and starts the production server itself. Without Supabase it runs in demo mode and **skips only the admin-inbox step**. To run the full journey, set `E2E_ADMIN_EMAIL` and `E2E_ADMIN_PASSWORD` together with real Supabase env vars.
- With real Supabase env vars, each run sends **real enquiries** named "E2E Buyer …" (they appear in the admin inbox and count towards the limit of 5 enquiries per 10 minutes from one address). Delete them in the admin afterwards, and don't run the suite against the live database often.
- Accessibility runs axe-core (WCAG 2.1 A/AA) on 13 pages on mobile and desktop, with zero serious or critical violations, plus a keyboard skip-link test.

**Results at handover** (this machine, production build, demo mode):

| Check | Result |
|---|---|
| TypeScript / ESLint | clean (one informational React-Compiler note about react-hook-form) |
| Unit tests | 55 / 55 passed |
| Database/RLS tests | 23 / 23 passed |
| Playwright e2e + axe | all passed; skipped: admin-inbox step and WhatsApp test (no Supabase / WhatsApp number in demo) |
| Lighthouse mobile: Accessibility | 99–100 |
| Lighthouse mobile: Best Practices | 100 |
| Lighthouse mobile: SEO | 63–66 in demo mode; the **only** failing audit is "page is blocked from indexing", which demo mode does on purpose. All other SEO audits pass. |
| Lighthouse mobile: Performance | **73–87, not yet at the 95 target** (see below). LCP 0.9–1.1 s, CLS 0. |

**About Performance:** LCP and CLS are excellent. The score is held back by Total Blocking Time (hydration plus layout under 4× CPU throttling). This PC was busy during testing (Lighthouse's CPU benchmark swung between 1,013 and 2,297 across consecutive runs), and one run scored 94–97 with simulated throttling. Optimisations already applied:

- server-rendered product cards with small client islands
- compositor-only hero parallax
- a PNG texture instead of an SVG filter
- `content-visibility` on off-screen sections
- trimmed font axes

**Re-measure on the deployed site with [PageSpeed Insights](https://pagespeed.web.dev/).** If it's still below 95, the next steps are to replace Framer Motion in the header and mobile menu with CSS transitions (removing a client bundle from every page) and to defer the Toaster.

## 7. Launch checklist

Items the **owner must supply** (all are hidden or neutral until filled; nothing has been invented):

- [ ] **Real products**: replace or delete all 12 SAMPLE products (admin shows a warning until done). Specs and prices in the samples are illustrative only.
- [ ] **Demo products removed**: run `npm run catalog:demo -- --remove` if you ever ran `catalog:demo`.
- [ ] **Product photos**: any quality works; they're normalised automatically.
- [ ] **Phone and WhatsApp number**: Settings → Company. WhatsApp buttons stay hidden until set.
- [ ] **Address, city, PIN, Google Maps link, business hours**: Settings.
- [ ] **Public email**, **GSTIN** (optional).
- [ ] **About us story**: Settings → Company (neutral default text is shown until then).
- [ ] **Review the default FAQ, "Why 7 Hills" points and "How we make it" steps**: they're written to be claim-free but are generic.
- [ ] **Optional facts**: years in business, production capacity, food-contact/materials note, certifications, clients. Only add what's true and provable.
- [ ] **Legal review** of `/privacy` and `/terms` (drafts). Add the court jurisdiction city in Terms, then set `LEGAL_REVIEWED = true` in `src/components/site/legal.tsx` to remove the "Draft" notice.
- [ ] **Logo**: a new SVG mark and wordmark were designed from the original (`docs/original-logo.webp`): the same green/yellow palette and hill motif, redrawn as seven peaks. Confirm the owner is happy with it.

What **you** configure manually (section 3):

- [ ] Supabase project, migration, sign-ups disabled, owner user + role SQL, auth Site URL and Redirect URLs
- [ ] Netlify site + all environment variables
- [ ] Resend domain verification + API key + `EMAIL_FROM`
- [ ] Telegram bot token, then chat ID via the admin
- [ ] Turnstile site + secret keys
- [ ] Custom domain, `NEXT_PUBLIC_SITE_URL`, redeploy
- [ ] In the admin: **Settings → Enquiry alerts**: add notification email(s) and click **Test**
- [ ] Send one real test enquiry from a phone and confirm email, Telegram and the admin inbox
- [ ] Run PageSpeed Insights on the live home, product and catalogue pages
- [ ] Submit `https://your-domain/sitemap.xml` in Google Search Console

## 8. What could not be verified here

- **No live Supabase project was available.** The SQL was validated by running it in embedded Postgres (PGlite) with a minimal Supabase stub (`npm run test:db`). Supabase-specific pieces were *not* executed against real Supabase: the Storage buckets/policies, Auth, `auth.jwt()` claims, and the PostgREST `price::text` cast syntax used in selects.
- **Not tested end-to-end:** the admin UI, image upload to Storage, Resend email delivery, Telegram, Turnstile, and Netlify deployment and on-demand revalidation. All were typechecked and built but need the real services. The e2e suite includes the admin-inbox step for when credentials are provided.
- **Lighthouse Performance ≥ 95 was not reached locally** (see section 6). It must be measured on Netlify.
- Netlify's per-account plan (credit-based vs legacy) depends on when the account was created.
