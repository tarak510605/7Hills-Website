# Design system: "die-line & carton"

The site borrows the visual language of the packaging trade: cutting die-lines, crease lines, carton labels and spec sheets. Colours come from the 7 Hills logo (green and yellow-green).

**The one bold element is the home hero:** a deep-green band in the logo's colours where the real cups stand on a measuring shelf, drawn to their true relative sizes, in front of the logo's hills. Choosing a cup lifts it and shows its specs. Everything else stays quiet and disciplined. The to-scale die-line of the flat cup blank lives in the "From board to carton" section.

All tokens live in `src/app/globals.css` (`@theme`). Components use them through Tailwind utilities. Don't hard-code hex values in components.

## Colour

| Token | Hex | Use |
|---|---|---|
| `paper` | `#f5f6f1` | Page background: coated board white (cool, not cream) |
| `paper-deep` | `#e9ebe3` | Alternate sections, image wells |
| `card` | `#ffffff` | Cards, panels, inputs |
| `kraft` | `#c6a67a` | One material section (custom printing); never text |
| `line` / `line-strong` | `#dcdfd5` / `#b9beb1` | Rules and card edges |
| `control` | `#7c8578` | Form control borders (≥ 3:1) |
| `ink` / `ink-soft` / `ink-muted` | `#17201b` / `#4a554e` / `#5a645d` | Text |
| `forest` | `#1f4d33` | Hill green: primary buttons, focus ring, selected states, footer |
| `moss` | `#3d8a3c` | Leaf green: die-line cut strokes, marks (graphics only) |
| **`hill`** | `#d2da3a` | **The one accent**, the logo's yellow-green. Fills only (with ink/green text on it), never text on light backgrounds |
| `hill-ink` | `#55600f` | Olive for small text and crease lines on board (6.3:1) |

All text pairs meet WCAG AA (checked by script and by axe in the e2e suite).

## Type

- **Archivo** (variable, self-hosted through `next/font`), one family throughout.
  - Headings: condensed (`font-stretch: 78%`), weight ~760, tight leading, like a carton shipping mark.
  - Body: normal width, weight 400.
- Scale: `text-display`, `text-h1`, `text-h2`, `text-h3`, `text-lead`.
- Specs and prices use tabular figures (`.tnum`, automatic on `table`).
- Sentence case everywhere. No tracked all-caps labels above headings. The logo lockup is the only exception.

## Shape & depth

- Near-square corners, like cut board: `rounded-control` and `rounded-card` (6 px), `rounded-panel` (10 px).
  - Pills only for tiny count badges, dots and round icon buttons. This applies to the admin too: status badges, filters and text buttons use `rounded-control`.
- Depth comes from 1 px edges (`shadow-stack` is a ring), not drop shadows. Only overlays (dialogs, toasts) keep a soft shadow.
- `.paper-card`: white stock with a 1 px edge. On hover the edge turns green; there is no lift.

## Structure rules

- A rule or border must separate data (spec tables, the range index, card spec labels), not decorate.
- Numbered markers only for real sequences (the "From board to carton" steps).
- The page header shows the breadcrumb and title; no label above it.
- No "→" in button text. No "A · B · C" strings in the UI (owner alert messages excepted).
- Section dividers are plain `<hr className="border-line">` rules; no decorative divider graphics.

## Layout on phones

- A grid that switches column count at a breakpoint needs an explicit `grid-cols-1` (or `grid-cols-2`) below it. Without one, its single column grows to fit the widest content and the page scrolls sideways.
- Product cards show two per row on phones. `ProductCard` is a `@container`, so it compacts itself below 15 rem (short "GSM" label, icon-only Quick view) wherever it's placed.
- Every sideways-scrolling table box is `relative` (so absolutely positioned screen-reader text can't escape it and widen the page) and has `tabIndex={0}`, `role="region"` and an `aria-label` (keyboard users can scroll it).

## Motion

- **One orchestrated moment:** the hero cups rise onto the shelf one after another on load. Choosing a cup lifts it (a response to an action). The die-line blank tweens when a size is chosen.
- No section fade-ins and no card lifts. `Reveal`/`Stagger` remain as plain wrappers.
- Motion that answers an action is fine: menus, dialogs, toasts.
- `prefers-reduced-motion` disables all of it.

## Key components

- `HeroDieline` with `lib/domain/dieline.ts`: the parametric blank (sidewall fan, seam flap, rim crease, base disc). The geometry is unit-tested.
- `ProductCard`: a server component with a **carton-label spec strip** (capacity, board, wall).
- `SpecDiagram`, `ProductArt`: parametric drawings from product data.
- `Logo`, `LogoArt`, `SevenGlyph` with `brand/logo-art.ts`: the real 7 Hills logo, vector-traced from `docs/original-logo.webp`. One geometry feeds the header, footer, favicon (`app/icon.svg`), OG image and `public/brand/logo.svg`. Don't redraw or recolour it; the admin dark theme swaps in lighter line colours through the `--logo-*` variables.
- `HeroLineup`: the hero shelf. It reuses `CupBody` from `cup-art.tsx`, so hero cups and product placeholders look alike. The cups are a keyboard radio group (arrow keys, Home, End).
- `HillLines` (`brand/hill-lines.tsx`): the logo's two hill lines stretched into a horizon, used across the top of the footer and on the 404 page. `HillLoader` draws the ridge line while a page loads.
- `SiteShell`: header, footer, mobile action bar and toasts. Used by every public page and by the 404 page.
- UI: `Button`/`ButtonLink`, `Field`/`Input`/`Select`/`Textarea`, `Chip`, `SampleBadge`, `toast()`, `PageHeader`, `Breadcrumbs`.

## Imagery

Photo slots are square with a flat board-grey well. They use `object-contain` with 8% padding and `mix-blend-multiply`, so mixed studio photos melt into one consistent set. Products without photos get a parametric illustration drawn from their own dimensions.
