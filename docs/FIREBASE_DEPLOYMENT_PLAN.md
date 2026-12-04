# FIREBASE HOSTING & DEPLOYMENT PLAN — KING PDF (`kingpdf`)

## 1. Verified Firebase Project State
- **Firebase CLI Account:** `pdfsoftware2027@gmail.com` (`firebase-tools@15.37.0`)
- **Project ID / Number:** `kingpdf` / `431033839782`
- **Hosting Site ID:** `kingpdf`
- **Primary URLs:** `https://kingpdf.web.app`, `https://kingpdf.firebaseapp.com`
- **Active Billing Plan:** **Spark (Free)** — verified via `firebase apphosting:backends:list` (`firebaseapphosting.googleapis.com` requires Blaze upgrade).

## 2. Hosting Architecture Decision
Because the `kingpdf` project is currently on the **Spark (Free)** plan:
1. **Frontend Web App (`apps/web`) -> Firebase Hosting Static CDN (`apps/web/out`):**
   - Configure Next.js `output: 'export'` with `trailingSlash: false` and `images: { unoptimized: true }` so every tool landing page, category hub, homepage, blog guide, `sitemap.xml`, `robots.txt`, and `404.html` exports cleanly as static HTML/CSS/JS with zero SSR cold starts and global CDN delivery.
2. **Routing, Redirects & Security Headers -> `firebase.json`:**
   - `cleanUrls: true` and `trailingSlash: false` ensure direct refreshes on `/tools/merge-pdf`, `/blog/...`, `/faq`, `/features`, etc. return HTTP `200` directly from CDN.
   - `redirects` handles permanent `301` consolidation (`/merge-pdf` -> `/tools/merge-pdf`, `/tools/remove-pages` -> `/tools/remove-pdf-pages`, `/tools/extract-pages` -> `/tools/extract-pdf-pages`, `/tools/ai-summarizer` -> `/tools/ai-pdf-summarizer`, etc.).
   - `headers` enforces `X-Robots-Tag: noindex, nofollow` on `/admin/**`, `/account/**`, `/login/**`, `/register/**`, `/download/**`, `Cache-Control: public, max-age=31536000, immutable` on `/_next/static/**`, and strict security headers (`X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy: strict-origin-when-cross-origin`).
3. **PDF Processing Continuity on Spark Plan + Future Blaze/Cloud Run Upgrade:**
   - **Built-in Client-Side Local Engine (`pdf-lib` MIT + `pdfjs-dist` Apache-2.0 + `fflate` MIT):** Runs genuine in-browser binary PDF/image/Markdown/summary generation directly on `https://kingpdf.web.app` for client-capable tools (`merge-pdf`, `split-pdf`, `remove-pdf-pages`, `extract-pdf-pages`, `organize-pdf`, `rotate-pdf`, `crop-pdf`, `add-page-numbers`, `add-watermark`, `edit-pdf`, `compress-pdf`, `jpg-to-pdf`, `png-to-pdf`, `pdf-to-jpg`, `pdf-to-markdown`, `ai-pdf-summarizer`) when no external API server is attached.
   - **Full Python/Chromium Server Backend (`apps/api` + `workers/`):** Runs 100% of all 33 tools locally (`localhost:4000`) and via `infrastructure/docker/` when deployed to Cloud Run (once Blaze billing is enabled and `NEXT_PUBLIC_API_BASE_URL` / Firebase Hosting Cloud Run rewrite `/api/**` is connected). Tools strictly needing server binaries (`ocr-pdf`, Office conversions, `html-to-pdf`, `pdf-to-pdfa`, `repair-pdf`, `pdf-forms`, `unlock-pdf`, `protect-pdf`, `sign-pdf` PKCS#12, `redact-pdf`, `compare-pdf`, `translate-pdf`) clearly state when Cloud Backend API connection is required on Spark hosting rather than simulating output.

## 3. Rollout Sequence
1. Configure `.firebaserc` (`default: "kingpdf"`) and `firebase.json` (`public: "apps/web/out"`).
2. Set production brand & URL env (`NEXT_PUBLIC_APP_NAME="KING PDF"`, `NEXT_PUBLIC_SITE_URL="https://kingpdf.web.app"`).
3. Run clean production build (`npm run build`), unit/integration/security/Python tests, Playwright desktop/mobile E2E, and Lighthouse audit locally.
4. Deploy Firebase Hosting **Preview Channel** (`firebase hosting:channel:deploy preview-seo --project kingpdf --expires 7d`) using Node `v22.23.5` (compatible with `firebase-tools@15.37.0`).
5. Validate live preview URL (`kingpdf--preview-seo-...web.app`) across routes, sitemaps, headers, mobile layout, and real tool downloads.
6. Deploy verified build to **Live Channel** (`firebase deploy --only hosting --project kingpdf`) and confirm HTTP `200` on `https://kingpdf.web.app`.
