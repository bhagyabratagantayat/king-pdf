# SECURITY POLICY — PDF_PLATFORM

**Status:** Development Baseline (Pre-Production Security Architecture Draft)  
**Identifier:** `PDF_PLATFORM` (configurable)

---

## 1. Security Architecture Summary

`PDF_PLATFORM` is engineered so security controls are enforced programmatically across upload ingestion, processing isolation, storage boundaries, authentication, and retention expiration. We explicitly avoid unverified claims (such as claiming external ISO certifications, SOC 2 audits, hardware HSM attestations, or "zero backups in existence" unless provisioned in target infrastructure).

---

## 2. Implemented Controls

### 2.1 File Ingestion & Validation
- Every uploaded binary is inspected on the server via magic-byte header signatures and container validation (not browser `File.type` or file extension alone).
- Path characters (`..`, `/`, `\`, null bytes) are stripped from display filenames; files are persisted solely under server-generated UUIDv4 internal storage identifiers.
- Configurable size (`MAX_UPLOAD_SIZE_MB`) and count (`MAX_FILES_PER_JOB`) quotas are enforced at both multipart stream ingestion and job submission.
- Container archives (`.docx`, `.xlsx`, `.pptx`) are inspected for uncompressed-to-compressed ratio and entry counts prior to XML parsing to reject decompression bombs.

### 2.2 Processing Isolation & Subprocess Safety
- PDF, conversion, OCR, and AI workers run in isolated child processes inside job-scoped temporary workspaces (`runtime-storage/tmp/<jobId>`), never sharing scratch directories across jobs.
- Subprocess invocations strictly use argument vectors (`shell: false`), eliminating shell command injection vectors.
- Wall-clock execution timeouts (`JOB_TIMEOUT_MS`), queue depth caps, and concurrent job limits prevent denial-of-service exhaustion.
- HTML-to-PDF URL inputs undergo pre-flight scheme (`http`/`https`) and DNS/IP validation blocking loopback, link-local metadata (`169.254.169.254`), and private RFC1918 ranges (SSRF protection).

### 2.3 Storage & Confidentiality
- Uploaded files and outputs are stored in a private directory tree (`runtime-storage/private/` or private S3 bucket) inaccessible from static web routes.
- When `STORAGE_ENCRYPTION_KEY` is configured (32-byte key), blobs are encrypted at rest via AES-256-GCM authenticated encryption.
- File downloads require HMAC-SHA256 signed URLs embedding `fileId` and expiry timestamps, served with `X-Content-Type-Options: nosniff` and sanitized `Content-Disposition: attachment`.
- Document unlock/protection passwords and PKCS#12 passphrases are stripped before persisting `processing_jobs` rows or writing application logs.

### 2.4 Authentication, Sessions & Administration
- Account passwords use salted slow key derivation (`scrypt`).
- Sessions use `HttpOnly`, `SameSite=Lax` cookies backed by revocable hashed tokens in `user_sessions`.
- State-changing authenticated routes enforce `Origin` validation and per-route rate limiting plus login brute-force lockout backoff.
- `/api/v1/admin/*` endpoints strictly require server-side verification of an `admin` role and emit immutable entries to `admin_audit_logs`.

### 2.5 AI Processing Boundaries
- Default Summarizer and Translation pipelines prioritize local on-device execution (extractive centrality / offline translation models).
- Forwarding document text to optional external AI providers is disabled by default (`ENABLE_EXTERNAL_AI=false`) and blocked by API validation unless explicit user consent (`aiConsentAccepted: true`) is provided for that submission.
