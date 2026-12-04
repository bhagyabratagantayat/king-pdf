-- ============================================================================
-- Migration 001: PDF_PLATFORM Normalized Relational Schema (18 Tables)
-- Portable DDL compatible with SQLite (node:sqlite) and PostgreSQL
-- ============================================================================

-- 1. roles
CREATE TABLE IF NOT EXISTS roles (
  id INTEGER PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  permissions_json TEXT NOT NULL DEFAULT '[]',
  created_at TEXT NOT NULL
);

-- 2. users
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  role_id INTEGER NOT NULL REFERENCES roles(id),
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  display_name TEXT NOT NULL,
  is_active INTEGER NOT NULL DEFAULT 1,
  failed_login_attempts INTEGER NOT NULL DEFAULT 0,
  locked_until TEXT,
  last_login_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

-- 3. user_sessions
CREATE TABLE IF NOT EXISTS user_sessions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  ip_hash TEXT NOT NULL,
  user_agent_summary TEXT NOT NULL DEFAULT '',
  expires_at TEXT NOT NULL,
  revoked_at TEXT,
  created_at TEXT NOT NULL
);

-- 4. user_preferences
CREATE TABLE IF NOT EXISTS user_preferences (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  default_ocr_language TEXT NOT NULL DEFAULT 'en',
  default_page_size TEXT NOT NULL DEFAULT 'A4',
  default_retention_minutes INTEGER NOT NULL DEFAULT 120,
  ai_external_consent_ack INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL
);

-- 5. tool_definitions
CREATE TABLE IF NOT EXISTS tool_definitions (
  slug TEXT PRIMARY KEY,
  tool_number INTEGER NOT NULL UNIQUE,
  category TEXT NOT NULL,
  title TEXT NOT NULL,
  is_enabled INTEGER NOT NULL DEFAULT 1,
  is_ai_tool INTEGER NOT NULL DEFAULT 0,
  requires_auth INTEGER NOT NULL DEFAULT 0,
  max_file_size_mb INTEGER NOT NULL DEFAULT 50,
  max_files INTEGER NOT NULL DEFAULT 20,
  worker_type TEXT NOT NULL,
  sort_order INTEGER NOT NULL,
  updated_at TEXT NOT NULL
);

-- 6. subscription_plans
CREATE TABLE IF NOT EXISTS subscription_plans (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  monthly_price_minor_units INTEGER NOT NULL DEFAULT 0,
  currency TEXT NOT NULL DEFAULT 'INR',
  max_file_size_mb INTEGER NOT NULL,
  daily_job_limit INTEGER NOT NULL,
  max_files_per_job INTEGER NOT NULL,
  priority_weight INTEGER NOT NULL DEFAULT 1,
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL
);

-- 7. subscriptions
CREATE TABLE IF NOT EXISTS subscriptions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  plan_id TEXT NOT NULL REFERENCES subscription_plans(id),
  status TEXT NOT NULL DEFAULT 'inactive',
  current_period_start TEXT NOT NULL,
  current_period_end TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

-- 8. payment_transactions
CREATE TABLE IF NOT EXISTS payment_transactions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  subscription_id TEXT REFERENCES subscriptions(id) ON DELETE SET NULL,
  provider TEXT NOT NULL DEFAULT 'disabled_stub',
  provider_ref TEXT,
  amount_minor_units INTEGER NOT NULL DEFAULT 0,
  currency TEXT NOT NULL DEFAULT 'INR',
  status TEXT NOT NULL DEFAULT 'placeholder_unactivated',
  created_at TEXT NOT NULL
);

-- 9. processing_jobs
CREATE TABLE IF NOT EXISTS processing_jobs (
  id TEXT PRIMARY KEY,
  idempotency_key TEXT NOT NULL UNIQUE,
  tool_slug TEXT NOT NULL REFERENCES tool_definitions(slug),
  user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  guest_client_hash TEXT,
  status TEXT NOT NULL CHECK (status IN ('queued','processing','completed','failed','cancelled','expired')),
  priority INTEGER NOT NULL DEFAULT 1,
  progress_percent INTEGER NOT NULL DEFAULT 0,
  options_json TEXT NOT NULL DEFAULT '{}',
  result_meta_json TEXT,
  error_code TEXT,
  error_message TEXT,
  attempt_count INTEGER NOT NULL DEFAULT 0,
  max_attempts INTEGER NOT NULL DEFAULT 2,
  worker_id TEXT,
  queued_at TEXT NOT NULL,
  started_at TEXT,
  completed_at TEXT,
  expires_at TEXT NOT NULL
);

