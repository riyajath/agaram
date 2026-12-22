# Agaram Ambulance — Third-Party Services Setup Guide

This guide covers every external service used by the **Agaram Ambulance** website and the exact steps required to move from local development to production.

---

## Quick Reference

| Service | Purpose | Required for Launch? | Where Configured |
| --- | --- | --- | --- |
| **GitHub** | Source repository, automated builds, Keystatic Cloud commits | Yes | Repo + Cloudflare + Keystatic Cloud |
| **Cloudflare** | Hosting, CDN, HTTPS, redirects, SSR for `/keystatic` | Yes | Cloudflare dashboard + `astro.config.mjs` |
| **Keystatic Cloud** | Non-developer admin login at `/keystatic` (edits Site Settings & Gallery only) | Yes (for admin UI) | `keystatic.config.ts` + Cloudflare env vars |
| **Umami Cloud** | Cookie-free analytics (production only) | Optional / Recommended | Cloudflare env var `PUBLIC_UMAMI_WEBSITE_ID` |
| **WhatsApp (`wa.me`)** | Client-side enquiry handoff (no API keys or backend) | Yes | `content/site-settings.json` |
| **Google Business Profile & Maps** | External links and local presence (never embedded) | Optional / Recommended | `content/site-settings.json` |

> **Rule:** Keep **business facts** (phone, WhatsApp number, email, address, hours, districts, domain, links) strictly inside `content/site-settings.json`. Only runtime mode and secrets belong in environment variables.

---

## 1. Environment Variables Overview

Use [`.env.example`](.env.example) as the reference list. Never commit real secret values or `.env` files to Git.

```dotenv
# Runtime environment: 'development' | 'preview' | 'production'
DEPLOY_ENV=development

# Umami Cloud public website ID; script loads only when DEPLOY_ENV=production
PUBLIC_UMAMI_WEBSITE_ID=

# Keystatic GitHub App OAuth & session secret (SSR admin routes only)
KEYSTATIC_GITHUB_CLIENT_ID=
KEYSTATIC_GITHUB_CLIENT_SECRET=
KEYSTATIC_SECRET=
```

| Variable | Development / Preview | Production | Notes |
| --- | --- | --- | --- |
| `DEPLOY_ENV` | `development` or `preview` | `production` | Controls `noindex`, Umami loading, and `PLACEHOLDER` build guard |
| `PUBLIC_UMAMI_WEBSITE_ID` | Leave blank | Umami Website ID | Ignored unless `DEPLOY_ENV=production` |
| `KEYSTATIC_GITHUB_CLIENT_ID` | Optional | Required for `/keystatic` | From Keystatic GitHub App / Cloud setup |
| `KEYSTATIC_GITHUB_CLIENT_SECRET` | Optional | Required for `/keystatic` | Store as encrypted secret in Cloudflare |
| `KEYSTATIC_SECRET` | Optional | Required for `/keystatic` | Random secret string (minimum 32 bytes) |

---

## 2. GitHub Setup

1. Create a single repository (recommended: **private**) for the project.
2. Push your local commits to `main` (or your chosen default branch).
3. Protect the default branch if desired, while ensuring Keystatic Cloud / GitHub App has write access to commit updates to `content/site-settings.json`, `content/gallery/`, and `content/images/`.
4. Keep `content/` flat-file data and application code in the same repository (already structured that way).

---

## 3. Cloudflare Setup (Hosting, HTTPS, Redirects & Env Vars)

The site uses Astro 6 (`output: 'static'`) with `@astrojs/cloudflare` v13. All public pages are pre-rendered statically; only `/keystatic` and `/api/keystatic/*` run server-side.

### 3.1 Connect the Repository
1. Log in to Cloudflare and create a **Workers / Pages** project connected to your GitHub repository (free tier).
2. Configure build settings:
   - **Node.js version:** `>= 22` (e.g., set `NODE_VERSION=22` if needed by the builder).
   - **Install command:** `npm ci`
   - **Build command:** `npm run build` *(automatically runs `npm run validate` first via `prebuild`)*
   - **Production branch:** `main`

### 3.2 Domain, HTTPS & Redirects
1. Attach your apex domain (matching `domain` in `content/site-settings.json`).
2. Enable **Always Use HTTPS** (`HTTP -> HTTPS` redirect).
3. Configure a redirect rule so `www.<domain>` redirects permanently (`301`) to `https://<domain>`.

### 3.3 Environment Variables in Cloudflare
Set these separately for **Preview** and **Production**:
- **Preview:**
  - `DEPLOY_ENV=preview` *(keeps `<meta name="robots" content="noindex, nofollow">` active and Umami disabled)*
- **Production:**
  - `DEPLOY_ENV=production` *(removes `noindex` from public routes, activates Umami, and fails the build if any `PLACEHOLDER` token remains)*
  - `PUBLIC_UMAMI_WEBSITE_ID=<your-umami-website-id>`
  - `KEYSTATIC_GITHUB_CLIENT_ID=<your-client-id>`
  - `KEYSTATIC_GITHUB_CLIENT_SECRET=<your-client-secret>` *(encrypted)*
  - `KEYSTATIC_SECRET=<random-secret>` *(encrypted)*

### 3.4 AI Crawler Policy
Per `ARCHITECTURE.md` §9.1, in Cloudflare Security / Bots / AI Audit settings:
- Set **Search**, **Agents**, and **Training** crawler policies to **Allow** (do not block).

### 3.5 Note on `@astrojs/cloudflare` v13 Bindings
During build/check, `@astrojs/cloudflare` v13 logs two default bindings:
- `IMAGES` (Cloudflare Images)
- `SESSION` (Cloudflare KV)

