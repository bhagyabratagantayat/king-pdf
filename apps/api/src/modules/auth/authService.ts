import crypto from 'node:crypto';
import type { PlatformConfig } from '@pdf-platform/configuration/server';
import type { UserDTO } from '@pdf-platform/shared';
import type { AppDatabase } from '../../db/client.js';
import { hashPasswordScrypt, verifyPasswordScrypt } from '../../db/seed.js';
import { hashClientIp, SecurityAuditService } from '../security/securityService.js';

export const SESSION_COOKIE_NAME = 'pdf_platform_session';

export interface AuthSessionResult {
  user: UserDTO;
  sessionToken: string;
  expiresAt: string;
}

export class AuthService {
  constructor(
    private readonly db: AppDatabase,
    private readonly config: PlatformConfig,
    private readonly securityAudit: SecurityAuditService
  ) {}

  private hashToken(rawToken: string): string {
    return crypto.createHmac('sha256', this.config.sessionSigningSecret).update(rawToken).digest('hex');
  }

  public registerUser(params: {
    email: string;
    password: string;
    displayName: string;
    roleSlug?: 'user' | 'admin' | 'auditor';
  }): UserDTO {
    const emailNorm = params.email.trim().toLowerCase();
    const existing = this.db.get<{ id: string }>('SELECT id FROM users WHERE email = ?', emailNorm);
    if (existing) {
      throw new Error('AUTH_EMAIL_EXISTS');
    }

    const roleSlug = params.roleSlug ?? 'user';
    const roleRow = this.db.get<{ id: number }>('SELECT id FROM roles WHERE slug = ?', roleSlug);
    if (!roleRow) {
      throw new Error(`Role ${roleSlug} not found`);
    }

    const userId = crypto.randomUUID();
    const now = new Date().toISOString();
    const passwordHash = hashPasswordScrypt(params.password);

    this.db.transaction(() => {
      this.db.run(
        `INSERT INTO users (id, role_id, email, password_hash, display_name, is_active, failed_login_attempts, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, 1, 0, ?, ?)`,
        userId,
        roleRow.id,
        emailNorm,
        passwordHash,
        params.displayName.trim().slice(0, 80),
        now,
        now
      );
      this.db.run(
        `INSERT INTO user_preferences (user_id, default_ocr_language, default_page_size, default_retention_minutes, ai_external_consent_ack, updated_at)
         VALUES (?, 'en', 'A4', ?, 0, ?)`,
        userId,
        this.config.defaultRetentionMinutes,
        now
      );
    });

    return {
      id: userId,
      email: emailNorm,
      displayName: params.displayName.trim().slice(0, 80),
      role: roleSlug,
      planSlug: 'free',
      createdAt: now,
    };
  }

  public login(params: {
    email: string;
    password: string;
    ip: string;
    userAgent: string;
  }): AuthSessionResult {
    const emailNorm = params.email.trim().toLowerCase();
    const userRow = this.db.get<{
      id: string;
      role_id: number;
      email: string;
      password_hash: string;
      display_name: string;
      is_active: number;
      failed_login_attempts: number;
      locked_until: string | null;
      created_at: string;
      role_slug: 'guest' | 'user' | 'admin' | 'auditor';
    }>(
      `SELECT u.*, r.slug AS role_slug FROM users u
       JOIN roles r ON r.id = u.role_id
       WHERE u.email = ?`,
      emailNorm
    );

    if (!userRow || userRow.is_active !== 1) {
      this.securityAudit.recordSecurityEvent({
        eventType: 'AUTH_LOGIN_FAILED_UNKNOWN',
        severity: 'low',
        ip: params.ip,
        requestPath: '/api/v1/auth/login',
        details: { emailDomain: emailNorm.split('@')[1] ?? 'unknown' },
      });
      throw new Error('AUTH_INVALID_CREDENTIALS');
    }

    if (userRow.locked_until && new Date(userRow.locked_until).getTime() > Date.now()) {
      this.securityAudit.recordSecurityEvent({
        eventType: 'AUTH_LOCKED_ATTEMPT',
        severity: 'medium',
        userId: userRow.id,
        ip: params.ip,
        requestPath: '/api/v1/auth/login',
      });
      throw new Error('AUTH_ACCOUNT_LOCKED');
    }

    const ok = verifyPasswordScrypt(params.password, userRow.password_hash);
    if (!ok) {
      const nextAttempts = userRow.failed_login_attempts + 1;
      const lockUntil = nextAttempts >= 5 ? new Date(Date.now() + 15 * 60_000).toISOString() : null;
      this.db.run(
        'UPDATE users SET failed_login_attempts = ?, locked_until = ?, updated_at = ? WHERE id = ?',
        nextAttempts,
        lockUntil,
        new Date().toISOString(),
        userRow.id
      );
      this.securityAudit.recordSecurityEvent({
        eventType: nextAttempts >= 5 ? 'AUTH_BRUTE_FORCE_LOCKED' : 'AUTH_LOGIN_FAILED',
        severity: nextAttempts >= 5 ? 'high' : 'low',
        userId: userRow.id,
        ip: params.ip,
        requestPath: '/api/v1/auth/login',
        details: { attempts: nextAttempts },
      });
      throw new Error(nextAttempts >= 5 ? 'AUTH_ACCOUNT_LOCKED' : 'AUTH_INVALID_CREDENTIALS');
    }

    const now = new Date().toISOString();
    const rawToken = crypto.randomBytes(32).toString('base64url');
    const tokenHash = this.hashToken(rawToken);
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60_000).toISOString();

