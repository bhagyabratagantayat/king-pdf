# INCIDENT RESPONSE PLAN — PDF_PLATFORM

**Status:** Draft Pre-Launch Operational Playbook  

---

## 1. Incident Classification

| Severity | Examples | Initial Triage Target |
| :--- | :--- | :--- |
| **SEV-1 (Critical)** | Unauthorized access to private storage/download links, SSRF compromise, RCE in worker sandbox, mass admin privilege bypass | Immediate (< 15 min) |
| **SEV-2 (High)** | Repeated brute-force attacks bypassing lockout, retention reaper failure leaving files past SLA, PII leaked in logs | Within 1 hour |
| **SEV-3 (Medium)** | Worker OOM crash loop caused by malformed PDFs, localized queue saturation | Within 4 hours |

## 2. Containment & Eradication Workflow

1. **Detect:** Inspect `/api/v1/admin/security-events`, `/api/v1/health`, and structured API logs (`security_events` table).
2. **Contain:**
   - Rotate `DOWNLOAD_SIGNING_SECRET` / `SESSION_SIGNING_SECRET` (immediately invalidating signed download URLs and sessions).
   - Toggle vulnerable tool off via Admin Tool Availability switch (`tool_definitions.is_enabled = false`) without redeploying frontend.
   - Purge active transient storage and terminate hung worker processes.
3. **Notify:** Prepare regulatory notification assessment if Indian CERT-In directions (6-hour cyber incident reporting rules where applicable) or DPDP Act 2023 breach notification obligations apply in production.
4. **Post-Incident Audit:** Record root cause, affected job counts (not document contents), code fix, and regression security test in `tests/security/`.
