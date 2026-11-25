---
name: FindIt UPNVJT
description: Cartographic Campus Atlas design system for the UPN "Veteran" Jawa Timur Lost & Found Portal and IF221114 Advanced Database Laboratory.
colors:
  veteran-olive: "#244732"
  veteran-olive-hover: "#1A3625"
  veteran-olive-active: "#142A1D"
  veteran-olive-soft: "#E4ECE6"
  ink-slab: "#1E3A28"
  ink-card: "#162C1E"
  ink-elevated: "#244732"
  brass-accent: "#B3871E"
  brass-accent-text: "#845E0B"
  brass-accent-bright: "#D4A73C"
  brass-accent-soft: "#F6F0DF"
  alabaster-canvas: "#F4F5F0"
  paper-surface: "#FFFFFF"
  subtle-stone: "#EAECE4"
  subtle-stone-hover: "#DFE3D7"
  hairline-border: "#D7DCD2"
  strong-border: "#B8C2B2"
  ink-border: "#32543E"
  ink-primary: "#141C16"
  ink-secondary: "#3D4C42"
  ink-muted: "#56665B"
  text-on-ink: "#F4F5F0"
  text-on-ink-muted: "#B6C9BC"
  status-returned: "#15803D"
  status-returned-bg: "#E7F5EC"
  status-pending: "#9A4407"
  status-pending-bg: "#FDF2E2"
  status-lost: "#B91C1C"
  status-lost-bg: "#FCEAEA"
  status-info: "#1D4ED8"
  status-info-bg: "#EAF1FE"
typography:
  display:
    fontFamily: "\"Source Serif 4\", Georgia, \"Times New Roman\", serif"
    fontSize: "3.875rem"
    fontWeight: 600
    lineHeight: 1.06
    letterSpacing: "-0.025em"
  headline:
    fontFamily: "\"Source Serif 4\", Georgia, \"Times New Roman\", serif"
    fontSize: "2.25rem"
    fontWeight: 600
    lineHeight: 1.14
    letterSpacing: "-0.02em"
  title:
    fontFamily: "\"Public Sans\", system-ui, -apple-system, BlinkMacSystemFont, \"Segoe UI\", sans-serif"
    fontSize: "1.625rem"
    fontWeight: 600
    lineHeight: 1.25
    letterSpacing: "-0.015em"
  body:
    fontFamily: "\"Public Sans\", system-ui, -apple-system, BlinkMacSystemFont, \"Segoe UI\", sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: "0em"
  label:
    fontFamily: "\"JetBrains Mono\", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace"
    fontSize: "0.6875rem"
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: "0.07em"
    fontFeature: "\"tnum\" 1"
rounded:
  chip: "4px"
  control: "6px"
  card: "6px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "16px"
  lg: "24px"
  xl: "32px"
  section: "64px"
components:
  button-primary:
    backgroundColor: "{colors.veteran-olive}"
    textColor: "{colors.paper-surface}"
    rounded: "{rounded.control}"
    padding: "0 16px"
    height: "40px"
  button-primary-hover:
    backgroundColor: "{colors.veteran-olive-hover}"
    textColor: "{colors.paper-surface}"
    rounded: "{rounded.control}"
    padding: "0 16px"
    height: "40px"
  button-secondary:
    backgroundColor: "{colors.paper-surface}"
    textColor: "{colors.ink-primary}"
    rounded: "{rounded.control}"
    padding: "0 16px"
    height: "40px"
  button-accent:
    backgroundColor: "{colors.brass-accent-bright}"
    textColor: "{colors.ink-primary}"
    rounded: "{rounded.control}"
    padding: "0 16px"
    height: "40px"
  input-field:
    backgroundColor: "{colors.alabaster-canvas}"
    textColor: "{colors.ink-primary}"
    rounded: "{rounded.control}"
    padding: "0 12px"
    height: "40px"
  card-surface:
    backgroundColor: "{colors.paper-surface}"
    textColor: "{colors.ink-primary}"
    rounded: "{rounded.card}"
    padding: "16px"
  status-label-framed:
    backgroundColor: "{colors.status-returned-bg}"
    textColor: "{colors.status-returned}"
    rounded: "{rounded.chip}"
    padding: "2px 6px"
