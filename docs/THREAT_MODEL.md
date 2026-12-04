# SECURITY THREAT MODEL — PDF_PLATFORM

**Project Identifier:** `PDF_PLATFORM`  
**Methodology:** STRIDE + OWASP Top 10 / File-Processing Sandboxing Risk Analysis  

---

## 1. Critical Trust Boundaries

1. **Boundary B1 (Untrusted Browser Client -> Public Next.js / Fastify Edge):** File uploads, form inputs, authentication credentials, query strings, HTML/URL inputs.
2. **Boundary B2 (Fastify API -> Private Storage & Database):** Signed upload/download grants, idempotency keys, file metadata persistence, session validation.
3. **Boundary B3 (Fastify API -> Isolated Worker Subprocess):** Untrusted binary document payloads parsed by third-party native/Python libraries (`libqpdf`, `PDFium`, `pdfminer`, `Pillow`, `Chromium`, OCR models).
4. **Boundary B4 (Conversion Worker -> External Network for HTML-to-PDF URLs or Optional Consented AI Provider):** Outbound HTTP/DNS boundary.
5. **Boundary B5 (Admin Routes -> System Configuration & Audit Logs):** Privilege elevation risk if authorization relies solely on UI routing.

---

## 2. STRIDE Threat Register & Concrete Controls

| Threat ID | Threat Scenario | Category | Severity | Mitigation Implemented in Codebase |
| :--- | :--- | :--- | :--- | :--- |
| **T-01** | Malicious file extension spoofing (`.exe`/`.html`/polyglot renamed `.pdf`/`.docx`/`.jpg`) | Tampering / Spoofing | High | Server-side magic-byte inspection (`%PDF-`, ZIP OOXML PK container signature + internal XML checks, JPEG/PNG/WebP headers, HTML UTF-8 check); reject mismatched MIME/headers. |
| **T-02** | Path traversal or shell injection via malicious `filename` (`../../etc/passwd`, `a;rm -rf`) | EoP / RCE | Critical | Uploaded filenames sanitized with allowlist basename stripping only for display metadata; disk storage uses pure server-generated UUIDv4 internal IDs; all subprocesses invoke `spawn`/`execFile` with `shell: false` and argv arrays only. |
| **T-03** | Archive / Decompression / Image Pixel Bombs (`DOCX`/`XLSX`/`PPTX`/`ZIP`/huge DPI images) exhausting RAM | DoS | High | Strict compressed upload size limits (`MAX_UPLOAD_SIZE_MB`), ZIP entry count/uncompressed-ratio inspection prior to Office extraction, `Pillow.Image.MAX_IMAGE_PIXELS` cap, worker timeout + RSS guard. |
| **T-04** | SSRF via HTML-to-PDF URL fetching (`http://127.0.0.1`, `169.254.169.254`, `file:///`) | Information Disclosure | Critical | Enforce scheme allowlist (`http:` / `https:` only), block localhost/metadata hostnames, resolve DNS prior to connection and reject RFC1918/loopback/link-local/CGNAT IPs, pass `--disable-dev-shm-usage` & request interception/block local network targets in Chromium. |
| **T-05** | Unauthorized download / IDOR on private jobs or outputs | Info Disclosure | Critical | Output files sit outside public webroot in `runtime-storage/private/`; downloads validate HMAC-SHA256 signature (`jobId + fileId + exp`), timing-safe check, expiration check, and user ownership if authenticated. |
| **T-06** | PDF active script / XXE / symlink attacks embedded inside uploaded documents | RCE / Disclosure | High | Disable external entity resolution in XML parsers (`defusedxml`/safe lxml flags); strip `/JS`, `/JavaScript`, `/OpenAction` when generating clean archives or PDF/A; execute workers cleanly inside dedicated temp sandboxes cleaned unconditionally in `finally`. |
| **T-07** | Secret leakage (document passwords, PKCS#12 passphrases, user passwords) in logs/DB | Info Disclosure | High | Explicitly strip secret keys (`password`, `ownerPassword`, `userPassword`, `passphrase`, `certificateBase64`) before persisting `processing_jobs.options_json` or emitting structured logs; store account passwords only with slow salted hashing. |
| **T-08** | Unauthorized data exfiltration to external AI APIs | Privacy Violation | High | External AI forwarding disabled by default (`ENABLE_EXTERNAL_AI=false`); when enabled, requires explicit informed consent token per request (`aiConsentAccepted: true`) and clear UI disclosure; local extractive summarizer & offline translator run zero-egress on device. |
| **T-09** | CSRF / Brute-force login / Admin privilege bypass | Auth / EoP | High | `HttpOnly; SameSite=Lax` cookies, CSRF double-submit header / strict `Origin` check on state mutations, per-route rate limiting + login lockout windows, server-side `requireAdmin` preHandler on every `/api/v1/admin/*` route, audit logging. |
| **T-10** | Stale uploaded/output PDFs accumulating indefinitely on disk | Privacy / Storage DoS | Medium | Scheduled Retention Reaper sweeping expired uploads, outputs, and orphaned temp directories + explicit user `"Delete Now"` purge updating `file_retention_records`. |

---

## 3. Security Verification Plan

Dedicated automated tests in `tests/security/` validate T-01 through T-10 against live API endpoints and worker pipelines (including path-traversal filenames, executable disguised as PDF, SSRF loopback URLs, tampered HMAC download tokens, unauthenticated `/api/v1/admin/*` calls, and password redaction checks in SQLite/logs).
