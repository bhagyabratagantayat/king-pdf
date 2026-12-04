# DATABASE DESIGN — PDF_PLATFORM

**Project Identifier:** `PDF_PLATFORM`  
**Supported Engines:** SQLite 3 (via Node.js `node:sqlite` for single-node/dev) and PostgreSQL 16 (production Docker target)  
**Privacy Guarantees Enforced at Schema Level:**
- Zero raw PDF/document binary contents or extracted document text are stored inside relational tables.
- Account passwords stored exclusively as salted slow hashes (`scrypt` / `bcrypt`); reset tokens stored as SHA-256 digests.
- Document unlock/protect passwords, PKCS#12 passphrases, and raw private keys are **never persisted** in any database column or `processing_job_events` payload.
- Internal storage filesystem keys (`storage_key`) are never exposed directly to client DTOs.

---

## 1. Entity-Relationship (ER) Diagram

```mermaid
erDiagram
    roles ||--o{ users : "assigned to"
    users ||--o{ user_sessions : "authenticates"
    users ||--o| user_preferences : "configures"
    users ||--o{ processing_jobs : "submits optional"
    users ||--o{ subscriptions : "holds"
    users ||--o{ payment_transactions : "records"
    users ||--o{ usage_records : "meters"
    users ||--o{ api_keys : "owns"
    users ||--o{ admin_audit_logs : "acts in"
    users ||--o{ security_events : "triggers optional"

    subscription_plans ||--o{ subscriptions : "defines tier"
    tool_definitions ||--o{ processing_jobs : "executes"
    processing_jobs ||--o{ processing_job_events : "emits"
    processing_jobs ||--o{ uploaded_files : "consumes"
    processing_jobs ||--o{ generated_files : "produces"
    uploaded_files ||--o| file_retention_records : "tracked by"
    generated_files ||--o| file_retention_records : "tracked by"
```

---

## 2. Normalized Table Definitions (All 18 Required Tables)