-- 10. processing_job_events
CREATE TABLE IF NOT EXISTS processing_job_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  job_id TEXT NOT NULL REFERENCES processing_jobs(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL,
  message TEXT NOT NULL,
  progress_percent INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

-- 11. uploaded_files
CREATE TABLE IF NOT EXISTS uploaded_files (
  id TEXT PRIMARY KEY,
  job_id TEXT REFERENCES processing_jobs(id) ON DELETE SET NULL,
  user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  original_filename_sanitized TEXT NOT NULL,
  declared_mime TEXT NOT NULL,
  detected_mime TEXT NOT NULL,
  extension TEXT NOT NULL,
  size_bytes INTEGER NOT NULL,
  sha256_digest TEXT NOT NULL,
  storage_key TEXT NOT NULL UNIQUE,
  page_count INTEGER,
  is_encrypted INTEGER NOT NULL DEFAULT 0,
  is_encrypted_at_rest INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL CHECK (status IN ('uploaded','attached','deleted','expired')),
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  deleted_at TEXT
);

-- 12. generated_files
CREATE TABLE IF NOT EXISTS generated_files (
  id TEXT PRIMARY KEY,
  job_id TEXT NOT NULL REFERENCES processing_jobs(id) ON DELETE CASCADE,
  filename_sanitized TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  size_bytes INTEGER NOT NULL,
  sha256_digest TEXT NOT NULL,
  storage_key TEXT NOT NULL UNIQUE,
  is_encrypted_at_rest INTEGER NOT NULL DEFAULT 0,
  download_count INTEGER NOT NULL DEFAULT 0,
  validation_passed INTEGER NOT NULL DEFAULT 1,
  validation_summary_json TEXT NOT NULL DEFAULT '{}',
  status TEXT NOT NULL CHECK (status IN ('ready','deleted','expired')),
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  deleted_at TEXT
);

-- 13. file_retention_records
CREATE TABLE IF NOT EXISTS file_retention_records (
  id TEXT PRIMARY KEY,
  file_kind TEXT NOT NULL CHECK (file_kind IN ('upload','output')),
  file_id TEXT NOT NULL,
  storage_key TEXT NOT NULL,
  scheduled_delete_at TEXT NOT NULL,
  deleted_at TEXT,
  deletion_reason TEXT NOT NULL CHECK (deletion_reason IN ('ttl_expired','user_deleted','job_failed_cleanup','admin_purge')),
  verified_removed INTEGER NOT NULL DEFAULT 0
);

-- 14. usage_records
CREATE TABLE IF NOT EXISTS usage_records (
  id TEXT PRIMARY KEY,
  user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  subject_hash TEXT NOT NULL,
  tool_slug TEXT NOT NULL REFERENCES tool_definitions(slug),
  job_id TEXT NOT NULL REFERENCES processing_jobs(id) ON DELETE CASCADE,
  input_bytes INTEGER NOT NULL DEFAULT 0,
  output_bytes INTEGER NOT NULL DEFAULT 0,
  processing_ms INTEGER NOT NULL DEFAULT 0,
  usage_date TEXT NOT NULL,
  created_at TEXT NOT NULL
);

-- 15. api_keys
CREATE TABLE IF NOT EXISTS api_keys (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  key_prefix TEXT NOT NULL,
  key_hash TEXT NOT NULL UNIQUE,
  scopes_json TEXT NOT NULL DEFAULT '["jobs:run"]',
  is_active INTEGER NOT NULL DEFAULT 1,
  last_used_at TEXT,
  expires_at TEXT,
  created_at TEXT NOT NULL
);

-- 16. admin_audit_logs
CREATE TABLE IF NOT EXISTS admin_audit_logs (
  id TEXT PRIMARY KEY,
  actor_user_id TEXT NOT NULL REFERENCES users(id),
  action TEXT NOT NULL,
  target_type TEXT NOT NULL,
  target_id TEXT NOT NULL,
  diff_json TEXT NOT NULL DEFAULT '{}',
  ip_hash TEXT NOT NULL,
  created_at TEXT NOT NULL
);

-- 17. system_settings
CREATE TABLE IF NOT EXISTS system_settings (
  key TEXT PRIMARY KEY,
  value_json TEXT NOT NULL,
  description TEXT NOT NULL,
  updated_by TEXT REFERENCES users(id),
  updated_at TEXT NOT NULL
);

-- 18. security_events
CREATE TABLE IF NOT EXISTS security_events (
  id TEXT PRIMARY KEY,
  event_type TEXT NOT NULL,
  severity TEXT NOT NULL CHECK (severity IN ('low','medium','high','critical')),
  user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  ip_hash TEXT NOT NULL,
  request_path TEXT NOT NULL,
  details_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL
);

-- Relational Indexes
CREATE INDEX IF NOT EXISTS idx_users_role ON users(role_id);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON user_sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_sessions_expires ON user_sessions(expires_at);
CREATE INDEX IF NOT EXISTS idx_jobs_status_priority ON processing_jobs(status, priority DESC, queued_at ASC);
CREATE INDEX IF NOT EXISTS idx_jobs_expires ON processing_jobs(expires_at);
CREATE INDEX IF NOT EXISTS idx_jobs_tool ON processing_jobs(tool_slug);
CREATE INDEX IF NOT EXISTS idx_job_events_job ON processing_job_events(job_id);
CREATE INDEX IF NOT EXISTS idx_uploaded_files_job ON uploaded_files(job_id);
CREATE INDEX IF NOT EXISTS idx_uploaded_files_expires ON uploaded_files(expires_at, status);
CREATE INDEX IF NOT EXISTS idx_generated_files_job ON generated_files(job_id);
CREATE INDEX IF NOT EXISTS idx_generated_files_expires ON generated_files(expires_at, status);
CREATE INDEX IF NOT EXISTS idx_retention_reason ON file_retention_records(deletion_reason, deleted_at);
CREATE INDEX IF NOT EXISTS idx_usage_subject_date ON usage_records(subject_hash, usage_date);
CREATE INDEX IF NOT EXISTS idx_security_events_created ON security_events(created_at DESC, severity);