    this.db.transaction(() => {
      this.db.run(
        'UPDATE users SET failed_login_attempts = 0, locked_until = NULL, last_login_at = ?, updated_at = ? WHERE id = ?',
        now,
        now,
        userRow.id
      );
      this.db.run(
        `INSERT INTO user_sessions (id, user_id, token_hash, ip_hash, user_agent_summary, expires_at, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        crypto.randomUUID(),
        userRow.id,
        tokenHash,
        hashClientIp(params.ip, this.config.sessionSigningSecret),
        params.userAgent.slice(0, 120),
        expiresAt,
        now
      );
    });

    const planRow = this.db.get<{ slug: 'guest' | 'free' | 'pro' | 'business' }>(
      `SELECT sp.slug FROM subscriptions s
       JOIN subscription_plans sp ON sp.id = s.plan_id
       WHERE s.user_id = ? AND s.status = 'active' LIMIT 1`,
      userRow.id
    );

    return {
      sessionToken: rawToken,
      expiresAt,
      user: {
        id: userRow.id,
        email: userRow.email,
        displayName: userRow.display_name,
        role: userRow.role_slug,
        planSlug: planRow?.slug ?? 'free',
        createdAt: userRow.created_at,
      },
    };
  }

  public verifySessionToken(rawToken: string | undefined): UserDTO | null {
    if (!rawToken) return null;
    const tokenHash = this.hashToken(rawToken);
    const now = new Date().toISOString();
    const row = this.db.get<{
      id: string;
      email: string;
      display_name: string;
      created_at: string;
      role_slug: 'guest' | 'user' | 'admin' | 'auditor';
    }>(
      `SELECT u.id, u.email, u.display_name, u.created_at, r.slug AS role_slug
       FROM user_sessions us
       JOIN users u ON u.id = us.user_id
       JOIN roles r ON r.id = u.role_id
       WHERE us.token_hash = ? AND us.revoked_at IS NULL AND us.expires_at > ? AND u.is_active = 1`,
      tokenHash,
      now
    );
    if (!row) return null;

    const planRow = this.db.get<{ slug: 'guest' | 'free' | 'pro' | 'business' }>(
      `SELECT sp.slug FROM subscriptions s
       JOIN subscription_plans sp ON sp.id = s.plan_id
       WHERE s.user_id = ? AND s.status = 'active' LIMIT 1`,
      row.id
    );

    return {
      id: row.id,
      email: row.email,
      displayName: row.display_name,
      role: row.role_slug,
      planSlug: planRow?.slug ?? 'free',
      createdAt: row.created_at,
    };
  }

  public revokeSession(rawToken: string | undefined): void {
    if (!rawToken) return;
    const tokenHash = this.hashToken(rawToken);
    this.db.run(
      'UPDATE user_sessions SET revoked_at = ? WHERE token_hash = ?',
      new Date().toISOString(),
      tokenHash
    );
  }
}
