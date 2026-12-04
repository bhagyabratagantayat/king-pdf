# SYSTEM ARCHITECTURE — PDF_PLATFORM

**Project Identifier:** `PDF_PLATFORM`  
**Architectural Style:** Modular Monorepo with Clean Control Plane (Next.js + Fastify API) and Isolated Data-Plane Execution Workers (Python PDF/OCR/Conversion/AI Engines)

---

## 1. High-Level Layered Separation

```text
+-----------------------------------------------------------------------------------+
|                         CLIENT LAYER (Desktop & Mobile Browser / PWA)             |
|  Next.js App Router (SSR SEO Tool Pages) + Client PDF.js Viewer + Uploader + SW   |
+-----------------------------------------+-----------------------------------------+
                                          | HTTPS / REST (/api/v1/*) + XHR Progress
                                          v
+-----------------------------------------------------------------------------------+
|                        API & CONTROL PLANE (apps/api - Fastify TS)                |
|  1. Security Middleware (CORS, CSRF/Origin, Helmet Headers, Rate Limiter)         |
|  2. Auth & RBAC Service (Session Cookies, Argon2/scrypt Passwords, Admin Guard)   |
|  3. Upload Gateway (Magic-Byte Inspection, Size/Count Limits, Random ID Vault)    |
|  4. Queue Coordinator & Backpressure Manager (SQLite Queue / BullMQ+Redis)        |
|  5. Retention & Cleanup Scheduler (TTL Reaper + "Delete Now" Purger)              |
|  6. Usage Metering & Tier Limit Policy Engine (Guest / Free / Pro Config)         |
|  7. Admin Telemetry, Audit Logs & Security Events Controller                      |
+--------------------+--------------------------------------------+-----------------+
                     | Job Dispatch (Subprocess / Queue)          | SQL Repository
                     v                                            v
+---------------------------------------+     +-------------------------------------+
|   ISOLATED WORKER PLANE (workers/)    |     |  PERSISTENCE & PRIVATE STORAGE      |
|  - pdf-worker (pikepdf/pypdf/pyHanko) |     |  - DB: SQLite (dev) / PostgreSQL    |
|  - conversion-worker (Chromium/Office)|     |    (prod Docker) via Migrations     |
|  - ocr-worker (EasyOCR/RapidOCR)      |     |  - Vault: runtime-storage/private/  |
|  - ai-worker (LexRank/Argos/Markdown) |     |    (Random UUID blobs, AES opt,     |
|  Per-job temp sandbox + hard timeouts |     |     no raw document text in DB)     |
+---------------------------------------+     +-------------------------------------+
```

---

## 2. Explicit Separation of the 10 Required Concerns

1. **Frontend Application (`apps/web/`)**: Next.js 16/15 App Router delivering statically/server-rendered SEO landing pages (`/`, `/tools/<slug>`, `/security`, `/privacy`, `/terms`), tool-specific interactive workspaces, client-side PDF.js preview, WCAG 2.2 AA accessible controls, and static-only PWA Service Worker.
2. **Backend API (`apps/api/`)**: Fastify TypeScript HTTP REST `/api/v1` service handling uploads, job creation, job status/SSE/adaptive polling, expiring signed downloads, immediate deletion, health metrics, auth, and admin controls.
3. **Authentication & User Management (`apps/api/src/modules/auth/`)**: Optional user registration/login via scrypt/bcrypt hashed passwords, `user_sessions` HttpOnly session tokens, RBAC role enforcement (`guest`, `user`, `admin`), brute-force lockout protection, audit trail logging. Anonymous guest workflows operate cleanly without forced account writes.
4. **PDF Processing Engine (`packages/pdf-engine/` + `workers/pdf-worker/`)**: Structural PDF transformations, optimization, repair, form inspection/filling/flattening, PAdES cryptographic signing/validation, content-stream redaction + verification, comparison.
5. **OCR & AI Services (`workers/ocr-worker/`, `workers/ai-worker/`)**: Scanned-page detection, multilingual OCR (English + Indian scripts), searchable `Tr 3` layer synthesis, on-device chunked extractive summarization (distinguishing verbatim facts from summary), offline translation + consented external adapter boundary, Markdown extraction.
6. **Background Worker System (`apps/api/src/queue/` + `workers/`)**: Dual queue driver (`database` durable SQLite queue locally; `bullmq` + Redis in clustered Docker), concurrency caps (`MAX_CONCURRENT_JOBS`), queue backpressure (`MAX_QUEUE_DEPTH`), hard wall-clock timeouts (`JOB_TIMEOUT_MS`), heartbeat tracking, safe cancellation & retry, automatic sandbox temp directory purge.
7. **Database (`database/` + `apps/api/src/db/`)**: Normalized 18-table relational schema supporting native `node:sqlite` in single-node/dev mode and `pg` (PostgreSQL) in container/production deployments, driven by numbered SQL migrations and idempotent seeds.
8. **File Storage (`apps/api/src/storage/`)**: Private non-public storage vault (`STORAGE_DRIVER=local` encrypted/keyed local vault outside `apps/web/public`, or `STORAGE_DRIVER=s3` S3-compatible interface). Internal filesystem paths are never serialized in API responses.
9. **Monitoring (`infrastructure/monitoring/` + `/api/v1/health`, `/api/v1/admin/telemetry`)**: Structured JSON logging (scrubbing passwords and document text), worker memory/CPU probes, queue depth, latency percentiles, failure rates, retention reaper metrics, Prometheus text exposition endpoint.
10. **Administration (`apps/web/src/app/admin/` + `apps/api/src/modules/admin/`)**: Server-enforced admin dashboard covering job statistics, queue & worker health, storage consumption, tool enable/disable toggles, retention TTL settings, tier usage limits, user role management, security events, and immutable `admin_audit_logs`.

