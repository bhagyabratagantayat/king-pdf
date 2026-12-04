import crypto from 'node:crypto';
import type { PlatformConfig } from '@pdf-platform/configuration/server';
import type { AppDatabase } from '../../db/client.js';

const SECRET_KEYS = new Set([
  'password',
  'userPassword',
  'ownerPassword',
  'passphrase',
  'p12Base64',
  'aiProviderApiKey',
  'token',
]);

export function hashClientIp(ip: string, secret: string): string {
  return crypto.createHmac('sha256', secret).update(ip || 'unknown').digest('hex').slice(0, 24);
}

/**
 * Strips document passwords, PKCS#12 passphrases, and binary private certs
 * from job options before writing JSON metadata into database or application logs.
 */
export function scrubSecretsFromOptions(options: Record<string, unknown>): Record<string, unknown> {
  const clone: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(options)) {
    if (SECRET_KEYS.has(k)) {
      clone[k] = typeof v === 'string' && v.length > 0 ? '[REDACTED]' : '';
    } else if (v && typeof v === 'object' && !Array.isArray(v)) {
      clone[k] = scrubSecretsFromOptions(v as Record<string, unknown>);
    } else {
      clone[k] = v;
    }
  }
  return clone;
}

export class SecurityAuditService {
  constructor(
    private readonly db: AppDatabase,
    private readonly config: PlatformConfig
  ) {}

  public recordSecurityEvent(params: {
    eventType: string;
    severity: 'low' | 'medium' | 'high' | 'critical';
    userId?: string | null;
    ip: string;
    requestPath: string;
    details?: Record<string, unknown>;
  }): void {
    this.db.run(
      `INSERT INTO security_events (id, event_type, severity, user_id, ip_hash, request_path, details_json, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      crypto.randomUUID(),
      params.eventType,
      params.severity,
      params.userId ?? null,
      hashClientIp(params.ip, this.config.sessionSigningSecret),
      params.requestPath.slice(0, 200),
      JSON.stringify(scrubSecretsFromOptions(params.details ?? {})),
      new Date().toISOString()
    );
  }

  public recordAdminAuditLog(params: {
    actorUserId: string;
    action: string;
    targetType: string;
    targetId: string;
    diff?: Record<string, unknown>;
    ip: string;
  }): void {
    this.db.run(
      `INSERT INTO admin_audit_logs (id, actor_user_id, action, target_type, target_id, diff_json, ip_hash, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      crypto.randomUUID(),
      params.actorUserId,
      params.action,
      params.targetType,
      params.targetId,
      JSON.stringify(params.diff ?? {}),
      hashClientIp(params.ip, this.config.sessionSigningSecret),
      new Date().toISOString()
    );
  }
}
