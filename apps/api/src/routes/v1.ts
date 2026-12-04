import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { loadPlatformConfig, type PlatformConfig } from '@pdf-platform/configuration/server';
import { TOOL_BY_SLUG, TOOL_CATALOGUE, type UploadedFileDTO } from '@pdf-platform/shared';
import {
  buildContentDisposition,
  JobCreateRequestSchema,
  sanitizeFilename,
  ToolOptionSchemas,
  validateSafePublicUrl,
  verifyFileMagicSignature,
} from '@pdf-platform/validation';
import type { AppDatabase } from '../db/client.js';
import { AuthService, SESSION_COOKIE_NAME } from '../modules/auth/authService.js';
import { hashClientIp, SecurityAuditService } from '../modules/security/securityService.js';
import type { JobQueueManager } from '../queue/jobManager.js';
import type { PrivateStorageVault } from '../storage/vault.js';

const execFileAsync = promisify(execFile);

export interface ApiServices {
  db: AppDatabase;
  config: PlatformConfig;
  vault: PrivateStorageVault;
  queue: JobQueueManager;
  auth: AuthService;
  security: SecurityAuditService;
}

function getAuthenticatedUser(request: FastifyRequest, services: ApiServices) {
  const token = request.cookies[SESSION_COOKIE_NAME];
  return services.auth.verifySessionToken(token);
}

function requireAdmin(request: FastifyRequest, reply: FastifyReply, services: ApiServices) {
  const user = getAuthenticatedUser(request, services);
  if (!user) {
    reply.code(401).send({ error: 'AUTH_REQUIRED', message: 'Authentication required' });
    return null;
  }
  if (user.role !== 'admin') {
    services.security.recordSecurityEvent({
      eventType: 'ADMIN_FORBIDDEN_ACCESS',
      severity: 'high',
      userId: user.id,
      ip: request.ip,
      requestPath: request.url,
    });
    reply.code(403).send({ error: 'FORBIDDEN', message: 'Administrator privileges required' });
    return null;
  }
  return user;
}

async function probePdfMetadata(
  pythonBin: string,
  tempPdfPath: string,
  terms?: string[]
): Promise<{
  pageCount?: number;
  isEncrypted?: boolean;
  pages?: Array<{ page: number; widthPt: number; heightPt: number; rotation: number }>;
  formFields?: unknown[];
  matches?: Array<{ page: number; xPct: number; yPct: number; wPct: number; hPct: number; matchedText: string }>;
}> {
  const probeScript = path.resolve(servicesHelperRoot(), 'workers', 'inspect_pdf.py');
  try {
    const args = ['-u', probeScript, '--file', tempPdfPath];
    if (terms && terms.length > 0) {
      args.push('--terms', terms.join('||'));
    }
    const { stdout } = await execFileAsync(pythonBin, args, {
      timeout: 15_000,
      windowsHide: true,
    });
    return JSON.parse(stdout);
  } catch {
    return {};
  }
}

function servicesHelperRoot(): string {
  const cwd = process.cwd();
  if (cwd.endsWith(path.join('apps', 'api')) || cwd.endsWith(path.join('apps', 'web'))) {
    return path.resolve(cwd, '..', '..');
  }
  return cwd;
}