---

# Design System: FindIt UPNVJT

## Overview

**Creative North Star: "Cartographic Campus Atlas"**

FindIt UPNVJT unites an operational campus Lost & Found archive for UPN "Veteran" Jawa Timur with a live PostgreSQL Advanced Database Laboratory (IF221114, Chapters 4–13). The visual system draws from institutional campus survey plates, archival catalog cards, and precision engineering diagrams rather than generic SaaS marketing templates or dark neon terminals.

The system operates across two distinct but harmonious registers controlled by a single centralized token file (`src/styles/tokens.css`). On the Showcase Home (`/`), editorial display typography, calibrated decimal telemetry, and architectural Veteran Olive cartographic slabs frame the institutional identity and scroll-scrubbed DBMS anatomy. Inside the Operational Portal (`/katalog`, `/lapor`, `/klaim`) and the four Database Labs (`/lab/bab4`, `/lab/bab5-7`, `/lab/bab13`, `/lab/bab8-12`), the interface shifts into a crisp, fast-response workspace anchored by a fixed `256px` left sidebar and Two-Zone Interactive Sandboxes.

Confirmed visual rejections guide every screen: no floating SaaS gradient blobs, no stacked colorful pill badges, no nested card-inside-card chrome, no browser `window.alert` dialogs, and no uncalibrated decorative animations that impede daily tasks.

**Key Characteristics:**
- Mineral alabaster paper canvas (`#F4F5F0`) paired with deep architectural Veteran Olive ink slabs (`#1E3A28`) and disciplined brass accent lines (`#B3871E` / `#D4A73C`).
- Editorial 2+1 typography pairing (`Source Serif 4`, `Public Sans`, `JetBrains Mono` with strict `tabular-nums` for LSNs, costs, timings, and OLAP matrices).
- Zero-pill metadata discipline: inline typographic status labels with static geometric colorblind-safe markers (`TEMUAN · FIK-01 · 11 jam lalu`).
- Strict `4:3` documentary item plates with architectural SVG schematic fallbacks when photographs are absent.
- Three runtime-switchable CSS presets (`upnvjt`, `neutral`, `dark`) managed via `data-theme` on `<html>` so all 10 student contributors can adjust themes without touching component logic.
- Purposeful motion architecture combining `motion/react` (shared-element `layoutId` and `AnimatePresence`), `GSAP` (`ScrollTrigger` + SVG path choreography), and `Lenis` smooth scroll under strict `prefers-reduced-motion` compliance.

## Colors

The palette follows a disciplined 60-30-10 spatial allocation: calm mineral paper surfaces carry the working archive, deep olive ink slabs anchor cartographic maps and DBMS diagrams, and brass accents mark active focus and institutional provenance.

### Primary
- **Veteran Olive** (`#244732`): Primary brand action color for CTAs (`Lapor Barang`, `Telusuri Katalog`, `Jalankan Sinkronisasi ETL`), active icon accents, focus rings, and interactive links. Shifts to Deep Veteran Olive (`#1A3625`) on hover and Press Olive (`#142A1D`) when active, with Soft Sage (`#E4ECE6`) reserved for active option highlights.
- **Architectural Ink Slab** (`#1E3A28`): Full-bleed dark olive ground reserved for the Hero Campus Sector Map, Section 02 PostgreSQL Anatomy, Star Schema diagram canvas, and 2PC/Polyglot technical sandboxes. Uses Recessed Ink Card (`#162C1E`) and Elevated Ink (`#244732`) for hierarchy inside dark slabs.

### Secondary
- **Campus Brass** (`#B3871E`): Secondary institutional accent for active underline indicators, surveyor highlights, and telemetry emphasis. Uses High-Contrast Ochre (`#845E0B`) for text on light alabaster backgrounds to satisfy WCAG AA (`>= 4.5:1`), Bright Brass (`#D4A73C`) on dark olive slabs, and Warm Brass Tint (`#F6F0DF`) for subtle highlights.

