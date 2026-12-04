# SYSTEM DESIGN — PDF_PLATFORM

**Project Identifier:** `PDF_PLATFORM`  

---

## 1. End-to-End Request Lifecycle

### 1.1 Upload Phase (Slow-Network & Mobile Resilient)
1. User selects/drops file(s) in tool workspace (`/tools/<slug>`).
2. Client performs instant UX pre-check (extension, count, configured tier limit) without relying on it for security.
3. Client computes/generates a random `clientUploadId` and uploads each file via `POST /api/v1/uploads` (`multipart/form-data`) using `XMLHttpRequest` to emit real byte-level progress (`0-100%`) + `AbortController`-equivalent `.abort()` support.
4. On network drop / 5xx error, client retries automatically with capped exponential backoff (`1s`, `2s`, `4s`, max 3 attempts) + manual retry button.
5. Fastify API streams upload to isolated staging path, verifies magic bytes + MIME + zip-bomb ratio (for OOXML containers), hashes SHA-256, moves blob into `runtime-storage/private/uploads/<uuid>.bin` (AES-256-GCM encrypted if key set), inserts `uploaded_files` row, and returns `{ fileId, filename, sizeBytes, detectedMime, pageCount?, encrypted?, previewToken }` without internal disk paths.

### 1.2 Job Submission & Queue Scheduling
1. User configures tool-specific parameters (e.g., crop box, redaction rects, encryption cipher, watermark coordinates, AI consent flag) and clicks Process.
2. Client sends `POST /api/v1/jobs` with `Idempotency-Key` UUID header, `toolSlug`, `inputFileIds`, and `options`.
3. API validates tool enablement (`tool_definitions.is_enabled`), tier limits (`file_size`, `daily_jobs`, `max_files`), Zod parameter schema, and queue backpressure (`queued + active < MAX_QUEUE_DEPTH`).
4. **Secret Scrubbing:** Password/passphrase keys (`password`, `userPassword`, `ownerPassword`, `passphrase`) are passed ONLY to ephemeral worker IPC memory/stdin JSON and scrubbed as `"[REDACTED]"` before storing `processing_jobs.options_json`.
5. Job status starts `queued` and is picked up by the queue dispatcher (SQLite worker loop or BullMQ worker).

### 1.3 Isolated Processing & Output Verification
1. Dispatcher spawns isolated Python worker (`workers/run_worker.py` via `spawn(..., { shell: false })`) in ephemeral directory `runtime-storage/tmp/<jobId>`.
2. Worker writes progress JSON lines to stdout/progress callback -> updates `processing_jobs.progress_percent` and inserts `processing_job_events`.
3. After tool execution, worker runs an **independent output validator** (`validate_output_artifact`): checks non-zero bytes, PDF header & `pikepdf`/`pypdf` openability, expected page count/rotation/encryption/signature/redaction text absence, and records validation summary JSON.
4. On completion, output file(s) move into `runtime-storage/private/outputs/<uuid>.bin`, temp sandbox `runtime-storage/tmp/<jobId>` is unconditionally removed, and HMAC download URLs (`/api/v1/downloads/<fileId>?token=<sig>&exp=<ts>`) are generated.

### 1.4 Client Progress, Preview & Cleanup
1. Client connects to adaptive SSE (`GET /api/v1/jobs/<jobId>/stream`) or adaptive polling fallback (`GET /api/v1/jobs/<jobId>`) with automatic reconnect if network toggles offline/online.
2. On `completed`, UI renders output summary metrics (e.g., compression savings, verification badge, comparison diffs, OCR detected language/pages, AI extracted facts vs. summary), inline preview where applicable, Download button, and **"Delete Files Now"** action (`DELETE /api/v1/jobs/<jobId>/files`).
3. Background Retention Reaper wakes every `CLEANUP_SWEEP_INTERVAL_SECONDS` (default 60s), deletes files past `expires_at` and orphaned temp dirs, marks rows `expired`, and logs custody proof in `file_retention_records`.