1. **`roles`**: Canonical authorization roles (`guest`, `user`, `admin`, `auditor`), `id`, `slug` (UNIQUE), `name`, `permissions_json`, `created_at`.
2. **`users`**: Registered accounts (`id`, `role_id` FK, `email` UNIQUE, `password_hash`, `display_name`, `is_active`, `failed_login_attempts`, `locked_until`, `last_login_at`, `created_at`, `updated_at`).
3. **`user_sessions`**: Server-side revocable HttpOnly sessions (`id`, `user_id` FK, `token_hash` UNIQUE, `ip_hash`, `user_agent_summary`, `expires_at`, `revoked_at`, `created_at`). Note: Anonymous guests operate without creating rows in `users` or `user_sessions`.
4. **`user_preferences`**: Per-user non-sensitive defaults (`user_id` PK/FK, `default_ocr_language`, `default_page_size`, `default_retention_minutes`, `ai_external_consent_ack`, `updated_at`).
5. **`tool_definitions`**: Authoritative registry of all 32 PDF tools (`slug` PK, `category`, `title`, `is_enabled`, `is_ai_tool`, `requires_auth`, `max_file_size_mb`, `max_files`, `worker_type`, `sort_order`, `updated_at`).
6. **`processing_jobs`**: Master queue and lifecycle entity (`id` UUID, `idempotency_key` UNIQUE, `tool_slug` FK, `user_id` nullable FK, `guest_client_hash`, `status` [`queued`|`processing`|`completed`|`failed`|`cancelled`|`expired`], `priority`, `progress_percent`, `options_json` (scrubbed of secrets!), `result_meta_json`, `error_code`, `error_message`, `attempt_count`, `max_attempts`, `worker_id`, `queued_at`, `started_at`, `completed_at`, `expires_at`).
7. **`processing_job_events`**: Immutable diagnostic milestone log (`id`, `job_id` FK, `event_type`, `message`, `progress_percent`, `created_at`).
8. **`uploaded_files`**: Private metadata for uploaded inputs (`id` UUID, `job_id` nullable FK, `user_id` nullable FK, `original_filename_sanitized`, `declared_mime`, `detected_mime`, `extension`, `size_bytes`, `sha256_digest`, `storage_key` UNIQUE, `is_encrypted_at_rest`, `status` [`uploaded`|`attached`|`deleted`|`expired`], `created_at`, `expires_at`, `deleted_at`).
9. **`generated_files`**: Private metadata for processed outputs (`id` UUID, `job_id` FK, `filename_sanitized`, `mime_type`, `size_bytes`, `sha256_digest`, `storage_key` UNIQUE, `is_encrypted_at_rest`, `download_count`, `validation_passed`, `validation_summary_json`, `status` [`ready`|`deleted`|`expired`], `created_at`, `expires_at`, `deleted_at`).
10. **`file_retention_records`**: Explicit custody & proof-of-deletion ledger (`id`, `file_kind` [`upload`|`output`], `file_id`, `storage_key`, `scheduled_delete_at`, `deleted_at`, `deletion_reason` [`ttl_expired`|`user_deleted`|`job_failed_cleanup`|`admin_purge`], `verified_removed`).
11. **`subscription_plans`**: Configurable tier definitions (`id`, `slug` UNIQUE [`guest`|`free`|`pro`|`business`], `name`, `monthly_price_inr_paise`, `max_file_size_mb`, `daily_job_limit`, `max_files_per_job`, `priority_weight`, `is_active`, `created_at`).
12. **`subscriptions`**: Monetization-ready tenant/user plan bindings (`id`, `user_id` FK, `plan_id` FK, `status` [`inactive`|`trial`|`active`|`cancelled`], `current_period_start`, `current_period_end`, `created_at`, `updated_at`). Live billing disabled during dev phase.
13. **`payment_transactions`**: Future payment ledger schema (`id`, `user_id` FK, `subscription_id` FK, `provider`, `provider_ref`, `amount_minor_units`, `currency`, `status`, `created_at`). No live gateway keys permitted.
14. **`usage_records`**: Quota metering (`id`, `user_id` nullable FK, `subject_hash`, `tool_slug` FK, `job_id` FK, `input_bytes`, `output_bytes`, `processing_ms`, `usage_date`, `created_at`).
15. **`api_keys`**: Future developer API access tokens (`id`, `user_id` FK, `name`, `key_prefix`, `key_hash` UNIQUE, `scopes_json`, `is_active`, `last_used_at`, `expires_at`, `created_at`).
16. **`admin_audit_logs`**: Accountability log for administrative mutations (`id`, `actor_user_id` FK, `action`, `target_type`, `target_id`, `diff_json`, `ip_hash`, `created_at`).
17. **`system_settings`**: Dynamic runtime configuration (`key` PK, `value_json`, `description`, `updated_by` FK, `updated_at`).
18. **`security_events`**: Security telemetry (`id`, `event_type`, `severity`, `user_id` nullable FK, `ip_hash`, `request_path`, `details_json`, `created_at`).

---

## 3. Indexing, Integrity & Transaction Rules

- **Indexes:**
  - `idx_processing_jobs_status_priority` on `(status, priority DESC, queued_at ASC)` for queue scheduling.
  - `idx_processing_jobs_expires_at` on `(expires_at)` for retention sweeps.
  - `idx_uploaded_files_expires` and `idx_generated_files_expires` for automated purge.
  - `idx_usage_subject_date` on `(subject_hash, usage_date)` for daily rate/quota evaluation.
  - `idx_security_events_created` on `(created_at DESC, severity)` for Admin monitoring.
- **Transactions:** Attaching uploaded files to a job, incrementing daily quota counters, completing a job + creating `generated_files` + `file_retention_records`, and deleting user files run inside atomic `BEGIN IMMEDIATE` / `COMMIT` (SQLite) or `BEGIN ... COMMIT` (PostgreSQL) transactions.
- **Guest Anonymous Processing:** Guest requests attach uploaded files and jobs directly using ephemeral signed `jobId` + `uploadIds` tokens without creating synthetic rows in `users` or `user_sessions`.