### Neutral
- **Alabaster Canvas** (`#F4F5F0`): Primary viewport background in the default `upnvjt` preset.
- **Paper Surface** (`#FFFFFF`): Elevated flat card surfaces, inputs, tables, and modal containers.
- **Subtle Stone** (`#EAECE4`): Secondary structural chrome for the `256px` sidebar, telemetry bar, segmented tab tracks, and institutional footer (`#DFE3D7` on hover).
- **Hairline Border** (`#D7DCD2`): 1px structural dividers across cards, tables, and rails; escalates to Strong Border (`#B8C2B2`) on hover/focus and Ink Border (`#32543E`) inside dark slabs.
- **Ink Primary / Secondary / Muted** (`#141C16` / `#3D4C42` / `#56665B`): High-contrast text ladder on light surfaces; reverses to On-Ink Alabaster (`#F4F5F0`) and On-Ink Mist (`#B6C9BC`) on dark olive slabs.

### Semantic Status
Every semantic color is paired with explicit uppercase text and a static geometric shape (solid dot, ring, diamond, or bar) for colorblind accessibility:
- **Returned / Found / Commit** (`#15803D` on `#E7F5EC`): Verified returns, found-item indicators, index wins, and committed WAL entries.
- **Pending / Verification / Active** (`#9A4407` on `#FDF2E2`): Pending claim verification counts and active transactions (tuned to `>= 5.6:1` contrast against both `#EAECE4` and `#FDF2E2`).
- **Lost / Aborted / Error** (`#B91C1C` on `#FCEAEA`): Lost-item reports, rejected claims, forced sequential scan regressions, and inline error banners.
- **Info / Open / Checkpoint** (`#1D4ED8` on `#EAF1FE`): Open catalog items, `BEGIN` / `CHECKPOINT` WAL records, and informational toasts.

### Theme Presets
All semantic CSS variables in `src/styles/tokens.css` respond immediately to `<html data-theme="...">` persisted via `ThemeContext`:
1. **`upnvjt` (Default — UPNVJT Bela Negara)**: Alabaster `#F4F5F0`, Veteran Olive `#1E3A28` / `#244732`, Campus Brass `#B3871E`.
2. **`neutral` (Akademik Netral)**: Cool Light `#F7F7F7`, Archival Slate `#1B2430` / `#1F3A5F`, Warm Amber `#9A4407`.
3. **`dark` (Mode Gelap Kontras Tinggi)**: Obsidian Olive `#0E1410`, Deep Forest Surface `#161F1A`, Luminous Forest `#3B7A54`, Bright Brass `#D4A73C`, using `@custom-variant dark` in Tailwind CSS v4.

### Named Rules
**The Brass Sparingly Rule.** Brass (`#B3871E` / `#D4A73C`) occupies under 5% of any viewport, marking only active selection borders, telemetry LSN readouts, and navigation underlines so its signal never dilutes.

**The Color-Plus-Text Rule.** Semantic status colors never appear alone as bare dots; every status indicator pairs color with an explicit Indonesian or SQL label and a distinct geometric marker.

## Typography

**Display Font:** `Source Serif 4` (with `Georgia, "Times New Roman", serif` fallback)
**Body Font:** `Public Sans` (with `system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif` fallback)
**Label/Mono Font:** `JetBrains Mono` (with `ui-monospace, SFMono-Regular, Menlo, Consolas, monospace` fallback)

**Character:** Editorial authority meets technical instrument precision. `Source Serif 4` gives the campus archive institutional gravitas on Showcase headlines and modal titles, `Public Sans` keeps operational forms and catalog cards brisk and neutral, and `JetBrains Mono` locks every LSN, SQL plan, cost metric, and OLAP cell onto a strict tabular column grid.

### Hierarchy
- **Display** (`600`, `38px` mobile → `52px` sm → `62px` xl, line-height `1.06`, tracking `-0.025em`): Exclusive to the Beranda Showcase H1 (`Source Serif 4`, with controlled italic emphasis on line 2 per the approved FigCraft comp).
- **Headline** (`600`, `28px`–`38px`, line-height `1.12`–`1.14`, tracking `-0.02em`): Showcase section titles (`Source Serif 4`).
- **Title** (`600`, `24px`–`26px`, line-height `1.25`, tracking `-0.015em`): Workspace page H1 headings in `Public Sans` (`/katalog`, `/lapor`, `/klaim`, `/lab/*`) — no eyebrow kicker above workspace H1s.
- **Body** (`400`–`500`, `14px`–`15px`, line-height `1.55`–`1.6`, max measure `70ch` via `.prose-measure`): Descriptions, forms, guide copy, and operational instructions.
- **Label / Technical Mono** (`500`–`600`, `11px`–`12px`, tracking `0.06em`–`0.08em`, uppercase, `font-variant-numeric: tabular-nums`): Coordinates, telemetry labels, sidebar section headers, SQL snippets, WAL LSNs, and table headers.

