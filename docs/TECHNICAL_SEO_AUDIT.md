# TECHNICAL SEO AUDIT — PDF_PLATFORM

## 1. Architecture & Rendering Strategy
- **Framework:** Next.js 15.5.29 App Router with static site generation (`generateStaticParams()`) across all 32 tool landing pages (`/tools/[slug]`) plus static routes (`/`, `/tools`, `/security`, `/privacy`, `/terms`).
- **Build Result (`task-506`):** `46/46` routes pre-rendered cleanly (`○` Static and `●` SSG), requiring zero runtime database round-trips for search crawlers fetching HTML content.

## 2. Metadata, Canonical URLs, Open Graph & Structured Data
- Root layout (`apps/web/src/app/layout.tsx`) sets `metadataBase`, site-wide title template (`%s | PDF_PLATFORM`), `openGraph` (`type: 'website'`), manifest `/manifest.webmanifest`, and vector icon `/icon.svg`.
- Each `/tools/[slug]` route defines `generateMetadata()` outputting:
  - Unique `title` (`tool.metaTitle`) and `description` (`tool.metaDescription`)
  - Self-referencing `alternates.canonical` (`/tools/${tool.slug}`)
  - Page-specific `openGraph.title`, `openGraph.description`, and `openGraph.url`
- Every `/tools/[slug]` page injects JSON-LD (`<script type="application/ld+json">`) containing:
  - `BreadcrumbList` (`Home` -> Category -> Tool)
  - `FAQPage` (`mainEntity` mapped from `tool.faqs`)

## 3. Crawlability, Indexation Controls & Semantics
| Check | Target | Verified Status | Evidence |
| --- | --- | --- | --- |
| Dynamic Sitemap (`/sitemap.xml`) | HTTP 200 containing `/`, `/tools`, `/security`, `/privacy`, `/terms` + all 32 `/tools/[slug]` URLs | **PASS** | `full_platform.spec.ts` asserts HTTP 200 and presence of all 32 slugs in XML |
| Robots Policy (`/robots.txt`) | Allow `/`, `/tools`, legal/security pages; Disallow `/api/`, `/admin`, `/account`, `/login`, `/register`, `/download`, `/jobs` + Sitemap directive | **PASS** | `full_platform.spec.ts` verified HTTP 200 and `Disallow: /admin` |
| Private / Utility Route `noindex` | `<meta name="robots" content="noindex, nofollow">` rendered on `/admin`, `/account`, `/login`, `/register` | **PASS** | `edge_and_a11y.spec.ts` asserted `robots` meta contains `noindex` on `/admin`; layout metadata applied to all four routes |
| Semantic Landmark & Heading Structure | Single `<h1>`, `<main>`, `<nav>`, labeled controls, zero alt-less `<img>` | **PASS** | `edge_and_a11y.spec.ts`: `h1Count: 1`, `hasMain: true`, `hasNav: true`, `imgsWithoutAlt: 0`, `inputsWithoutLabel: 0` |
| Internal Linking & Breadcrumbs | Homepage directory -> Category filters -> Tool cards -> Related Tools section + Header/Footer links | **PASS** | Inspected `apps/web/src/app/tools/[slug]/page.tsx` and desktop screenshot |

## 4. Known Gaps / Scope Not Executed Locally
- **External Search Console & Live Production Crawl (Screaming Frog / Ahrefs / Google Search Console):** **NOT TESTED** — stopped prior to domain connection and deployment per project instructions.
- **Standalone Lighthouse SEO CLI Score:** **NOT TESTED** — Chrome DevTools DOM, meta, semantic, and Web Vitals telemetry were measured directly in Playwright.
