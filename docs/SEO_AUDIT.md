# PRE-IMPLEMENTATION SEO AUDIT — KING PDF (`kingpdf`)

**Audit Date:** `2026-12-04`
**Inspected Repository Root:** `D:\TEST PROJECT\PDF SOFTWARE`

## 1. Current Stack & Rendering Audit
- **Frontend Framework:** Next.js `15.5.29` App Router (`apps/web`), TypeScript, Tailwind CSS.
- **Backend Architecture:** Fastify `5.x` (`apps/api`) orchestrating SQLite/PostgreSQL storage and isolated Python `3.12.8` document processing workers (`workers/`).
- **Current Rendering Mode:** Static/SSG build generating `46/46` pre-rendered routes via `generateStaticParams()`, combined with Next.js server-config `headers()` and `redirects()` in `apps/web/next.config.mjs` (no `output: 'export'` configured yet).
- **Client-Side Hydration & JS:** Shared bundle `103 kB`; homepage First Load JS `128 kB`; `/tools/[slug]` First Load JS `127 kB`. PDF page inspection uses local Apache-2.0 `pdfjs-dist` worker (`/pdf.worker.min.mjs`).

## 2. Current Firebase Configuration Audit
- **Authenticated Firebase Account:** `pdfsoftware2027@gmail.com` (via `firebase-tools@15.37.0`).
- **Active Project Verified:** Project ID `kingpdf` (`Project Number: 431033839782`), Hosting Site ID `kingpdf` (`https://kingpdf.web.app`, `https://kingpdf.firebaseapp.com`).
- **Hosting Config Files:** Neither `firebase.json` nor `.firebaserc` existed prior to this audit.
- **Billing / Plan Audit (`firebase apphosting:backends:list --project kingpdf`):** Project `kingpdf` is currently on the **Firebase Spark (free)** tier; Firebase App Hosting and Cloud Run APIs are disabled by Google Cloud until Blaze pay-as-you-go billing is enabled.
- **Local Tooling Finding:** System default Node `v26.4.0` triggers an `undici` dispatcher mismatch (`InvalidArgumentError: invalid onError method`) inside `firebase-tools@15.37.0` behind HTTP proxy env vars; running `firebase-tools` under Node `v22.23.5` resolves API connectivity cleanly.

## 3. Existing Route, Brand & Tool Coverage Audit
- **Brand Identity Gap:** `packages/configuration/src/brand.ts` defaulted to temporary identifier `PDF_PLATFORM` and placeholder domain `http://localhost:3000` instead of `KING PDF` and `https://kingpdf.web.app`.
- **Tool Count & Slugs:** 32 tools existed cleanly in `packages/shared/src/tools.ts`, with minor slug mismatches versus the Phase 3 canonical SEO architecture:
  - `/tools/remove-pages` -> target canonical `/tools/remove-pdf-pages`
  - `/tools/extract-pages` -> target canonical `/tools/extract-pdf-pages`
  - `/tools/ai-summarizer` -> target canonical `/tools/ai-pdf-summarizer`
  - Missing dedicated `/tools/png-to-pdf` page (`png-to-pdf` keyword cluster was previously bundled inside `jpg-to-pdf`).
- **Missing Informational & Authority Pages:** `/features`, `/how-it-works`, `/faq`, `/about`, `/contact`, and `/blog` (+ original guide articles `/blog/[slug]`) were not present.

## 4. Existing Technical SEO Gaps Identified
1. **Structured Data:** `/tools/[slug]` rendered `BreadcrumbList` and `FAQPage` JSON-LD, but lacked homepage `Organization` + `WebSite`, tool `SoftwareApplication` (`WebApplication`) schema, and `Article` schema for guides.
2. **Search Console & Analytics Readiness:** No optional verification meta (`NEXT_PUBLIC_GSC_VERIFICATION`) or GA4 measurement hook (`NEXT_PUBLIC_GA_MEASUREMENT_ID`).
3. **Static Export Compatibility:** Next.js `headers()` and `redirects()` blocked static Firebase Hosting (`output: 'export'`) until moved cleanly to `firebase.json` with `cleanUrls: true` and `trailingSlash: false`.
4. **Sitemaps:** Single flat `/sitemap.xml` existed; needs updated `https://kingpdf.web.app` canonical base URL, `KING PDF` tool slugs including `png-to-pdf` and guide pages, plus split sitemap coverage where helpful without listing `/admin`, `/account`, `/login`, `/register`, or temporary job/download paths.
5. **Static Hosting Tool Processing Gap:** On Spark plan without a Cloud Run backend connected, browser uploads targeting `localhost:4000` fail from external visitors on `https://kingpdf.web.app`. Adding a real client-side fallback engine (`pdf-lib` + `pdfjs-dist` + `fflate`) for browser-capable tools while transparently surfacing server-backend status for server-only engines avoids any broken UX or deceptive placeholders.
