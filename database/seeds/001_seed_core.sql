-- ============================================================================
-- Seed 001: Initial Roles, Subscription Plans, System Settings & 32 Tools
-- Idempotent seed script executed cleanly after migrations.
-- ============================================================================

INSERT OR IGNORE INTO roles (id, slug, name, permissions_json, created_at) VALUES
  (1, 'guest', 'Anonymous Guest', '["jobs:run","uploads:create"]', datetime('now')),
  (2, 'user', 'Registered User', '["jobs:run","uploads:create","jobs:history","account:manage"]', datetime('now')),
  (3, 'admin', 'Platform Administrator', '["*"]', datetime('now')),
  (4, 'auditor', 'Security & Retention Auditor', '["admin:telemetry","admin:security_events","admin:audit_logs"]', datetime('now'));

INSERT OR IGNORE INTO subscription_plans (id, slug, name, monthly_price_minor_units, currency, max_file_size_mb, daily_job_limit, max_files_per_job, priority_weight, is_active, created_at) VALUES
  ('plan-guest', 'guest', 'Guest Access', 0, 'INR', 50, 40, 20, 1, 1, datetime('now')),
  ('plan-free', 'free', 'Free Registered', 0, 'INR', 75, 100, 25, 2, 1, datetime('now')),
  ('plan-pro', 'pro', 'Pro (Future Monetization Ready)', 49900, 'INR', 250, 1000, 50, 5, 1, datetime('now')),
  ('plan-business', 'business', 'Business (Future Monetization Ready)', 199900, 'INR', 500, 10000, 100, 10, 1, datetime('now'));

INSERT OR IGNORE INTO system_settings (key, value_json, description, updated_at) VALUES
  ('retention_minutes', '120', 'Default automatic TTL retention duration (minutes) for uploaded and output files', datetime('now')),
  ('max_upload_size_mb', '50', 'Platform default upload size ceiling in MiB', datetime('now')),
  ('max_files_per_job', '20', 'Maximum files allowed per processing submission', datetime('now')),
  ('enable_external_ai', 'false', 'Master toggle permitting optional consented external AI provider forwarding', datetime('now')),
  ('guest_access_enabled', 'true', 'Allows unauthenticated users to process files cleanly without forced registration', datetime('now'));
