# Agaram Ambulance Website — System Architecture & Implementation Specification

---

## 1. Architectural Principles & Non-Negotiables

1. **Static-First Public Site:** Every public route is pre-rendered to static HTML at build time (`output: 'static'`). Server-side execution on Cloudflare is strictly isolated to Keystatic admin routes (`/keystatic` and `/api/keystatic/*`).
2. **Zero Backend Data Handling:** Enquiries never touch a server, database, or analytics payload. Forms validate and construct `https://wa.me/...` links purely in the browser.
3. **Single Source of Truth for Business Facts:** Phone numbers, WhatsApp numbers, email, address, hours, districts served, domain, social links, logo, sharing images, and verifiable claims live **only** in `content/site-settings.json`. Never hardcode them in `.astro`, `.ts`, `.tsx`, or schema files.
4. **Fail-Closed Build Guards:** Invalid gallery entries, unverified claims, missing fleet equipment, the words `"licensed"`/`"certified"` without a licence record, or any `PLACEHOLDER` token in a production build **must fail the build immediately** with a descriptive error.
5. **Four-Token Brand System:** Only the three approved brand hex colors mapped across four tokens (`--bg-base: #f2f2f2`, `--text-main: #161616`, `--brand-major: #c1272d`, `--brand-accent: #161616`) are allowed for UI styling (mapped in Tailwind v4 as `--color-surface`, `--color-ink`, `--color-major`, `--color-accent` so `text-base` remains Tailwind's `1rem` font-size utility).
6. **Strict Budget & Privacy:** Zero cookies, zero consent banners, zero external font networks, zero embedded maps/videos/feeds, and $\le 100\text{ KB}$ compressed JavaScript per public page (excluding Umami).
7. **No AI-Only Artifacts:** Do not generate `llms.txt`, markdown mirrors of pages, or content-chunking endpoints (`NG-017`).

---

## 2. Technology Stack & Runtime

| Layer | Technology | Version / Constraint | Purpose |
|---|---|---|---|
| **Framework** | Astro | `6.x` (Node.js `>= 22.x` LTS) | Static site generation (`output: 'static'`), image optimization, routing |
| **Language** | TypeScript | Strict mode (`"strict": true`) | End-to-end type safety across content, components, and utilities |
| **Styling** | Tailwind CSS | v4 (or v3 with CSS variable mapping) | Utility styling mapped exclusively to the 4 brand tokens |
| **UI Islands** | Vanilla TS / Preact / Lightweight JS | Public pages: minimal JS only | Forms, gallery filter, and lightbox viewer ($\le 100\text{ KB}$ gz) |
| **Admin UI** | React + Keystatic (`@keystatic/core`, `@keystatic/astro`) | Compatible with Astro 6.x | React is used **only** inside `/keystatic` admin routes |
| **Adapter** | `@astrojs/cloudflare` | `>= 13.x` (matching Astro 6.x) | Powers `/keystatic` and `/api/keystatic/*` server routes on Cloudflare |
| **Hosting & CI** | Cloudflare (Pages or Workers Static Assets) | Free tier (confirm in task `P1.1`) | Global CDN, HTTPS, automated Git builds, preview deployments |
| **Repository** | GitHub | Single repo | Code + flat-file content + Git-backed Keystatic Cloud commits |
| **Analytics** | Umami Cloud | Hobby plan (free, cookie-free) | Pageviews, referrers, device type, and 6 named zero-property events |
| **Testing** | Vitest + Astro Check + ESLint + Prettier | Latest compatible | Unit tests for message builder, validation, build guards, and JSON-LD |

---

## 3. Directory Structure

All content is decoupled from application code in a top-level `content/` directory.

```text
agaram-ambulance/
├── .env.example                 # Secret variable NAMES only (no values)
├── astro.config.mjs             # Astro + Cloudflare + Keystatic + Sitemap config
├── keystatic.config.ts          # Keystatic schema (Site Settings + Gallery ONLY)
├── package.json                 # Engines: node >= 22, scripts
├── tsconfig.json                # Strict TypeScript config + path aliases
├── content/                     # Top-level content directory (NO code here)
│   ├── site-settings.json       # Singleton: all business details & claims
│   ├── home.json                # Home page copy & hero content
│   ├── about.json               # Company story copy
│   ├── services/                # 6 service markdown/json files
│   │   ├── bls.json
│   │   ├── als.json
│   │   ├── mini-ptv.json
│   │   ├── ventilator-icu.json
│   │   ├── cardiac.json
│   │   └── oxygen.json
│   ├── fleet/                   # Up to 20 vehicle files (developer-managed)
│   │   └── <slug>.json
│   ├── faq/                     # Up to 20 FAQ entries (developer-managed)
│   │   └── <slug>.json
│   ├── gallery/                 # Up to 50 entries (Keystatic admin-managed)
│   │   └── <slug>.json
│   ├── seo/                     # Per-page title, description, target query
│   │   └── <page-key>.json
│   └── images/
│       ├── brand/               # Logo & default OG sharing image
│       ├── fleet/               # Vehicle photos (1–5 per vehicle)
│       └── gallery/             # Event photos (1–3 per entry, <= 5 MB)
├── public/
│   ├── fonts/                   # Self-hosted WOFF2 fonts (zero external CDN)
│   └── robots.txt               # Generated or static per rules in Section 9
├── scripts/
│   └── validate-content.ts      # Pre-build guard script (fails closed)
├── src/
│   ├── styles/
│   │   └── global.css           # Tailwind + 4 brand CSS variables + base rules
│   ├── layouts/
│   │   └── BaseLayout.astro     # Header, Footer, Call/WhatsApp bar, SEO, JSON-LD
│   ├── components/
│   │   ├── Header.astro         # Nav, active state, mobile drawer
│   │   ├── Footer.astro         # Contact info from Site Settings, FAQ, Privacy
│   │   ├── EmergencyBar.astro   # Sticky < 768px / Header >= 768px Call & WA
│   │   ├── Lightbox.astro       # Shared photo viewer (Fleet & Gallery)
│   │   ├── EventForm.astro      # Event Support form island
│   │   ├── HospitalForm.astro   # Hospital & Corporate form island
│   │   ├── GalleryGrid.astro    # Filterable gallery grid island
│   │   └── JsonLd.astro         # Structured data injector
│   ├── lib/
│   │   ├── content.ts           # Typed loaders for content/*
│   │   ├── whatsapp.ts          # FR-009 pure message builder & URL encoder
│   │   ├── validation.ts        # Form validation schemas & error formatters
│   │   ├── analytics.ts         # Umami safe wrapper (6 events, no properties)
│   │   ├── seo.ts               # Canonical, OG tags, and JSON-LD builders
│   │   └── guards.ts            # Pure validation rules reused by build & tests
│   └── pages/
│       ├── index.astro                    # /
│       ├── services.astro                 # /services
│       ├── fleet.astro                    # /fleet
│       ├── event-support.astro            # /event-support
│       ├── hospital-and-corporate.astro   # /hospital-and-corporate
│       ├── gallery.astro                  # /gallery
│       ├── about.astro                    # /about
│       ├── contact.astro                  # /contact
│       ├── faq.astro                      # /faq
│       ├── privacy.astro                  # /privacy
│       ├── 404.astro                      # Not-found page (noindex)
│       ├── sitemap.xml.ts                 # Dynamic static sitemap endpoint
│       └── keystatic/[...params].astro    # Admin UI (SSR via adapter, noindex)
└── tests/
    ├── whatsapp.test.ts         # FR-009 layout, encoding, max-length tests
    ├── validation.test.ts       # FR-007 & FR-008 form validation rules
    ├── content-guards.test.ts   # FR-011 photo, claim, licence, placeholder rules
    └── seo-consistency.test.ts  # FR-016 JSON-LD vs visible HTML checks
```

---

## 4. Brand Tokens & UI System

Define these four design tokens once in `src/styles/global.css` and map them in Tailwind. Use a strict monochromatic brand palette built around **brand red `#c1272d`**, black `#161616`, and white `#f2f2f2`. Do not introduce any additional brand colors.

```css
:root {
  --bg-base: #f2f2f2;      /* Page background, cards, whitespace (60–70%) */
  --text-main: #161616;    /* Headings, body copy, labels, text on buttons */
  --brand-major: #c1272d;  /* Header accents, borders, icons, active nav, secondary CTAs */
  --brand-accent: #161616; /* Primary Call, WhatsApp, form submit, urgent badges, focus rings */
}
```

### Accessibility & Layout Rules (`FR-017`)

- **Language:** `<html lang="en-IN">`
- **Viewport range:** `360px` to `1920px` with zero horizontal overflow.
- **Skip link:** First focusable element on every page (`Skip to main content`).
- **Contrast:** Minimum `4.5:1` contrast ratio for body text. Use `#161616` text on `#f2f2f2` backgrounds and `#f2f2f2` text on `#c1272d` or `#161616` buttons.
- **Primary tap targets:** Minimum `44×44px`.
- **Reduced motion:** Wrap all transitions and animations in `@media (prefers-reduced-motion: no-preference)`.
- **Persistent Call & WhatsApp (`FR-002`):**
  - **Below 768px:** Display a fixed bottom bar containing two clearly labeled buttons (`Call now` and `WhatsApp`). Use a high-contrast black-and-red visual treatment with white text. Add sufficient bottom padding to `<body>` so footer links and content are never obscured. The bar must remain visible whether the mobile navigation menu is open or closed.
  - **768px and above:** Render both Call and WhatsApp actions inside the `<Header>`.
- **Fonts:** Use self-hosted WOFF2 font files in `/public/fonts/` with `font-display: swap`.

### Visual Direction

- **Primary brand color:** Red `#c1272d`.
- **Black:** `#161616`.
- **White:** `#f2f2f2`.
- **Design style:** Bold, minimal, high-contrast, modern, and professional.
- Use red strategically for brand identity, active states, important accents, borders, and visual emphasis.
- Use black for strong CTAs, navigation, headings, and high-impact sections.
- Use white for page backgrounds, cards, and negative space.
- Maintain consistent color usage across all pages and components.
- Do not introduce blue, orange, pure white, grey, gradients, or additional decorative colors.
- Use opacity variations of the three approved colors only when necessary for subtle visual hierarchy.
- Maintain accessible contrast across text, buttons, icons, borders, focus indicators, and interactive states.
---

## 5. Content Schemas & Data Rules

### 5.1 `SiteSettings` (`content/site-settings.json` — Keystatic Singleton)
```ts
export interface ClaimItem {
  type: 'years_of_service' | 'fleet_size' | 'trips_served' | 'events_served';
  label: string;
  value: string;
  showOnSite: boolean;
  proofNote: string;       // Admin-only; never rendered in public HTML
  lastVerifiedDate: string; // YYYY-MM-DD; admin-only
  asOfMonthYear?: string;  // Rendered next to count claims (e.g., "Dec 2026")
}

export interface AffiliationItem {
  name: string;
  proofNote: string;       // Admin-only
  lastVerifiedDate: string;
  showOnSite: boolean;
}

export interface LicenceItem {
  nameOrNumber: string;
  issuingAuthority: string;
  validUntil: string;
  proofNote: string;       // Admin-only
  showOnSite: boolean;
}

export interface SiteSettings {
  businessName: string;          // "Agaram Ambulance"
  ownerContact: string;          // "Akram"
  domain: string;                // "agaramambulance.com"
  oneLineStatement: string;
  primaryPhone: string;          // Display & tel: value
  whatsappNumber: string;        // Blank falls back to primaryPhone
  whatsappGreeting: string;      // Max 200 chars
  email: string;
  address: {
    street: string;
    locality: string;
    city: string;                // "Tirunelveli"
    district: string;            // "Tirunelveli"
    state: string;               // "Tamil Nadu"
    pinCode: string;
  };
  mapLink: string;               // External Google Maps URL (never embedded)
  businessHoursText: string;
  is24x7: boolean;
  districtsServed: string[];     // Southern TN districts
  socialLinks: Array<{ platform: string; url: string }>; // Max 5
  googleBusinessProfileUrl: string;
  logo: string;                  // Path under content/images/brand/
  defaultSharingImage: string;   // Path under content/images/brand/
  claims: ClaimItem[];
  affiliations: AffiliationItem[];
  licences: LicenceItem[];
}
```

### 5.2 `GalleryEntry` (`content/gallery/<slug>.json` — Keystatic Collection)
- **Constraints:** Max 50 entries. Title required ($\le 100$ chars). Photos required (`1` to `3` images; JPG/PNG/WebP; each $\le 5\text{ MB}$).
- **Optional fields:** `description` ($\le 500$ chars), `eventDate` (`YYYY-MM-DD`), `eventType` (`'Political event' | 'Concert' | 'Social service' | 'Medical camp' | 'Other'`), `location` ($\le 100$ chars), `hidden` (boolean draft switch).
- **Ordering:** `eventDate` descending (newest first); entries with no date appear last, sorted alphabetically by `title`.
- **Alt text fallback:** If a photo's alt description is omitted, default to the entry's `title`.
- **Admin UI reminder:** Display notice: *"Do not upload photos of patients, and use photos of identifiable people only with their consent."*

### 5.3 `FleetVehicle` (`content/fleet/<slug>.json` — Developer-managed)
- **Constraints:** Max 20 entries. `1` to `5` photos, at least `1` equipment item, `displayOrder` integer.
- **Fields:** `displayName`, `vehicleTypeLabel`, `photos` (with optional alt defaulting to `displayName`), `equipmentList: string[]`, `notes?: string`, `displayOrder: number`, `hidden?: boolean`.
- **Rule:** Never store or display vehicle registration numbers.

### 5.4 `ServiceItem` (`content/services/<slug>.json` — Developer-managed)
- Exactly 6 files corresponding to the 6 owner-supplied categories:
  1. `bls` (BLS)
  2. `als` (ALS)
  3. `mini-ptv` (mini-PTV)
  4. `ventilator-icu` (Ventilator / ICU)
  5. `cardiac` (Cardiac)
  6. `oxygen` (Oxygen)
- **Fields:** `name`, `anchor`, `answerLead` (1–2 sentences), `whoItIsFor`, `whatsIncluded: string[]`, `howToRequest`, `ctaTarget` (`'event' | 'hospital' | 'contact'`).

### 5.5 `FaqEntry` (`content/faq/<slug>.json` — Developer-managed)
- **Constraints:** Up to 20 entries (minimum 12 at launch).
- **Categories:** `'General' | 'Booking and quotes' | 'Event support' | 'Hospitals and corporates' | 'Coverage'`.
- **Fields:** `question`, `directAnswer` ($\le 25$ words), `detail?: string`, `category`, `displayOrder`, `relatedLink?: { label: string; href: string }`.
- **Rendering:** Always rendered open in static HTML (no accordions hiding text from crawlers or no-JS users).

---

## 6. Keystatic Admin Configuration (`FR-011`)

- **Scope boundary (`NG-018`):** Keystatic exposes **only** `siteSettings` (singleton) and `gallery` (collection). Fleet, FAQ, Services, About, and SEO records are edited by the developer in Git.
- **Storage mode:** Keystatic Cloud (`storage: { kind: 'cloud' }`) so the single admin logs in at `/keystatic` without needing a GitHub account.
- **Admin route protection:** `/keystatic` and `/api/keystatic/*` must emit `X-Robots-Tag: noindex, nofollow` and be disallowed in `robots.txt` and excluded from `sitemap.xml`.
- **Build-time isolation:** Public pages never import `@keystatic/core` or React.

---

## 7. Enquiry Forms & WhatsApp Message Builder (`FR-007`, `FR-008`, `FR-009`)

### 7.1 `src/lib/whatsapp.ts` Specification
Pure browser-side module with **zero** network calls and **zero** analytics payload exposure.

- **Phone normalization:** Strip `+`, spaces, dashes, and parentheses from `siteSettings.whatsappNumber || siteSettings.primaryPhone` so only digits remain.
- **URL format:** `https://wa.me/${digits}?text=${encodeURIComponent(message)}`
- **Date formatting:** Format `YYYY-MM-DD` to `DD MMM YYYY` (e.g., `12 Jan 2027`).
- **Event Support message template** (omit empty optional lines):
  ```text
  *Event Support enquiry*
  Name: <name>
  Phone: <phone>
  Organisation: <organisation>
  Event type: <eventType>
  Date: <DD MMM YYYY>
  Venue / district: <venue>
  Expected crowd: <crowd>
  Time: <"HH:MM to HH:MM" | "From HH:MM">
  Support needed: <supportNeeded>
  Sent from <siteSettings.domain>
  ```
- **Hospital & Corporate message template** (omit empty optional lines):
  ```text
  *Hospital & Corporate enquiry*
  Name: <name>
  Phone: <phone>
  Organisation: <organisation>
  Designation: <designation>
  Requirement: <requirementType>
  Notes: <notes>
  Sent from <siteSettings.domain>
  ```

### 7.2 Validation Rules (`src/lib/validation.ts`)
- **Phone (both forms):** 10 to 15 digits after stripping spaces/dashes; optional leading `+`.
- **Event Support (`FR-007`):**
  - `name`: required, 2–80 chars
  - `organisation`: required, 2–100 chars
  - `eventType`: required (`Political event`, `Concert`, `Festival or sports`, `Corporate event`, `Other`)
  - `eventDate`: required, today or later
  - `venue`: required, 2–120 chars
  - `expectedCrowd`: optional, integer `1` to `1,000,000`
  - `startTime` / `endTime`: optional; if both provided, `endTime > startTime`
  - `supportNeeded`: optional, $\le 120$ chars
- **Hospital & Corporate (`FR-008`):**
  - `name`: required, 2–80 chars
  - `organisation`: required, 2–100 chars
  - `designation`: optional, $\le 60$ chars
  - `requirementType`: required (`One-time transfer`, `Recurring transfers`, `Contract`, `Tie-up or partnership`)
  - `notes`: optional, $\le 400$ chars

### 7.3 UX & No-JS Fallback
- Live read-only preview updates on input.
- Invalid submission blocks navigation, attaches inline errors via `aria-describedby`, and moves focus to the first invalid field.
- Valid submission opens the WhatsApp URL in a new tab (`target="_blank" rel="noopener noreferrer"`), retains form values, and displays:
  > `"Tap Send in WhatsApp to complete your request. Our team will respond shortly."`
- Include a link to `/privacy` beside the submit button.
- Provide a `<noscript>` block displaying the Call/WhatsApp buttons and a note that JavaScript is required to use the form.

---

## 8. Build-Time Validation Guards (`scripts/validate-content.ts`)

Run `tsx scripts/validate-content.ts` automatically before `astro build`. Exit with non-zero code on any failure:

1. **Production Placeholder Guard:** When `DEPLOY_ENV === 'production'`, recursively scan `content/site-settings.json` and public content files for the case-sensitive token `PLACEHOLDER`. Fail naming every file and field containing it.
2. **Claim Proof Guard:** For every claim, affiliation, or licence where `showOnSite === true`, verify `value`/`name`, `proofNote`, and `lastVerifiedDate` are non-empty.
3. **Licence Word Guard:** If `siteSettings.licences.filter(l => l.showOnSite).length === 0`, scan all public content and templates for `\blicensed\b` or `\bcertified\b` (case-insensitive) and fail if found.
4. **Gallery Integrity Guard:** Every published gallery entry must have a non-empty `title` ($\le 100$ chars), `1` to `3` images, valid extension (`.jpg`, `.jpeg`, `.png`, `.webp`), and file size $\le 5\text{ MB}$.
5. **Fleet Integrity Guard:** Every published fleet vehicle must have `1` to `5` images and `>= 1` equipment item.
6. **Service & District Integrity:** Confirm all 6 service files exist and `districtsServed` is non-empty.

---

## 9. SEO, AEO, GEO & Structured Data (`FR-016`)

### 9.1 Canonical & Indexing Control
- **Temporary preview / branches:** Inject `<meta name="robots" content="noindex, nofollow">` globally when `DEPLOY_ENV !== 'production'`.
- **Production (`agaramambulance.com`):** Remove `noindex` from all public routes; enforce `www -> apex` and `HTTP -> HTTPS` redirects in Cloudflare.
- **`404.astro` & `/keystatic`:** Always `noindex, nofollow`.
- **`robots.txt`:**
  ```txt
  User-agent: *
  Allow: /
  Disallow: /keystatic
  Sitemap: https://agaramambulance.com/sitemap.xml
  ```
- **Cloudflare AI Crawler Policy:** Set Search, Agents, and Training policies to **Allow (do not block)**.

### 9.2 JSON-LD Schema (`src/components/JsonLd.astro`)
- **All public pages:** `EmergencyService` / `LocalBusiness` JSON-LD generated strictly from `siteSettings`:
  - `name`, `url`, `telephone`, `email`, `address`, `areaServed` (districtsServed), `openingHours`, `logo`, `image`, `sameAs` (socialLinks + googleBusinessProfileUrl).
- **`/faq` only:** Additional `FAQPage` JSON-LD mirroring the exact visible questions and answers. No other schema types permitted.

---

## 10. Analytics Contract (`FR-018`)

- **Script:** Loaded **only** when `DEPLOY_ENV === 'production'` (never on localhost or preview URLs).
- **Wrapper (`src/lib/analytics.ts`):**
  ```ts
  export type AnalyticsEvent =
    | 'call_click'
    | 'whatsapp_click'
    | 'event_form_start'
    | 'hospital_form_start'
    | 'event_form_send'
    | 'hospital_form_send';

  export function trackEvent(event: AnalyticsEvent): void {
    // Strictly zero properties passed — no form data, phone, or names.
    if (typeof window !== 'undefined' && typeof (window as any).umami?.track === 'function') {
      (window as any).umami.track(event);
    }
  }
  ```

---

## 11. Environment Variables (`.env.example`)

Keep business details out of environment variables. Only runtime/CI secrets belong here:

```dotenv
# Environment mode: 'development' | 'preview' | 'production'
DEPLOY_ENV=development

# Umami Cloud (public website ID; script only loads when DEPLOY_ENV=production)
PUBLIC_UMAMI_WEBSITE_ID=

# Keystatic Cloud & GitHub integration (set in Cloudflare dashboard)
KEYSTATIC_GITHUB_CLIENT_ID=
KEYSTATIC_GITHUB_CLIENT_SECRET=
KEYSTATIC_SECRET=
```

---

## 12. Verification & Definition of Done

Before any branch merges to `main`, and before final launch:
- [ ] `npm run check` (`astro check` + `tsc --noEmit`) passes with 0 errors.
- [ ] `npm run lint` passes with 0 warnings.
- [ ] `npm run test` (Vitest: `whatsapp`, `validation`, `content-guards`, `seo-consistency`) passes.
- [ ] `npm run validate` passes (`PLACEHOLDER` check enforced when `DEPLOY_ENV=production`).
- [ ] `npm run build` succeeds and public JS bundle is $\le 100\text{ KB}$ compressed per page.
- [ ] Lighthouse mobile scores $\ge 95$ across Performance, Accessibility, Best Practices, and SEO on Home, Services, Event Support, Gallery, and Contact.
- [ ] Structured data passes Google Rich Results Test and Schema.org validator with 0 errors.