Before going live on the free tier, verify whether your target deployment mode supports those bindings or update `astro.config.mjs` accordingly (for example, configuring `imageService: 'compile'` if you do not plan to enable Cloudflare Images).

---

## 4. Keystatic Cloud Setup (`/keystatic` Admin)

Keystatic is strictly scoped to **`siteSettings`** (`content/site-settings.json`) and **`gallery`** (`content/gallery/*`). It uses `storage: { kind: 'cloud' }` so the admin can sign in at `/keystatic` without needing a GitHub account.

1. Sign up / log in to **Keystatic Cloud** and connect your GitHub repository.
2. Create a new Keystatic Cloud project and copy its exact `<team>/<project>` slug.
3. Update `cloud.project` in [`keystatic.config.ts`](keystatic.config.ts):
   ```ts
   cloud: {
     project: '<your-team>/<your-project>',
   },
   ```
4. Complete the Keystatic Cloud / GitHub App OAuth configuration and record:
   - `KEYSTATIC_GITHUB_CLIENT_ID`
   - `KEYSTATIC_GITHUB_CLIENT_SECRET`
5. Generate a strong random `KEYSTATIC_SECRET` (at least 32 bytes).
6. Add all three secrets to Cloudflare's **Production** environment variables (and Preview if testing admin on previews).
7. Invite the single admin user inside Keystatic Cloud.
8. Commit and deploy.
9. Verify admin route protection after deploy:
   - Visit `https://<domain>/keystatic` and confirm login works.
   - Check response headers for `/keystatic` and `/api/keystatic/*` and confirm `X-Robots-Tag: noindex, nofollow` is emitted (enforced by [`src/middleware.ts`](src/middleware.ts)).
   - Confirm `Disallow: /keystatic` appears in `/robots.txt` and `/keystatic` does not appear in `/sitemap.xml`.

> **Privacy reminder for Gallery uploads:** Do not upload photos of patients, and upload photos of identifiable people only with their consent. Keep each image `<= 5 MB` (`.jpg`, `.jpeg`, `.png`, or `.webp`).

---

## 5. Umami Cloud Setup (Cookie-Free Analytics)

The site loads Umami **only** when `DEPLOY_ENV === 'production'` and `PUBLIC_UMAMI_WEBSITE_ID` is non-empty (zero cookies, zero consent banners).

1. Create a free **Hobby** account on **Umami Cloud**.
2. Click **Add website**:
   - **Name:** `Agaram Ambulance`
   - **Domain:** `<your-apex-domain>` (matching `content/site-settings.json`)
3. Copy the generated **Website ID** (UUID).
4. Add `PUBLIC_UMAMI_WEBSITE_ID=<website-id>` in Cloudflare **Production** environment variables only (leave blank in Preview and local dev).
5. Trigger a production deploy.
6. Confirm in the Umami dashboard that pageviews arrive and that these **6 zero-property events** work (no names, phone numbers, or form text are ever sent):
   - `call_click`
   - `whatsapp_click`
   - `event_form_start`
   - `hospital_form_start`
   - `event_form_send`
   - `hospital_form_send`

---

## 6. WhatsApp (`wa.me`) Setup

No WhatsApp Business API account, token, webhook, or server is required. Forms validate in the browser and open a pre-filled `https://wa.me/...` link.

1. Open `content/site-settings.json` (or edit via `/keystatic`).
2. Set:
   - `primaryPhone`: include country code (e.g., `+91 ...`) — used for `tel:` links and as the WhatsApp fallback.
   - `whatsappNumber`: set if different from `primaryPhone`, or leave `""` to fall back to `primaryPhone`.
   - `whatsappGreeting`: default greeting message (`<= 200` chars).
3. Test both enquiry forms (`/event-support` and `/hospital-and-corporate`) and the header/mobile Call & WhatsApp buttons after deploying.

---

## 7. Google Business Profile & Google Maps

Maps are **never embedded** as iframes. Only external links are rendered.

1. Create or claim the **Google Business Profile** for the business.
2. Copy the public share URLs into `content/site-settings.json`:
   - `mapLink`: external Google Maps link
   - `googleBusinessProfileUrl`: public Business Profile URL (also feeds `sameAs` in JSON-LD)
3. Ensure the business name, phone number, address, and opening hours match `content/site-settings.json` consistently.

---

## 8. Pre-Launch Verification Checklist

Run these checks before pointing live traffic to the production deployment:

1. **Remove all `PLACEHOLDER` tokens** from `content/site-settings.json` (and any published content files).
2. **Run production guard check locally:**
   - PowerShell: `$env:DEPLOY_ENV = 'production'; npm run validate`
   - Bash: `DEPLOY_ENV=production npm run validate`
   - Confirm it exits `0` with zero errors.
3. **Run full local verification:**
   - `npx astro check` and `npx tsc --noEmit`
   - `npm run test`
   - `npm run build`
4. **Verify live URLs after deploy:**
   - `https://<domain>/robots.txt` allows `/` and disallows `/keystatic`.
   - `https://<domain>/sitemap.xml` lists all 10 public routes and excludes `/404` and `/keystatic`.
   - Public pages do **not** emit `noindex` in production; `/404` and `/keystatic` **always** emit `noindex, nofollow`.
5. **External quality checks:**
   - **Google Rich Results Test** & **Schema.org Validator:** confirm `EmergencyService` / `LocalBusiness` on all public pages and `FAQPage` on `/faq` with `0` errors.
   - **Lighthouse (Mobile):** aim for `>= 95` across Performance, Accessibility, Best Practices, and SEO on Home, Services, Event Support, Gallery, and Contact.