---

## 3. Monorepo Module Map

```text
D:\TEST PROJECT\PDF SOFTWARE\
├── apps/
│   ├── web/              # Next.js SSR + PWA + Tool Workspaces + Admin UI
│   └── api/              # Fastify REST API v1 + Auth + Queue + Retention Reaper
├── workers/
│   ├── common/           # Shared worker protocol, validation, PDFium/font helpers, redaction/compliance checks
│   ├── pdf_worker/       # Tools: Merge, Split, Remove, Extract, Organize, Compress, Repair, Rotate, PageNumbers, Watermark, Crop, Edit, Forms, Unlock, Protect, Sign, Redact, Compare
│   ├── conversion_worker/# Tools: JPG/Word/PPTX/XLSX/HTML -> PDF, PDF -> JPG/Word/PPTX/XLSX/PDFA
│   ├── ocr_worker/       # Tool: OCR PDF + shared scanned-page detector
│   └── ai_worker/        # Tools: AI Summarizer, Translate PDF, PDF to Markdown
├── packages/
│   ├── shared/           # Canonical 32-tool catalogue, TypeScript contracts, error codes
│   ├── configuration/    # Centralized brand placeholder (PDF_PLATFORM), SEO defaults, limits, themes
│   ├── validation/       # Zod request validators, path sanitization, magic-byte & zip-bomb guards
│   ├── pdf-engine/       # Worker pool & subprocess isolation bridge (timeout, abort, telemetry)
│   └── ui/               # Accessible blue-and-white design primitives, PDF.js canvas viewer
├── database/
│   ├── migrations/       # Reproducible numbered DDL scripts
│   └── seeds/            # Roles, 32 tool definitions, default settings, tier plans
├── infrastructure/
│   ├── docker/           # Production multi-stage Dockerfiles (incl. LibreOffice, Tesseract, veraPDF) + docker-compose.yml
│   └── monitoring/       # Prometheus/Grafana scrape configs & alert rules
├── tests/                # Synthetic corpus + unit/integration/E2E/security/performance suites
└── docs/                 # Full architecture, security, legal drafts, SEO, and test reports
```

---

## 4. Network, Resilience & Security Boundaries

- **Idempotency & Slow Networks:** Client generates per-submission `Idempotency-Key` UUID; interrupted uploads or status requests retry with capped exponential backoff without spawning duplicate jobs.
- **Process Sandboxing:** Each Python worker invocation executes inside an isolated job workspace directory (`runtime-storage/tmp/<job_id>`), uses argument arrays (`execFile`/`spawn` with `shell: false` — never shell string interpolation), and forcibly terminates if memory or time bounds are breached.
- **URL Input SSRF Prevention (HTML to PDF):** Strict pre-flight DNS resolution and IP range blocklist rejecting loopback (`127.0.0.0/8`, `::1`), RFC1918 private (`10/8`, `172.16/12`, `192.168/16`), link-local (`169.254/16`), and non-HTTP(S) schemes before passing HTML/URL to Chromium.
- **Download Isolation:** File downloads require an HMAC-SHA256 signed query/path token tied to `jobId`, `fileId`, and `expiresAt`, streamed directly from private storage with `X-Content-Type-Options: nosniff` and sanitized `Content-Disposition: attachment`.
