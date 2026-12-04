# SEO IMPLEMENTATION PLAN — KING PDF (`kingpdf`)

## 1. Branding & Canonical Alignment
1. Update configurable defaults in `packages/configuration/src/brand.ts` and `.env` / `.env.production`:
   - `appName`: `KING PDF` (`shortCode: 'KP'`)
   - `tagline`: `Free Online PDF Tools, Converter and Editor`
   - `siteUrl`: `https://kingpdf.web.app`
2. Standardize tool slugs to match clean SEO intent (with `301` redirects in `firebase.json` & backward-compatible worker dispatch aliases):
   - `/tools/remove-pages` -> **`/tools/remove-pdf-pages`** (`301` redirect)
   - `/tools/extract-pages` -> **`/tools/extract-pdf-pages`** (`301` redirect)
   - `/tools/ai-summarizer` -> **`/tools/ai-pdf-summarizer`** (`301` redirect)
   - Add dedicated 33rd tool landing page **`/tools/png-to-pdf`** (targeting PNG-to-PDF search intent natively via lossless/adaptive PNG embedding).
3. Upgrade **Compress PDF** (`workers/pdf_worker/optimize.py` & UI options) with an honest adaptive KB target setting (`100 KB`, `200 KB`, `500 KB`, `1 MB`, or custom) so size-target queries (`compress pdf to 100kb/200kb`) are supported cleanly by actual tool capability.

## 2. Information Architecture & New Authority Pages
Create genuinely informative, high-value, non-thin static pages required by Phase 3:
- `/` — `KING PDF – Free Online PDF Tools, Converter and Editor` (with `Organization` & `WebSite` JSON-LD)
- `/tools` — Complete 33-Tool Categorized Directory
- `/tools/[slug]` — 33 individual tool landing pages (unique SEO title/meta/H1, tool-specific workspace, instructions, formats, limitations, privacy explanation, FAQ, `SoftwareApplication` + `BreadcrumbList` + `FAQPage` schema, breadcrumbs, and related tools)
- `/features` — Platform Capabilities, Engine Architecture & Browser + Server Controls
- `/how-it-works` — Step-by-Step File Lifecycle, Privacy Boundaries & Verification
- `/faq` — Comprehensive Categorized FAQ (`FAQPage` JSON-LD)
- `/about` — Independent Engineering Philosophy & Product Roadmap
- `/contact` — Support, Bug Reports & Security Disclosure Channel
- `/blog` & `/blog/[slug]` — Original long-form guides targeting verified high-utility intents (with `Article` + `BreadcrumbList` JSON-LD):
  1. `/blog/compress-pdf-100kb-200kb-without-blurry-text`
  2. `/blog/ocr-scanned-pdf-to-searchable-text-guide`
  3. `/blog/visual-signature-vs-cryptographic-pades-pdf`
  4. `/blog/permanent-pdf-redaction-vs-black-box-overlay`

## 3. Technical SEO, Sitemaps, Robots & Firebase Hosting Export
- Configure Next.js `output: 'export'`, `trailingSlash: false`, `images: { unoptimized: true }`.
- Move `redirects` & `headers` (`X-Robots-Tag: noindex, nofollow` on utility/auth routes `/admin`, `/account`, `/login`, `/register`, `/download`) to `firebase.json`.
- Emit valid `sitemap.xml` (or sitemap index `/sitemap.xml` -> `/sitemap-tools.xml`, `/sitemap-pages.xml`, `/sitemap-blog.xml`), strictly including canonical indexable routes and excluding `/admin`, `/account`, `/login`, `/register`, `/download`, `/jobs`.
- Add conditional `NEXT_PUBLIC_GSC_VERIFICATION` & `NEXT_PUBLIC_GA_MEASUREMENT_ID` support (active when real user tokens are provided).
- Pre-deployment preview channel deploy -> live validation -> live deploy to `https://kingpdf.web.app`.