### Named Rules
**The 11px Legibility Floor Rule.** Functional UI labels and metadata never drop below `11px` (`12px` for body hints), guaranteeing crisp legibility on classroom projectors and high-DPI mobile screens.

**The Tabular Numerals Rule.** Every counter, LSN hex value, millisecond duration, planner cost, block hit count, and OLAP pivot cell uses `.font-mono-data` (`tabular-nums`) so live updates never cause horizontal layout jitter.

## Layout

FindIt uses a dual-shell spatial model implemented in `src/components/layout/AppShell.tsx`:

- **Showcase Shell (`/` — Persuade + Experience Mode)**: Full-width container capped at `1440px` with a sticky top navigation rail (`72px` desktop, `56px` mobile — strictly under 15% of viewport height) and a single primary CTA (`Lapor Barang`). The hero splits asymmetrically at `lg:` into `840fr` (left editorial archive + active search + 4-slot calibrated telemetry strip) and `600fr` (right dark-olive Campus Sector Map + live documentary specimen plate). Below the hero, sections alternate cleanly between alabaster ground (`01` 4-column recent items, `03` 2x2 lab directory) and full-bleed dark olive slab (`02` 4-stage PostgreSQL Anatomy).
- **Operational Workspace Shell (`/katalog`, `/lapor`, `/klaim`, `/lab/*` — Operate Mode)**: Fixed `256px` sticky left sidebar on `lg+` (`bg-subtle`, grouped into *Beranda*, *Portal Kampus*, and *Lab Basis Data* with shared-element `layoutId` active highlight) paired with a `max-w-[1280px]` main column (`px-4 py-6 sm:px-6 lg:px-8`) and a 3-zone sticky top bar (`64px` desktop, `56px` mobile: Breadcrumb · Theme & Account · CTA).
- **Two-Zone Interactive Lab Sandbox**: All four lab pages pair a primary visual/table canvas on the left (`minmax(0, 1fr)`) with a dedicated experiment control deck on the right (`320px`–`380px` on desktop, stacking cleanly below on mobile).
- **Responsive Breakpoints (`390px` mobile baseline)**: Sidebar collapses into a `292px` slide-over drawer (`data-lenis-prevent`, pauses Lenis while open); search `<select>` controls enforce `min-w-0 w-full` on mobile to guarantee zero horizontal overflow; segmented tab strips scroll horizontally inside `max-w-full overflow-x-auto`.

## Elevation & Depth

FindIt is **flat by default**, communicating hierarchy through hairline borders (`1px solid var(--border-hairline)`) and tonal surface stepping (`--bg-canvas` → `--bg-subtle` → `--bg-surface` → `--bg-ink-slab`) rather than heavy drop shadows. Shadows appear strictly as quiet state feedback on interactive card hover or floating popovers/drawers.

### Shadow Vocabulary
- **Subtle Control Grounding** (`box-shadow: 0 1px 2px rgba(20, 28, 22, 0.05)`): Applied to primary/secondary buttons, active segmented tab thumbs, and top search bars to separate controls from the alabaster canvas.
- **Interactive Card Lift** (`box-shadow: 0 10px 24px -8px rgba(20, 28, 22, 0.11), 0 2px 6px -2px rgba(20, 28, 22, 0.05)`): Appears only on `.card-interactive:hover .card-surface` / `:focus-within` paired with `translateY(-2px)` on the inner surface.
- **Floating Popover / Drawer / Toast** (`box-shadow: 0 14px 34px -10px rgba(20, 28, 22, 0.16), 0 4px 12px -4px rgba(20, 28, 22, 0.06)`): Reserved for Portal-mounted overlays (`ThemeSwitcher` menu, `ItemDetailDrawer`, `MobileDrawer`, `AuthModal`, and `ToastCard`).