export function registerV1Routes(app: FastifyInstance, services: ApiServices): void {
  const { db, config, vault, queue, auth, security } = services;

  // Health & Worker Telemetry
  app.get('/api/v1/health', async () => {
    const queueMetrics = queue.getQueueMetrics();
    const storageStats = vault.getStorageStats();
    return {
      status: 'ok',
      timestamp: new Date().toISOString(),
      memoryRssMb: Math.round(process.memoryUsage().rss / 1024 / 1024),
      queue: queueMetrics,
      storage: storageStats,
      limits: {
        maxUploadSizeMb: config.maxUploadSizeMb,
        maxFilesPerJob: config.maxFilesPerJob,
        defaultRetentionMinutes: config.defaultRetentionMinutes,
        enableExternalAi: config.enableExternalAi,
      },
    };
  });

  // Prometheus text metrics exposition
  app.get('/api/v1/metrics', async (_req, reply) => {
    const qm = queue.getQueueMetrics();
    const totals = db.all<{ status: string; cnt: number }>('SELECT status, COUNT(*) AS cnt FROM processing_jobs GROUP BY status');
    const lines = [
      '# HELP pdf_platform_queue_depth Current queued and processing job count',
      '# TYPE pdf_platform_queue_depth gauge',
      `pdf_platform_queue_depth ${qm.queuedCount}`,
      '# HELP pdf_platform_active_workers Currently running PDF worker processes',
      '# TYPE pdf_platform_active_workers gauge',
      `pdf_platform_active_workers ${qm.activeWorkers}`,
      '# HELP pdf_platform_api_rss_bytes Fastify API resident memory usage in bytes',
      '# TYPE pdf_platform_api_rss_bytes gauge',
      `pdf_platform_api_rss_bytes ${process.memoryUsage().rss}`,
    ];
    for (const t of totals) {
      lines.push(`pdf_platform_jobs_total{status="${t.status}"} ${t.cnt}`);
    }
    return reply.header('Content-Type', 'text/plain; version=0.0.4').send(lines.join('\n') + '\n');
  });

  // Catalogue & Effective Limits
  app.get('/api/v1/tools', async () => {
    const dbRows = db.all<{ slug: string; is_enabled: number; max_file_size_mb: number; max_files: number }>(
      'SELECT slug, is_enabled, max_file_size_mb, max_files FROM tool_definitions'
    );
    const dbMap = new Map(dbRows.map((r) => [r.slug, r]));
    return {
      tools: TOOL_CATALOGUE.map((t) => {
        const override = dbMap.get(t.slug);
        return {
          ...t,
          isEnabled: override ? override.is_enabled === 1 : true,
          maxFileSizeMb: override ? override.max_file_size_mb : config.maxUploadSizeMb,
          effectiveMaxFiles: override ? override.max_files : t.maxFiles,
        };
      }),
    };
  });

  // SSRF Safe URL pre-validation for HTML to PDF
  app.post('/api/v1/utils/validate-url', async (request, reply) => {
    const body = (request.body ?? {}) as { url?: string };
    if (!body.url || typeof body.url !== 'string') {
      return reply.code(400).send({ ok: false, reason: 'URL string is required' });
    }
    const check = await validateSafePublicUrl(body.url);
    if (!check.ok) {
      security.recordSecurityEvent({
        eventType: 'SSRF_URL_BLOCKED',
        severity: 'medium',
        ip: request.ip,
        requestPath: request.url,
        details: { urlPrefix: body.url.slice(0, 100), reason: check.reason },
      });
      return reply.code(400).send(check);
    }
    return check;
  });

  // Upload endpoint with magic-byte verification
  app.post('/api/v1/uploads', async (request, reply) => {
    const user = getAuthenticatedUser(request, services);
    const query = request.query as { toolSlug?: string };
    const toolSlug = query.toolSlug || '';
    const tool = TOOL_BY_SLUG[toolSlug];

    const part = await request.file();
    if (!part) {
      return reply.code(400).send({ error: 'UPLOAD_NO_FILE', message: 'No multipart file provided' });
    }

    const buffer = await part.toBuffer();
    const maxBytes = config.maxUploadSizeMb * 1024 * 1024;
    if (buffer.length > maxBytes) {
      security.recordSecurityEvent({
        eventType: 'UPLOAD_SIZE_EXCEEDED',
        severity: 'low',
        userId: user?.id,
        ip: request.ip,
        requestPath: request.url,
        details: { sizeBytes: buffer.length, limitBytes: maxBytes },
      });
      return reply.code(413).send({
        error: 'UPLOAD_TOO_LARGE',
        message: `File size exceeds limit of ${config.maxUploadSizeMb} MB.`,
      });
    }

    const sanitizedName = sanitizeFilename(part.filename || 'upload.pdf');
    const ext = path.extname(sanitizedName).toLowerCase() || (tool?.acceptedExtensions[0] ?? '.pdf');
    if (tool && !tool.acceptedExtensions.includes(ext)) {
      return reply.code(400).send({
        error: 'UPLOAD_UNSUPPORTED_EXTENSION',
        message: `File extension "${ext}" is not supported for ${tool.name}. Allowed: ${tool.acceptedExtensions.join(', ')}`,
      });
    }

    const magic = verifyFileMagicSignature(buffer, ext, {
      allowMalformedPdf: toolSlug === 'repair-pdf',
    });
    if (!magic.valid) {
      security.recordSecurityEvent({
        eventType: 'UPLOAD_MAGIC_BYTE_REJECTED',
        severity: 'medium',
        userId: user?.id,
        ip: request.ip,
        requestPath: request.url,
        details: { ext, declaredMime: part.mimetype, reason: magic.reason },
      });
      return reply.code(400).send({
        error: 'UPLOAD_INVALID_SIGNATURE',
        message: magic.reason || 'Uploaded file content does not match declared type.',
      });
    }

    const fileId = crypto.randomUUID();
    let pdfMeta: { pageCount?: number; isEncrypted?: boolean } = {};
    if (ext === '.pdf' && toolSlug !== 'repair-pdf') {
      const tempProbe = path.join(config.tempWorkRoot, `probe_${fileId}.pdf`);
      fs.writeFileSync(tempProbe, buffer);
      try {
        pdfMeta = await probePdfMetadata(config.pythonBin, tempProbe);
      } finally {
        fs.rmSync(tempProbe, { force: true });
      }
    }

    const stored = vault.writePrivateBlob('uploads', fileId, buffer);
    const now = new Date();
    const retentionRow = db.get<{ value_json: string }>(
      "SELECT value_json FROM system_settings WHERE key = 'retention_minutes'"
    );
    const retentionMinutes = Math.max(
      1,
      Number(retentionRow?.value_json ? JSON.parse(retentionRow.value_json) : config.defaultRetentionMinutes)
    );
    const expiresAt = new Date(now.getTime() + retentionMinutes * 60_000).toISOString();

    db.run(
      `INSERT INTO uploaded_files (
        id, user_id, original_filename_sanitized, declared_mime, detected_mime, extension,
        size_bytes, sha256_digest, storage_key, page_count, is_encrypted, is_encrypted_at_rest,
        status, created_at, expires_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'uploaded', ?, ?)`,
      fileId,
      user?.id ?? null,
      sanitizedName,
      part.mimetype || 'application/octet-stream',
      magic.detectedMime,
      ext,
      stored.sizeBytes,
      stored.sha256Digest,
      stored.storageKey,
      pdfMeta.pageCount ?? null,
      pdfMeta.isEncrypted ? 1 : 0,
      stored.isEncryptedAtRest ? 1 : 0,
      now.toISOString(),
      expiresAt
    );

    const dto: UploadedFileDTO = {
      fileId,
      filename: sanitizedName,
      declaredMime: part.mimetype || 'application/octet-stream',
      detectedMime: magic.detectedMime,
      extension: ext,
      sizeBytes: stored.sizeBytes,
      sha256Digest: stored.sha256Digest,
      pageCount: pdfMeta.pageCount,
      isEncrypted: pdfMeta.isEncrypted,
      createdAt: now.toISOString(),
      expiresAt,
    };

    return reply.code(201).send(dto);
  });

  // Inspect PDF AcroForm fields / page boxes safely
  app.get('/api/v1/uploads/:fileId/inspect', async (request, reply) => {
    const { fileId } = request.params as { fileId: string };
    const row = db.get<{
      id: string;
      storage_key: string;
      is_encrypted_at_rest: number;
      extension: string;
      status: string;
    }>("SELECT id, storage_key, is_encrypted_at_rest, extension, status FROM uploaded_files WHERE id = ? AND status IN ('uploaded','attached')", fileId);

    if (!row || row.extension !== '.pdf') {
      return reply.code(404).send({ error: 'FILE_NOT_FOUND', message: 'Uploaded PDF not found or expired' });
    }

    const tempProbe = path.join(config.tempWorkRoot, `inspect_${fileId}_${crypto.randomBytes(4).toString('hex')}.pdf`);
    try {
      vault.materializeToTempFile(row.storage_key, row.is_encrypted_at_rest === 1, tempProbe);
      const info = await probePdfMetadata(config.pythonBin, tempProbe);
      return info;
    } finally {
      fs.rmSync(tempProbe, { force: true });
    }
  });

  // Search matching text bounding boxes for Redact PDF interactive preview
  app.post('/api/v1/uploads/:fileId/search-text', async (request, reply) => {
    const { fileId } = request.params as { fileId: string };
    const body = (request.body ?? {}) as { terms?: string[] };
    const terms = Array.isArray(body.terms) ? body.terms.map((t) => String(t).trim()).filter(Boolean).slice(0, 20) : [];
    const row = db.get<{
      id: string;
      storage_key: string;
      is_encrypted_at_rest: number;
      extension: string;
      status: string;
    }>("SELECT id, storage_key, is_encrypted_at_rest, extension, status FROM uploaded_files WHERE id = ? AND status IN ('uploaded','attached')", fileId);

    if (!row || row.extension !== '.pdf') {
      return reply.code(404).send({ error: 'FILE_NOT_FOUND', message: 'Uploaded PDF not found or expired' });
    }
    if (terms.length === 0) return { matches: [] };

    const tempProbe = path.join(config.tempWorkRoot, `search_${fileId}_${crypto.randomBytes(4).toString('hex')}.pdf`);
    try {
      vault.materializeToTempFile(row.storage_key, row.is_encrypted_at_rest === 1, tempProbe);
      const info = await probePdfMetadata(config.pythonBin, tempProbe, terms);
      return { matches: info.matches ?? [] };
    } finally {
      fs.rmSync(tempProbe, { force: true });
    }
  });

  // Create processing job (idempotent + queue backpressure + quota enforcement)
  app.post('/api/v1/jobs', async (request, reply) => {
    const user = getAuthenticatedUser(request, services);
    const parsedReq = JobCreateRequestSchema.safeParse(request.body);
    if (!parsedReq.success) {
      return reply.code(400).send({ error: 'VALIDATION_ERROR', issues: parsedReq.error.issues });
    }

    const { toolSlug, fileIds, options } = parsedReq.data;
    const tool = TOOL_BY_SLUG[toolSlug];
    if (!tool) {
      return reply.code(404).send({ error: 'TOOL_NOT_FOUND', message: `Unknown tool: ${toolSlug}` });
    }

    const toolRow = db.get<{ is_enabled: number; max_files: number; max_file_size_mb: number }>(
      'SELECT is_enabled, max_files, max_file_size_mb FROM tool_definitions WHERE slug = ?',
      toolSlug
    );
    if (toolRow && toolRow.is_enabled === 0) {
      return reply.code(503).send({ error: 'TOOL_DISABLED', message: `${tool.name} is temporarily disabled by an administrator.` });
    }

    const optSchema = ToolOptionSchemas[toolSlug as keyof typeof ToolOptionSchemas];
    if (!optSchema) {
      return reply.code(400).send({ error: 'UNSUPPORTED_TOOL', message: 'No schema defined for tool' });
    }

    const parsedOpts = optSchema.safeParse(options);
    if (!parsedOpts.success) {
      return reply.code(400).send({ error: 'INVALID_TOOL_OPTIONS', issues: parsedOpts.error.issues });
    }

    const optData = parsedOpts.data as Record<string, unknown>;

    // External AI consent enforcement
    if (tool.isAiTool && optData.engine === 'external_ai') {
      if (!config.enableExternalAi) {
        return reply.code(403).send({
          error: 'EXTERNAL_AI_DISABLED',
          message: 'External AI processing is disabled in system configuration. Use Private On-Device mode instead.',
        });
      }
      if (optData.aiConsentAccepted !== true) {
        return reply.code(400).send({
          error: 'AI_CONSENT_REQUIRED',
          message: 'Explicit informed consent is required before sending text to an external AI provider.',
        });
      }
    }

    // HTML-to-PDF URL SSRF check at job submission boundary
    if (toolSlug === 'html-to-pdf' && optData.sourceType === 'url') {
      const check = await validateSafePublicUrl(String(optData.url || ''));
      if (!check.ok) {
        security.recordSecurityEvent({
          eventType: 'SSRF_JOB_BLOCKED',
          severity: 'high',
          userId: user?.id,
          ip: request.ip,
          requestPath: request.url,
          details: { reason: check.reason },
        });
        return reply.code(400).send({ error: 'SSRF_BLOCKED', message: check.reason });
      }
    }

    if (fileIds.length < tool.minFiles || fileIds.length > Math.min(config.maxFilesPerJob, toolRow?.max_files ?? tool.maxFiles)) {
      return reply.code(400).send({
        error: 'INVALID_FILE_COUNT',
        message: `${tool.name} expects between ${tool.minFiles} and ${tool.maxFiles} file(s).`,
      });
    }

    // Verify all fileIds exist cleanly & are not deleted/expired
    for (const fid of fileIds) {
      const f = db.get<{ id: string; status: string }>(
        "SELECT id, status FROM uploaded_files WHERE id = ? AND status IN ('uploaded','attached')",
        fid
      );
      if (!f) {
        return reply.code(404).send({ error: 'UPLOAD_EXPIRED_OR_MISSING', message: `Uploaded file ${fid} not found or expired.` });
      }
    }

    // Daily quota enforcement per tier
    const planSlug = user?.planSlug ?? 'guest';
    const planRow = db.get<{ daily_job_limit: number; priority_weight: number }>(
      'SELECT daily_job_limit, priority_weight FROM subscription_plans WHERE slug = ?',
      planSlug
    );
    const today = new Date().toISOString().slice(0, 10);
    const subjectHash = user?.id ?? hashClientIp(request.ip, config.sessionSigningSecret);
    const usageToday = db.get<{ cnt: number }>(
      'SELECT COUNT(*) AS cnt FROM usage_records WHERE subject_hash = ? AND usage_date = ?',
      subjectHash,
      today
    );
    if (planRow && Number(usageToday?.cnt ?? 0) >= planRow.daily_job_limit) {
      return reply.code(429).send({
        error: 'DAILY_QUOTA_EXCEEDED',
        message: `Daily processing limit reached for tier (${planSlug}).`,
      });
    }

    const idempotencyKey =
      (typeof request.headers['idempotency-key'] === 'string' && request.headers['idempotency-key'].trim()) ||
      crypto.randomUUID();

    try {
      const { job, deduplicated } = queue.enqueueJob({
        idempotencyKey,
        toolSlug,
        userId: user?.id ?? null,
        clientIp: request.ip,
        fileIds,
        rawOptions: optData,
        priority: planRow?.priority_weight ?? 1,
      });
      return reply.code(deduplicated ? 200 : 202).send(job);
    } catch (err) {
      if (err instanceof Error && err.message === 'QUEUE_BACKPRESSURE_FULL') {
        return reply
          .code(503)
          .header('Retry-After', '10')
          .send({ error: 'QUEUE_BUSY', message: 'Processing queue is temporarily saturated. Please retry shortly.' });
      }
      throw err;
    }
  });

  // Job status + events
  app.get('/api/v1/jobs/:jobId', async (request, reply) => {
    const { jobId } = request.params as { jobId: string };
    const job = queue.getJob(jobId);
    if (!job) {
      return reply.code(404).send({ error: 'JOB_NOT_FOUND', message: 'Processing job not found' });
    }
    return job;
  });

  // SSE stream with clean close so low-network / unstable clients don't spam polling
  app.get('/api/v1/jobs/:jobId/stream', async (request, reply) => {
    const { jobId } = request.params as { jobId: string };
    const current = queue.getJob(jobId);
    if (!current) {
      return reply.code(404).send({ error: 'JOB_NOT_FOUND', message: 'Job not found' });
    }

    reply.raw.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
    });

    const sendEvent = (dto: unknown) => {
      reply.raw.write(`data: ${JSON.stringify(dto)}\n\n`);
    };

    sendEvent(current);
    if (['completed', 'failed', 'cancelled', 'expired'].includes(current.status)) {
      reply.raw.end();
      return reply;
    }

    const listener = (dto: { status: string }) => {
      sendEvent(dto);
      if (['completed', 'failed', 'cancelled', 'expired'].includes(dto.status)) {
        cleanup();
        reply.raw.end();
      }
    };

    const keepAlive = setInterval(() => {
      reply.raw.write(': keepalive\n\n');
    }, 15_000);

    const cleanup = () => {
      clearInterval(keepAlive);
      queue.events.off(`job:${jobId}`, listener);
    };

    queue.events.on(`job:${jobId}`, listener);
    request.raw.on('close', cleanup);
    return reply;
  });

  // Safe retry & cancellation & manual "Delete Files Now"
  app.post('/api/v1/jobs/:jobId/retry', async (request, reply) => {
    const { jobId } = request.params as { jobId: string };
    try {
      const updated = queue.retryJob(jobId);
      if (!updated) return reply.code(404).send({ error: 'JOB_NOT_FOUND' });
      return updated;
    } catch (err) {
      return reply.code(409).send({ error: 'INVALID_STATE', message: (err as Error).message });
    }
  });

  app.post('/api/v1/jobs/:jobId/cancel', async (request, reply) => {
    const { jobId } = request.params as { jobId: string };
    const updated = queue.cancelJob(jobId);
    if (!updated) return reply.code(404).send({ error: 'JOB_NOT_FOUND' });
    return updated;
  });

  app.delete('/api/v1/jobs/:jobId/files', async (request, reply) => {
    const { jobId } = request.params as { jobId: string };
    const job = queue.getJob(jobId);
    if (!job) return reply.code(404).send({ error: 'JOB_NOT_FOUND' });
    const result = queue.deleteJobFilesNow(jobId);
    return { ok: true, ...result };
  });

  // Authenticated private signed downloads
  app.get('/api/v1/downloads/:fileId', async (request, reply) => {
    const { fileId } = request.params as { fileId: string };
    const { token, exp, inline } = request.query as { token?: string; exp?: string; inline?: string };
    const expMs = Number(exp || 0);

    if (!vault.verifyDownloadToken(fileId, token || '', expMs)) {
      security.recordSecurityEvent({
        eventType: 'DOWNLOAD_INVALID_OR_EXPIRED_TOKEN',
        severity: 'medium',
        ip: request.ip,
        requestPath: request.url,
        details: { fileId },
      });
      return reply.code(403).send({ error: 'DOWNLOAD_TOKEN_INVALID', message: 'Download link is invalid or has expired.' });
    }

    const fileRow = db.get<{
      id: string;
      filename_sanitized: string;
      mime_type: string;
      size_bytes: number;
      storage_key: string;
      is_encrypted_at_rest: number;
      status: string;
    }>('SELECT * FROM generated_files WHERE id = ?', fileId);

    if (!fileRow || fileRow.status !== 'ready') {
      return reply.code(404).send({ error: 'FILE_EXPIRED_OR_DELETED', message: 'Processed file has expired or was deleted.' });
    }

    const blob = vault.readPrivateBlob(fileRow.storage_key, fileRow.is_encrypted_at_rest === 1);
    db.run('UPDATE generated_files SET download_count = download_count + 1 WHERE id = ?', fileId);

    const disposition =
      inline === '1' && fileRow.mime_type === 'application/pdf'
        ? 'inline'
        : buildContentDisposition(fileRow.filename_sanitized);

    return reply
      .header('Content-Type', fileRow.mime_type)
      .header('Content-Length', blob.length)
      .header('Content-Disposition', disposition)
      .header('X-Content-Type-Options', 'nosniff')
      .header('X-Robots-Tag', 'noindex, nofollow')
      .header('Cache-Control', 'private, no-store, max-age=0')
      .send(blob);
  });

  // Authentication Endpoints
  app.post('/api/v1/auth/register', async (request, reply) => {
    const body = (request.body ?? {}) as { email?: string; password?: string; displayName?: string };
    if (!body.email || !body.password || body.password.length < 8 || !body.displayName) {
      return reply.code(400).send({ error: 'VALIDATION_ERROR', message: 'Valid email, displayName, and password (8+ chars) required.' });
    }
    try {
      const user = auth.registerUser({ email: body.email, password: body.password, displayName: body.displayName });
      const sess = auth.login({
        email: body.email,
        password: body.password,
        ip: request.ip,
        userAgent: String(request.headers['user-agent'] || ''),
      });
      reply.setCookie(SESSION_COOKIE_NAME, sess.sessionToken, {
        httpOnly: true,
        sameSite: 'lax',
        path: '/',
        secure: config.nodeEnv === 'production',
        expires: new Date(sess.expiresAt),
      });
      return reply.code(201).send({ user });
    } catch (err) {
      if ((err as Error).message === 'AUTH_EMAIL_EXISTS') {
        return reply.code(409).send({ error: 'AUTH_EMAIL_EXISTS', message: 'An account with this email already exists.' });
      }
      throw err;
    }
  });

  app.post('/api/v1/auth/login', async (request, reply) => {
    const body = (request.body ?? {}) as { email?: string; password?: string };
    if (!body.email || !body.password) {
      return reply.code(400).send({ error: 'VALIDATION_ERROR', message: 'Email and password required' });
    }
    try {
      const sess = auth.login({
        email: body.email,
        password: body.password,
        ip: request.ip,
        userAgent: String(request.headers['user-agent'] || ''),
      });
      reply.setCookie(SESSION_COOKIE_NAME, sess.sessionToken, {
        httpOnly: true,
        sameSite: 'lax',
        path: '/',
        secure: config.nodeEnv === 'production',
        expires: new Date(sess.expiresAt),
      });
      return { user: sess.user };
    } catch (err) {
      const msg = (err as Error).message;
      const code = msg === 'AUTH_ACCOUNT_LOCKED' ? 423 : 401;
      return reply.code(code).send({ error: msg, message: 'Invalid credentials or temporarily locked.' });
    }
  });

  app.post('/api/v1/auth/logout', async (request, reply) => {
    auth.revokeSession(request.cookies[SESSION_COOKIE_NAME]);
    reply.clearCookie(SESSION_COOKIE_NAME, { path: '/' });
    return { ok: true };
  });

  app.get('/api/v1/auth/me', async (request) => {
    const user = getAuthenticatedUser(request, services);
    if (!user) return { authenticated: false, user: null };
    const history = db.all(
      `SELECT id, tool_slug, status, progress_percent, queued_at, completed_at, expires_at
       FROM processing_jobs WHERE user_id = ? ORDER BY queued_at DESC LIMIT 20`,
      user.id
    );
    return { authenticated: true, user, recentJobs: history };
  });

  // Protected Admin Endpoints (strict server-side RBAC + audit logs)
  app.get('/api/v1/admin/overview', async (request, reply) => {
    const admin = requireAdmin(request, reply, services);
    if (!admin) return;

    const jobTotals = db.all<{ status: string; cnt: number }>(
      'SELECT status, COUNT(*) AS cnt FROM processing_jobs GROUP BY status'
    );
    const toolUsage = db.all<{ tool_slug: string; cnt: number }>(
      'SELECT tool_slug, COUNT(*) AS cnt FROM processing_jobs GROUP BY tool_slug ORDER BY cnt DESC'
    );
    const recentErrors = db.all(
      "SELECT id, tool_slug, error_code, error_message, queued_at FROM processing_jobs WHERE status = 'failed' ORDER BY completed_at DESC LIMIT 15"
    );
    const tools = db.all('SELECT * FROM tool_definitions ORDER BY sort_order ASC');
    const settings = db.all('SELECT key, value_json, description, updated_at FROM system_settings');
    const users = db.all(
      'SELECT u.id, u.email, u.display_name, u.is_active, u.created_at, r.slug AS role FROM users u JOIN roles r ON r.id = u.role_id ORDER BY u.created_at DESC'
    );
    const securityEvents = db.all('SELECT * FROM security_events ORDER BY created_at DESC LIMIT 30');
    const auditLogs = db.all('SELECT * FROM admin_audit_logs ORDER BY created_at DESC LIMIT 30');

    return {
      queue: queue.getQueueMetrics(),
      storage: vault.getStorageStats(),
      jobTotals,
      toolUsage,
      recentErrors,
      tools,
      settings,
      users,
      securityEvents,
      auditLogs,
    };
  });

  app.patch('/api/v1/admin/tools/:slug', async (request, reply) => {
    const admin = requireAdmin(request, reply, services);
    if (!admin) return;
    const { slug } = request.params as { slug: string };
    const body = (request.body ?? {}) as { isEnabled?: boolean; maxFileSizeMb?: number; maxFiles?: number };

    const existing = db.get<{ slug: string }>('SELECT slug FROM tool_definitions WHERE slug = ?', slug);
    if (!existing) return reply.code(404).send({ error: 'TOOL_NOT_FOUND' });

    const now = new Date().toISOString();
    if (typeof body.isEnabled === 'boolean') {
      db.run('UPDATE tool_definitions SET is_enabled = ?, updated_at = ? WHERE slug = ?', body.isEnabled ? 1 : 0, now, slug);
    }
    if (typeof body.maxFileSizeMb === 'number' && body.maxFileSizeMb >= 1 && body.maxFileSizeMb <= 1024) {
      db.run('UPDATE tool_definitions SET max_file_size_mb = ?, updated_at = ? WHERE slug = ?', body.maxFileSizeMb, now, slug);
    }
    if (typeof body.maxFiles === 'number' && body.maxFiles >= 1 && body.maxFiles <= 100) {
      db.run('UPDATE tool_definitions SET max_files = ?, updated_at = ? WHERE slug = ?', body.maxFiles, now, slug);
    }

    security.recordAdminAuditLog({
      actorUserId: admin.id,
      action: 'ADMIN_UPDATE_TOOL',
      targetType: 'tool_definitions',
      targetId: slug,
      diff: body as Record<string, unknown>,
      ip: request.ip,
    });
    return { ok: true };
  });

  app.patch('/api/v1/admin/settings', async (request, reply) => {
    const admin = requireAdmin(request, reply, services);
    if (!admin) return;
    const body = (request.body ?? {}) as Record<string, unknown>;
    const now = new Date().toISOString();
    for (const [k, v] of Object.entries(body)) {
      db.run(
        'UPDATE system_settings SET value_json = ?, updated_by = ?, updated_at = ? WHERE key = ?',
        JSON.stringify(v),
        admin.id,
        now,
        k
      );
    }
    security.recordAdminAuditLog({
      actorUserId: admin.id,
      action: 'ADMIN_UPDATE_SETTINGS',
      targetType: 'system_settings',
      targetId: 'global',
      diff: body,
      ip: request.ip,
    });
    return { ok: true };
  });

  app.post('/api/v1/admin/retention/sweep', async (request, reply) => {
    const admin = requireAdmin(request, reply, services);
    if (!admin) return;
    const res = vault.sweepExpired(db);
    security.recordAdminAuditLog({
      actorUserId: admin.id,
      action: 'ADMIN_MANUAL_RETENTION_SWEEP',
      targetType: 'storage',
      targetId: 'expired',
      diff: res,
      ip: request.ip,
    });
    return { ok: true, ...res };
  });
}
