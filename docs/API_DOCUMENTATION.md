# API DOCUMENTATION (REST v1) — PDF_PLATFORM

Base URL (Local Default): `http://localhost:4000`  
Versioning Prefix: `/api/v1`  
Content Type: `application/json` (except `POST /api/v1/uploads` using `multipart/form-data`, `GET /api/v1/downloads/:fileId` returning binary stream, and `GET /api/v1/jobs/:jobId/stream` returning `text/event-stream`).

---

## 1. System & Health Endpoints

- `GET /api/v1/health` -> Returns `{ status, timestamp, memoryRssMb, queue: { queuedCount, activeWorkers, maxConcurrentJobs, maxQueueDepth, queueDriver, workerHeartbeatAt }, storage: { totalBytes, fileCount }, limits }`.
- `GET /api/v1/metrics` -> Prometheus exposition text (`pdf_platform_queue_depth`, `pdf_platform_active_workers`, `pdf_platform_api_rss_bytes`, `pdf_platform_jobs_total`).
- `GET /api/v1/tools` -> Lists all 32 tool definitions merged with runtime admin enable/disable states and effective file size/count caps.

---

## 2. Upload, Inspection & Utility Endpoints

- `POST /api/v1/uploads?toolSlug=<slug>` (`multipart/form-data`, field `file`):
  - Validates byte size cap (`MAX_UPLOAD_SIZE_MB`), extension allowlist, binary magic-byte header, and archive bomb ratios.
  - Returns HTTP `201`: `{ fileId, filename, declaredMime, detectedMime, extension, sizeBytes, sha256Digest, pageCount, isEncrypted, createdAt, expiresAt }`.
- `GET /api/v1/uploads/:fileId/inspect`:
  - Returns page dimensions/rotations and detected AcroForm `/AcroForm` fields (`name`, `type`, `value`, `options`, `coords`).
- `POST /api/v1/uploads/:fileId/search-text` (`{ terms: string[] }`):
  - Searches uploaded PDF coordinates safely for redaction target selection (`matches: [{ page, xPct, yPct, wPct, hPct, matchedText }]`).
- `POST /api/v1/utils/validate-url` (`{ url: string }`):
  - Performs SSRF pre-flight check (scheme + DNS/IP private range blocklist) for HTML-to-PDF.

---

## 3. Jobs, Streaming, Retry, Cancel & Custody Deletion

- `POST /api/v1/jobs` (Header: `Idempotency-Key: <uuid>`, Body: `{ toolSlug, fileIds, options }`):
  - Enforces tool enablement, Zod option validation, SSRF checks, external AI consent checks, daily tier quota, and queue backpressure (`503` + `Retry-After` if full).
  - Returns HTTP `202` (or `200` on deduplicated retry) with `ProcessingJobDTO`.
- `GET /api/v1/jobs/:jobId`: Returns current job status, progress percentage, event log, `resultMeta`, and expiring `outputs`.
- `GET /api/v1/jobs/:jobId/stream`: Server-Sent Events stream emitting live progress updates cleanly until terminal state.
- `POST /api/v1/jobs/:jobId/retry`: Re-queues failed/cancelled jobs safely.
- `POST /api/v1/jobs/:jobId/cancel`: Aborts active worker process cleanly and marks job `cancelled`.
- `DELETE /api/v1/jobs/:jobId/files`: Immediately deletes all uploaded inputs and generated outputs for the job from private storage and logs verified removal to `file_retention_records`.

---

## 4. Expiring Signed Downloads

- `GET /api/v1/downloads/:fileId?token=<hmac>&exp=<ms>[&inline=1]`
  - Verifies timing-safe HMAC-SHA256 signature and expiration timestamp.
  - Streams file from private vault with `X-Content-Type-Options: nosniff`, `X-Robots-Tag: noindex, nofollow`, `Cache-Control: private, no-store`, and sanitized `Content-Disposition`.

---

## 5. Authentication & Account Endpoints

- `POST /api/v1/auth/register` (`{ email, password, displayName }`)
- `POST /api/v1/auth/login` (`{ email, password }` — brute-force lockout after 5 failures)
- `POST /api/v1/auth/logout`
- `GET /api/v1/auth/me`

---

## 6. Protected Administrator Endpoints (Server-Side `admin` Role Required)

- `GET /api/v1/admin/overview` -> Job totals, tool usage, error logs, tools matrix, settings, security events, audit trail.
- `PATCH /api/v1/admin/tools/:slug` -> Toggle `isEnabled`, update per-tool file limits; recorded in `admin_audit_logs`.
- `PATCH /api/v1/admin/settings` -> Update configurable retention window (`retention_minutes`, etc.); recorded in `admin_audit_logs`.
- `POST /api/v1/admin/retention/sweep` -> Trigger immediate expired file purge cycle manually.
