# SECURITY TEST REPORT — PDF_PLATFORM

**Verification Timestamp:** `2026-12-04` (`task-506` & `task-511`)
**Suites Executed:** `tests/unit/validation.test.ts` (5/5), `tests/integration/api_full_lifecycle.test.ts` (1/1), `tests/security/security_suite.test.ts` (1/1), `tests/unit/python/test_negative_cases.py` (7/7), `tests/e2e/edge_and_a11y.spec.ts` (`/admin` RBAC + headers).

## 1. Automated Security Verification Matrix
| Control Domain | Attack / Test Vector | Observed Behavior | Status |
| --- | --- | --- | --- |
| Magic-Byte Upload Verification | Uploaded spoofed Windows PE (`MZ\x90\x00...`) renamed `trojan.pdf` (`application/pdf`) | Rejected with HTTP `400`, error code `UPLOAD_INVALID_SIGNATURE` (`security_suite.test.ts`, `validation.test.ts`) | **PASS** |
| Path Traversal & Filename Sanitization | Uploaded `../../../evil;whoami|cat.pdf` and tested `assertInsideDirectory` escapes | Directory components and shell metacharacters stripped; traversal raises explicit error (`security_suite.test.ts`, `validation.test.ts`) | **PASS** |
| SSRF Protection (HTML-to-PDF) | Submitted `http://127.0.0.1:4000/api/v1/health`, `http://169.254.169.254/latest`, `http://localhost:3000`, `file:///etc/passwd`, RFC1918 targets | All blocked HTTP `400`, error code `SSRF_BLOCKED` (`security_suite.test.ts`, `validation.test.ts`) | **PASS** |
| External AI Consent Gate | Triggered `ai-summarizer` with `engine: 'external_ai'` and `aiConsentAccepted: false` | Blocked HTTP `400`, error code `AI_CONSENT_REQUIRED` (`security_suite.test.ts`) | **PASS** |
| Secret Parameter Scrubbing | Submitted `protect-pdf` with `userPassword: "SuperSecretDocPass!99"`, inspected SQLite `processing_jobs.options_json` | Plaintext password absent from DB row, replaced with `[REDACTED]` (`api_full_lifecycle.test.ts`) | **PASS** |
| Encryption at Rest & Signed Downloads | Configured 32-byte hex AES key; requested download URL and mutated HMAC `token=0000deadbeef` | Valid signed URL returned HTTP `200` (`%PDF-`); tampered HMAC token rejected HTTP `403` (`api_full_lifecycle.test.ts`) | **PASS** |
| Immediate Deletion & Custody Trail | Invoked `DELETE /api/v1/jobs/:jobId/files` via API and browser UI, re-requested output download | Subsequent `GET` returned HTTP `404`; `file_retention_records` persisted `deletion_reason = 'user_deleted'` with `verified_removed = 1` | **PASS** |
| Automatic TTL Expiry Purge | Backdated `uploaded_files.expires_at` and triggered `vault.sweepExpired()` | Deleted expired file bytes and recorded purge cleanly (`security_suite.test.ts`) | **PASS** |
| CSRF Origin Enforcement | Sent `POST /api/v1/auth/logout` with spoofed `Origin: https://attacker.example.com` | Rejected HTTP `403` (`security_suite.test.ts`) | **PASS** |
| Auth Brute-Force Lockout | Submitted 5 incorrect logins for `victim@example.invalid`, followed by valid password on 6th attempt | Account locked returning HTTP `423` (`security_suite.test.ts`) | **PASS** |
| Admin RBAC & Maintenance Toggle | Requested `/api/v1/admin/overview` unauthenticated; authenticated as seeded admin and disabled `repair-pdf` | Unauthenticated returned HTTP `401`; admin toggled tool returning HTTP `200`, causing subsequent `repair-pdf` jobs to reject HTTP `503` cleanly (`api_full_lifecycle.test.ts`, `edge_and_a11y.spec.ts`) | **PASS** |
| Negative Worker & Redaction Honesty | Corrupted PDFs, empty file, wrong unlock password (no brute-force), no forms, no tables, encrypted merge | Explicit honest failures (`UNRECOVERABLE_PDF`, `WRONG_PASSWORD`, `NO_FORM_FIELDS`, `NO_TABLES_FOUND`, `UNAVAILABLE_TRANSLATION_PAIR`); redaction permanently strips underlying text verified by re-extraction (`test_all_32_tools.py`, `test_negative_cases.py`) | **PASS** |

## 2. Residual Controls & Scope Outside Local Simulation
- **Live Malware Antivirus Daemon (ClamAV):** Provisioned cleanly in target production Docker blueprint (`infrastructure/docker/`); **NOT TESTED** as a live daemon locally.
- **Third-Party Penetration Test / WAF Ruleset:** Architecture implements CSP/helmet headers, Origin checks, rate limiting, and non-shell `spawn` worker isolation; external network WAF / external pentest is **NOT TESTED** pre-deployment.
