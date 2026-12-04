# DATA RETENTION & DELETION POLICY — PDF_PLATFORM

**Status:** Draft Operational Policy (Configurable Enforcement Window)  

---

## 1. Document File Lifecycle

1. **Uploaded Source Files (`uploaded_files`):** Assigned an expiration timestamp equal to `created_at + DEFAULT_RETENTION_MINUTES` (configurable system setting; default **120 minutes** in reference configuration).
2. **Generated Output Files (`generated_files`):** Assigned an expiration timestamp equal to `created_at + DEFAULT_RETENTION_MINUTES`.
3. **Ephemeral Processing Scratch Directories (`runtime-storage/tmp/<jobId>`):** Deleted immediately upon worker completion, cancellation, or error inside a guaranteed `finally` cleanup handler.
4. **Automated Retention Reaper:** Runs on `CLEANUP_SWEEP_INTERVAL_SECONDS` (default **60 seconds**), locates expired `uploaded_files` and `generated_files`, deletes blobs from private storage, updates file status to `expired`, and writes custody proof rows into `file_retention_records` (`verified_removed = 1`).
5. **User-Initiated Immediate Deletion:** Users can invoke `"Delete Files Now"` on the download/result screen (`DELETE /api/v1/jobs/:jobId/files`) to purge both uploaded inputs and generated outputs immediately prior to TTL expiry.
6. **Honest Scope Disclosure:** While local dev private vault removal deletes blobs immediately (`unlink` + overwrite when enabled), target production infrastructure must configure object-store lifecycle rules, log retention caps, and backup exclusion for private processing buckets if a strict maximum retention SLA is advertised publicly.

## 2. Database & Metadata Retention

- Relational rows (`processing_jobs`, `usage_records`, `file_retention_records`) retain operational timestamps, file byte counts, MIME types, and SHA-256 digests without retaining raw file contents, extracted document text, or document passwords.
- Registered account data (`users`, `user_preferences`, `user_sessions`) persists until account deletion or session expiry/revocation.
