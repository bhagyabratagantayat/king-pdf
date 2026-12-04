# SEO STRATEGY — PDF_PLATFORM

**Brand Placeholder:** `PDF_PLATFORM` (dynamically bound via `NEXT_PUBLIC_APP_NAME` & `NEXT_PUBLIC_SITE_URL`)  
**Goal:** Establish clean, crawlable, mobile-first organic search architecture across all 32 PDF tools without duplicate thin content, spam, or misleading ranking claims.

---

## 1. Core Architectural Principles

1. **Individual Server-Rendered Tool Landing Pages:** Every tool (`/tools/<slug>`) renders full semantic HTML (H1, intro, feature overview, step-by-step usage, supported file formats, honest limitations, privacy note, FAQ, related tools) on the server (`Next.js App Router` SSR/SSG), independent of background worker availability.
2. **Configurable Brand & Canonical Discipline:** Title templates, `<link rel="canonical">`, Open Graph `og:url` / `og:site_name`, Twitter cards, and JSON-LD read strictly from `packages/configuration/src/brand.ts` so rebranding requires updating a single config layer.
3. **Strict Index / Noindex Governance:**
   - **Indexable (`index, follow`):** `/`, `/tools`, all 32 `/tools/<slug>` pages, `/security`, `/privacy`, `/terms`, `/about`.
   - **Non-Indexable (`noindex, nofollow`):** `/download/*`, `/jobs/*`, `/admin/*`, `/account/*`, `/login`, `/register`, `/api/*` (via meta robots + `X-Robots-Tag` headers + `robots.txt` disallow rules).
4. **Accurate Structured Data Only:** Emit `WebApplication` / `SoftwareApplication` + `BreadcrumbList` + `FAQPage` JSON-LD strictly using verified free/feature facts without fabricated aggregate star ratings or unverified review counts.
5. **Core Web Vitals Focus for Search:** Heavy interactive modules (`pdfjs-dist` canvas viewer, HTML overlay drawing tools, chart/grid helpers) are dynamically imported only when a file is selected, protecting mobile LCP (target <= 2.5s), INP (<= 200ms), and CLS (<= 0.1).
