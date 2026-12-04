# PDF_PLATFORM — Modular Online PDF Workspace

**Status:** Development & Verification Candidate (Pre-Deployment; Not Deployed)  
**Configurable Identifier:** `PDF_PLATFORM` (brand name, domain, theme palette, and SEO metadata live in `packages/configuration/src/brand.ts` and `.env.example`).

---

## Architecture Overview

- **`apps/web/`**: Next.js 15 App Router frontend delivering SSR SEO tool landing pages (`/tools/<slug>`), interactive PDF.js workspace, PWA static shell (`/sw.js`), and protected Admin Dashboard (`/admin`).
- **`apps/api/`**: Fastify TypeScript REST API (`/api/v1`) providing magic-byte upload verification, dual database adapters (`node:sqlite` locally / PostgreSQL in production), durable queue coordinator with backpressure (`QUEUE_DRIVER=database` locally / `bullmq`+Redis), signed HMAC expiring downloads, scrypt session auth, RBAC, and scheduled TTL file retention purging.
- **`workers/`**: Isolated Python 3.12 document processing workers (`pdf_worker`, `conversion_worker`, `ocr_worker`, `ai_worker`) using commercial-safe MIT/BSD/Apache-2.0/MPL-2.0 dependencies (`pypdf`, `pypdfium2`, `pdfplumber`, `reportlab`, `python-docx`, `python-pptx`, `openpyxl`, `mammoth`, `pyhanko`, `rapidocr_onnxruntime`, `argostranslate`, `scikit-learn`) + Headless Chromium HTML-to-PDF and LibreOffice container adapter.
- **`packages/`**: Shared workspace packages (`shared`, `configuration`, `validation`, `pdf-engine`, `ui`).
- **`database/`**: Normalized 18-table SQL schema migrations and deterministic seeds.
- **`infrastructure/`**: Production Dockerfiles, Compose stack (`postgres`, `redis`, `api`, `web`), and Prometheus scrape config.
- **`tests/`**: Synthetic corpus generator, Unit (`node:test` + `pytest`), Integration, Security, Playwright E2E (Chrome + Edge, desktop + mobile 375px + Slow 3G), and Load Benchmarks.
- **`docs/`**: Complete planning, architecture, dependency license audit, threat model, SEO plan, draft policies, and verification reports.

---

## Quick Verification Commands (Windows PowerShell)

```powershell
# 1. Build all TS packages, API & Next.js production bundle
npm run build

# 2. Run JS Unit, Integration, and Security test suites
npm run test:unit
npm run test:integration
npm run test:security

# 3. Run Python 39-test suite across all 32 tools + negative error paths
.\.venv\Scripts\python.exe -m pytest -v tests/unit/python

# 4. Run full live E2E (32 browser tool workflows, mobile 375px, Edge, CWV) & Load Benchmarks
node tests/performance/run_live_audit.mjs
```