### Named Rules
**The Anti-Flicker Surface Rule.** Interactive cards never translate their outer hit-box; `.card-interactive` remains stationary while only its child `.card-surface` translates `-2px` on hover, eliminating pointer boundary flicker.

**The Flat-By-Default Rule.** Static metric cards, lab control decks, and table containers stay flat with `1px` hairline borders; never stack drop-shadowed cards inside drop-shadowed cards.

## Shapes

The form language is architectural and sharp-precision, avoiding soft consumer-app pill bloat:

- **Controls & Cards (`6px` radius)**: Unified `--radius-card: 6px` and `--radius-control: 6px` across buttons, inputs, selects, cards, drawers, and lab diagrams.
- **Framed Data Chips (`4px` radius)**: Tight `4px` corners for `StatusLabel appearance="framed"` inside dense WAL/audit tables and segmented tab active thumbs.
- **Documentary Aspect Plates (`4:3`)**: All item thumbnails and detail photographs lock to `aspect-[4/3]` with `object-cover` to prevent cumulative layout shift (CLS).
- **Surveyor Blueprint Grid**: Hairline `56px × 56px` grid overlays (`.bg-surveyor-grid` / `.bg-surveyor-grid-ink`) are reserved strictly for actual cartographic maps, schematic fallback plates, Query Tree SVGs, Star Schema diagrams, and 2PC/Polyglot topology canvases — never placed behind ordinary editorial body text.

## Components

Every interactive component honors 7 explicit states (`default`, `hover`, `focus-visible`, `active`, `disabled`, `loading`, `error`), while every data-driven view honors 4 page states (*Populated*, *Empty State with next action*, *Skeleton Loading*, and *Inline Error Banner with retry*).

### Buttons (`src/components/ui/Button.tsx`)
Tactile, crisp-edged operational buttons with immediate press feedback (`scale(0.985)` disabled under reduced motion).
- **Shape:** Precision corners (`6px` radius), sizes `sm` (`32px`), `md` (`40px`), `lg` (`44px`).
- **Primary:** Veteran Olive (`#244732`) background with white text, shifting to `#1A3625` on hover and `#142A1D` when pressed.
- **Secondary / Ghost / Danger / Accent:** Paper surface with `1px` hairline border (Secondary), transparent hover fill (Ghost), `#B91C1C` destructive fill (Danger), and `#D4A73C` brass highlight with dark ink text (Accent).
- **States:** `2px solid var(--focus-ring)` outline (`2px` offset) on `:focus-visible`, `50%` opacity on disabled, inline `Loader2` spinner (`animate-spin motion-reduce:animate-none`) on loading, and semantic red outline override on error.

### Segmented Tabs & Navigation (`src/components/ui/SegmentedTabs.tsx`, `src/components/layout/AppShell.tsx`)
Zero-icon tab switches with full ARIA roving keyboard navigation (`ArrowLeft`, `ArrowRight`, `Home`, `End`) and `motion/react` `layoutId` transitions (`220ms`, `cubic-bezier(0.16, 1, 0.3, 1)`).
- **Segmented Variant:** Subtle stone track (`#EAECE4`) with hairline border, `3px` padding, and paper-white active thumb (`4px` radius); constrained with `max-w-full overflow-x-auto` and `data-lenis-prevent` for mobile.
- **Underline Variant:** Editorial bottom hairline with animated `2px` brass indicator (`#B3871E`), matching the Showcase top navigation rail.

### Status Labels (`src/components/ui/StatusLabel.tsx`)
Colorblind-safe zero-pill typographic indicators (`11px` `JetBrains Mono` uppercase, `0.06em` tracking).
- **Inline (Default):** Pure text + static geometric marker (`solid`, `ring`, `diamond`, or `bar`) used inside catalog cards (`TEMUAN · FIK-01 · 11 jam lalu`).
- **Framed:** Subtle `4px`-radius hairline frame with semantic tint background used exclusively in high-density WAL logs, claims queues, and shard sample rows.

