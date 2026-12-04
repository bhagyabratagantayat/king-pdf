# URL STRUCTURE & INDEXING POLICY — PDF_PLATFORM

## 1. Canonical Route Tree

```text
/                               -> Indexable homepage (directory, drag-and-drop gateway, security summary)
/tools                          -> Indexable categorized catalog directory (32 tools)
/tools/<tool-slug>              -> 32 indexable dedicated tool pages (canonical, SSR, FAQ schema)
/security                       -> Indexable architecture & document protection overview
/privacy                        -> Indexable Privacy Policy draft
/terms                          -> Indexable Terms & Conditions draft
/sitemap.xml                    -> Dynamic XML sitemap listing canonical indexable routes only
/robots.txt                     -> Crawler directives blocking private/transient routes

/login, /register, /account     -> Private auth/account views (noindex, nofollow)
/admin, /admin/*                -> Protected admin operations dashboard (noindex, nofollow, RBAC guarded)
/download/*, /jobs/*            -> Transient job execution states (noindex, nofollow)
/api/v1/*                       -> REST API endpoints (X-Robots-Tag: noindex)
```

## 2. Clean Slug & Redirect Standards

- Lowercase ASCII kebab-case slugs only (`/tools/add-page-numbers`, `/tools/pdf-to-pdfa`).
- Trailing slashes normalized (`trailingSlash: false` in Next.js config).
- Legacy/common shorthand aliases (e.g., `/merge-pdf` -> HTTP 308/301 redirect to `/tools/merge-pdf`) supported cleanly in Next.js redirects to consolidate link equity without duplicate content.
- Dedicated custom `not-found.tsx` (HTTP 404) returning clean navigation back to `/` and `/tools`.