### Cards / Containers
Flat archival containers (`6px` radius, `1px` hairline border, `#FFFFFF` on light canvas or `#162C1E` on dark olive slab) with `16px` internal padding on catalog cards and `20px`–`24px` on lab panels. Hover elevation is limited exclusively to clickable `.card-interactive` cards.

### Inputs / Fields
Structured single-border fields (`6px` radius, `36px`–`40px` height, `--bg-canvas` fill on `--bg-surface` cards, `1px solid var(--border-hairline)`) shifting border to `--brand-primary` on focus with `--focus-ring` caret color. Mobile `<select>` controls enforce `min-w-0 w-full max-w-full` so long building labels never overflow narrow viewports.

### Documentary Photo Plate (`src/components/ui/ItemPhotoPlate.tsx`)
Signature `4:3` archival plate displaying verified campus photography (`object-cover`) with instant cached-image visibility (`img.complete` check) and zero infinite shimmer animations on lazy off-screen cards. When an item lacks a photograph or fails to load, it renders a precision `1.25px`-stroke category architectural schematic SVG with corner registration marks and WCAG AA uppercase metadata (`ELEKTRONIK · FIK-01 · 4:3`).

### Motion & Smooth Scroll Contract (`src/motion/`)
- **Curves:** Natural deceleration `cubic-bezier(0.16, 1, 0.3, 1)` (`expo.out` in GSAP) for arrivals; brisk `cubic-bezier(0.4, 0, 1, 1)` for exits. Zero spring bounce on operational UI.
- **Durations:** Feedback `140ms`, Operate `220ms`, View/Drawer `380ms`, Focal Showcase entrance `650ms`; exits always faster (`100ms`–`240ms`); staggered lists capped at `<= 280ms` total.
- **Scroll Coordination:** `SmoothScrollProvider` drives `Lenis` (`autoRaf: false`, duration `1.05`) through `gsap.ticker` and updates `ScrollTrigger`. Scrollable tables, drawers, modals, and horizontal tab strips carry `data-lenis-prevent`, and overlays pause document scroll via ref-counted `stop()` / `start()`.
- **Reduced Motion:** Root wraps `<MotionConfig reducedMotion="user">`; `SmoothScrollProvider` destroys Lenis and falls back to native scroll; `gsap.matchMedia()` gates focal & scroll-scrubbed timelines to `(prefers-reduced-motion: no-preference)`; CSS disables hover lift and shimmer while keeping color/opacity state transitions intact.

## Do's and Don'ts

### Do:
- **Do** define and modify colors, surfaces, radii, and fonts exclusively inside `src/styles/tokens.css` so all three theme presets (`upnvjt`, `neutral`, `dark`) stay synchronized.
- **Do** pair every status indicator with an explicit Indonesian or SQL text label and static geometric marker (`StatusLabel`), maintaining `>= 4.5:1` contrast.
- **Do** apply `.font-mono-data` (`JetBrains Mono` + `tabular-nums`) to all LSNs, transaction IDs, SQL plans, millisecond timings, block counts, and OLAP tables.
- **Do** mark every internal scrollable container, modal, drawer, and dense table with `data-lenis-prevent` so Lenis smooth scroll never traps nested scrolling.
- **Do** use `ToastProvider` (`useToast`) and `InlineErrorBanner` for feedback and error recovery, and constrain mobile `<select>` / tab strips with `min-w-0 max-w-full`.

### Don't:
- **Don't** stack rounded pill badges (`rounded-full`) on item cards or headers; preserve the inline zero-pill metadata rhythm (`TEMUAN · FIK-01 · 11 jam lalu`).
- **Don't** apply `.bg-surveyor-grid` behind plain editorial prose or form fields; reserve blueprint grid lines strictly for maps, schematic plates, and technical DBMS diagrams.
- **Don't** use browser `window.alert`, `window.confirm`, or `window.prompt`, or hardcode hex colors inside components when a semantic CSS token exists.
- **Don't** render functional UI labels below `11px` or drop body hints below `12px`, and never nest bordered/shadowed cards inside other cards.
- **Don't** run infinite CSS shimmer animations on idle/lazy off-screen elements or apply global `0.01ms` reduced-motion kills that erase opacity/color state feedback.
