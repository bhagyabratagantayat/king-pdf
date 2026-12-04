import crypto from 'node:crypto';
import EventEmitter from 'node:events';
import path from 'node:path';
import type { PlatformConfig } from '@pdf-platform/configuration/server';
import { executePythonWorker } from '@pdf-platform/pdf-engine';
import { TOOL_BY_SLUG, type GeneratedFileDTO, type JobStatus, type ProcessingJobDTO } from '@pdf-platform/shared';
import { sanitizeFilename } from '@pdf-platform/validation';
import type { AppDatabase } from '../db/client.js';
import { hashClientIp, scrubSecretsFromOptions } from '../modules/security/securityService.js';
import type { PrivateStorageVault } from '../storage/vault.js';

export interface SubmittedJobParams {
  idempotencyKey: string;
  toolSlug: string;
  userId?: string | null;
  clientIp: string;
  fileIds: string[];
  rawOptions: Record<string, unknown>;
  priority?: number;
}

export class JobQueueManager {
  public readonly events = new EventEmitter();
  private readonly activeAbortControllers = new Map<string, AbortController>();
  // Secret options live strictly in transient memory for active queued/running jobs and are scrubbed from DB/logs.
  private readonly transientSecretOptions = new Map<string, Record<string, unknown>>();
  private activeWorkers = 0;
  private pumpScheduled = false;
  private workerHeartbeatAt = new Date().toISOString();
  private readonly workerEntrypoint: string;

  constructor(
    private readonly db: AppDatabase,
    private readonly config: PlatformConfig,
    private readonly vault: PrivateStorageVault
  ) {
    const cwd = process.cwd();
    const root =
      cwd.endsWith(path.join('apps', 'api')) || cwd.endsWith(path.join('apps', 'web'))
        ? path.resolve(cwd, '..', '..')
        : cwd;
    this.workerEntrypoint = path.resolve(root, 'workers', 'run_worker.py');
    this.events.setMaxListeners(100);
  }

  public async shutdown(): Promise<void> {
    for (const ctrl of this.activeAbortControllers.values()) {
      ctrl.abort();
    }
    const deadline = Date.now() + 5000;
    while (this.activeWorkers > 0 && Date.now() < deadline) {
      await new Promise((r) => setTimeout(r, 100));
    }
  }

  public getQueueMetrics(): {
    queuedCount: number;
    activeWorkers: number;
    maxConcurrentJobs: number;
    maxQueueDepth: number;
    queueDriver: string;
    workerHeartbeatAt: string;
  } {
    const row = this.db.get<{ cnt: number }>(
      "SELECT COUNT(*) AS cnt FROM processing_jobs WHERE status IN ('queued','processing')"
    );
    return {
      queuedCount: Number(row?.cnt ?? 0),
      activeWorkers: this.activeWorkers,
      maxConcurrentJobs: this.config.maxConcurrentJobs,
      maxQueueDepth: this.config.maxQueueDepth,
      queueDriver: this.config.queueDriver,
      workerHeartbeatAt: this.workerHeartbeatAt,
    };
  }

  public enqueueJob(params: SubmittedJobParams): { job: ProcessingJobDTO; deduplicated: boolean } {
    const existing = this.db.get<{ id: string }>(
      'SELECT id FROM processing_jobs WHERE idempotency_key = ?',
      params.idempotencyKey
    );
    if (existing) {
      const dto = this.getJob(existing.id);
      if (dto) return { job: dto, deduplicated: true };
    }

    const metrics = this.getQueueMetrics();
    if (metrics.queuedCount >= this.config.maxQueueDepth) {
      throw new Error('QUEUE_BACKPRESSURE_FULL');
    }

    const jobId = crypto.randomUUID();
    const now = new Date();
    const retentionRow = this.db.get<{ value_json: string }>(
      "SELECT value_json FROM system_settings WHERE key = 'retention_minutes'"
    );
    const retentionMinutes = Math.max(
      1,
      Number(retentionRow?.value_json ? JSON.parse(retentionRow.value_json) : this.config.defaultRetentionMinutes)
    );
    const expiresAt = new Date(now.getTime() + retentionMinutes * 60_000).toISOString();
    const scrubbedOptions = scrubSecretsFromOptions(params.rawOptions);
    const subjectHash = params.userId ?? hashClientIp(params.clientIp, this.config.sessionSigningSecret);

    this.db.transaction(() => {
      this.db.run(
        `INSERT INTO processing_jobs (
          id, idempotency_key, tool_slug, user_id, guest_client_hash, status, priority,
          progress_percent, options_json, attempt_count, max_attempts, queued_at, expires_at
        ) VALUES (?, ?, ?, ?, ?, 'queued', ?, 0, ?, 0, 2, ?, ?)`,
        jobId,
        params.idempotencyKey,
        params.toolSlug,
        params.userId ?? null,
        subjectHash,
        params.priority ?? 1,
        JSON.stringify(scrubbedOptions),
        now.toISOString(),
        expiresAt
      );

      for (const fileId of params.fileIds) {
        this.db.run(
          "UPDATE uploaded_files SET job_id = ?, status = 'attached' WHERE id = ? AND status IN ('uploaded','attached')",
          jobId,
          fileId
        );
      }

      this.appendJobEvent(jobId, 'queued', `Job queued for ${params.toolSlug}`, 0);
    });

    this.transientSecretOptions.set(jobId, params.rawOptions);
    this.schedulePump();
    const created = this.getJob(jobId)!;
    return { job: created, deduplicated: false };
  }

  public retryJob(jobId: string): ProcessingJobDTO | null {
    const row = this.db.get<{ id: string; status: JobStatus; attempt_count: number; max_attempts: number }>(
      'SELECT id, status, attempt_count, max_attempts FROM processing_jobs WHERE id = ?',
      jobId
    );
    if (!row) return null;
    if (row.status !== 'failed' && row.status !== 'cancelled') {
      throw new Error('JOB_RETRY_INVALID_STATE');
    }
    this.db.transaction(() => {
      this.db.run(
        `UPDATE processing_jobs SET status = 'queued', progress_percent = 0, error_code = NULL,
         error_message = NULL, started_at = NULL, completed_at = NULL WHERE id = ?`,
        jobId
      );
      this.appendJobEvent(jobId, 'retried', 'Job re-queued safely for retry', 0);
    });
    this.schedulePump();
    return this.getJob(jobId);
  }

  public cancelJob(jobId: string): ProcessingJobDTO | null {
    const row = this.db.get<{ id: string; status: JobStatus }>('SELECT id, status FROM processing_jobs WHERE id = ?', jobId);
    if (!row) return null;
    if (row.status === 'completed' || row.status === 'expired') {
      return this.getJob(jobId);
    }

    const ctrl = this.activeAbortControllers.get(jobId);
    if (ctrl) {
      ctrl.abort();
    }

    this.transientSecretOptions.delete(jobId);
    const now = new Date().toISOString();
    this.db.transaction(() => {
      this.db.run(
        "UPDATE processing_jobs SET status = 'cancelled', completed_at = ?, error_code = 'JOB_CANCELLED', error_message = 'Cancelled by user' WHERE id = ?",
        now,
        jobId
      );
      this.appendJobEvent(jobId, 'cancelled', 'Job cancelled by user', 0);
    });
    this.emitJobUpdate(jobId);
    return this.getJob(jobId);
  }

  public deleteJobFilesNow(jobId: string): { deletedCount: number } {
    const now = new Date().toISOString();
    let deletedCount = 0;

    const uploads = this.db.all<{ id: string; storage_key: string; expires_at: string }>(
      "SELECT id, storage_key, expires_at FROM uploaded_files WHERE job_id = ? AND status IN ('uploaded','attached')",
      jobId
    );
    const outputs = this.db.all<{ id: string; storage_key: string; expires_at: string }>(
      "SELECT id, storage_key, expires_at FROM generated_files WHERE job_id = ? AND status = 'ready'",
      jobId
    );

    this.db.transaction(() => {
      for (const u of uploads) {
        const removed = this.vault.deletePrivateBlob(u.storage_key);
        this.db.run("UPDATE uploaded_files SET status = 'deleted', deleted_at = ? WHERE id = ?", now, u.id);
        this.db.run(
          `INSERT INTO file_retention_records (id, file_kind, file_id, storage_key, scheduled_delete_at, deleted_at, deletion_reason, verified_removed)
           VALUES (?, 'upload', ?, ?, ?, ?, 'user_deleted', ?)`,
          crypto.randomUUID(),
          u.id,
          u.storage_key,
          u.expires_at,
          now,
          removed ? 1 : 0
        );
        deletedCount++;
      }
      for (const o of outputs) {
        const removed = this.vault.deletePrivateBlob(o.storage_key);
        this.db.run("UPDATE generated_files SET status = 'deleted', deleted_at = ? WHERE id = ?", now, o.id);
        this.db.run(
          `INSERT INTO file_retention_records (id, file_kind, file_id, storage_key, scheduled_delete_at, deleted_at, deletion_reason, verified_removed)
           VALUES (?, 'output', ?, ?, ?, ?, 'user_deleted', ?)`,
          crypto.randomUUID(),
          o.id,
          o.storage_key,
          o.expires_at,
          now,
          removed ? 1 : 0
        );
        deletedCount++;
      }
      this.appendJobEvent(jobId, 'files_deleted', `User purged ${deletedCount} stored file(s)`, 100);
    });

    this.emitJobUpdate(jobId);
    return { deletedCount };
  }

  public getJob(jobId: string): ProcessingJobDTO | null {
    const row = this.db.get<{
      id: string;
      tool_slug: string;
      status: JobStatus;
      progress_percent: number;
      error_code: string | null;
      error_message: string | null;
      result_meta_json: string | null;
      queued_at: string;
      started_at: string | null;
      completed_at: string | null;
      expires_at: string;
    }>('SELECT * FROM processing_jobs WHERE id = ?', jobId);

    if (!row) return null;

    const outputRows = this.db.all<{
      id: string;
      filename_sanitized: string;
      mime_type: string;
      size_bytes: number;
      sha256_digest: string;
      validation_passed: number;
      validation_summary_json: string;
      status: string;
      expires_at: string;
    }>("SELECT * FROM generated_files WHERE job_id = ? AND status = 'ready' ORDER BY created_at ASC", jobId);

    const eventRows = this.db.all<{
      id: number;
      event_type: string;
      message: string;
      progress_percent: number;
      created_at: string;
    }>('SELECT id, event_type, message, progress_percent, created_at FROM processing_job_events WHERE job_id = ? ORDER BY id ASC', jobId);

    const outputs: GeneratedFileDTO[] = outputRows.map((o) => {
      const expMs = new Date(o.expires_at).getTime();
      const sig = this.vault.signDownloadToken(o.id, expMs);
      return {
        fileId: o.id,
        filename: o.filename_sanitized,
        mimeType: o.mime_type,
        sizeBytes: o.size_bytes,
        sha256Digest: o.sha256_digest,
        downloadUrl: `/api/v1/downloads/${o.id}?token=${sig}&exp=${expMs}`,
        validationPassed: o.validation_passed === 1,
        validationSummary: JSON.parse(o.validation_summary_json || '{}'),
        expiresAt: o.expires_at,
      };
    });

    return {
      jobId: row.id,
      toolSlug: row.tool_slug,
      status: row.status,
      progressPercent: row.progress_percent,
      errorCode: row.error_code,
      errorMessage: row.error_message,
      resultMeta: row.result_meta_json ? JSON.parse(row.result_meta_json) : null,
      outputs,
      events: eventRows.map((e) => ({
        id: e.id,
        eventType: e.event_type,
        message: e.message,
        progressPercent: e.progress_percent,
        createdAt: e.created_at,
      })),
      queuedAt: row.queued_at,
      startedAt: row.started_at,
      completedAt: row.completed_at,
      expiresAt: row.expires_at,
    };
  }

  private appendJobEvent(jobId: string, eventType: string, message: string, progressPercent: number): void {
    this.db.run(
      'INSERT INTO processing_job_events (job_id, event_type, message, progress_percent, created_at) VALUES (?, ?, ?, ?, ?)',
      jobId,
      eventType,
      message,
      progressPercent,
      new Date().toISOString()
    );
  }

  private emitJobUpdate(jobId: string): void {
    const dto = this.getJob(jobId);
    if (dto) {
      this.events.emit(`job:${jobId}`, dto);
    }
  }

  public schedulePump(): void {
    if (this.pumpScheduled) return;
    this.pumpScheduled = true;
    queueMicrotask(() => {
      this.pumpScheduled = false;
      void this.pumpQueue();
    });
  }

  private async pumpQueue(): Promise<void> {
    this.workerHeartbeatAt = new Date().toISOString();
    while (this.activeWorkers < this.config.maxConcurrentJobs) {
      const next = this.db.get<{
        id: string;
        tool_slug: string;
        user_id: string | null;
        guest_client_hash: string | null;
        options_json: string;
        expires_at: string;
        attempt_count: number;
      }>(
        "SELECT id, tool_slug, user_id, guest_client_hash, options_json, expires_at, attempt_count FROM processing_jobs WHERE status = 'queued' ORDER BY priority DESC, queued_at ASC LIMIT 1"
      );
      if (!next) break;

      const startedAt = new Date().toISOString();
      const claim = this.db.run(
        "UPDATE processing_jobs SET status = 'processing', started_at = ?, attempt_count = attempt_count + 1, worker_id = ?, progress_percent = 5 WHERE id = ? AND status = 'queued'",
        startedAt,
        `worker-${process.pid}`,
        next.id
      );
      if (claim.changes === 0) continue;

      this.activeWorkers += 1;
      void this.executeSingleJob(next).finally(() => {
        this.activeWorkers -= 1;
        this.workerHeartbeatAt = new Date().toISOString();
        this.schedulePump();
      });
    }
  }

  private async executeSingleJob(jobRow: {
    id: string;
    tool_slug: string;
    user_id: string | null;
    guest_client_hash: string | null;
    options_json: string;
    expires_at: string;
  }): Promise<void> {
    const jobId = jobRow.id;
    const workDir = path.join(this.config.tempWorkRoot, jobId);
    const outputDir = path.join(workDir, 'out');
    const abortCtrl = new AbortController();
    this.activeAbortControllers.set(jobId, abortCtrl);

    const secretOpts = this.transientSecretOptions.get(jobId) ?? JSON.parse(jobRow.options_json || '{}');
    this.transientSecretOptions.delete(jobId);

    try {
      const uploads = this.db.all<{
        id: string;
        original_filename_sanitized: string;
        extension: string;
        detected_mime: string;
        storage_key: string;
        size_bytes: number;
        is_encrypted_at_rest: number;
      }>(
        "SELECT id, original_filename_sanitized, extension, detected_mime, storage_key, size_bytes, is_encrypted_at_rest FROM uploaded_files WHERE job_id = ? AND status = 'attached' ORDER BY rowid ASC",
        jobId
      );

      const inputDir = path.join(workDir, 'in');
      const fsMod = await import('node:fs');
      fsMod.mkdirSync(inputDir, { recursive: true });

      const workerInputs = uploads.map((u, idx) => {
        const tempPath = path.join(inputDir, `${String(idx).padStart(2, '0')}_${sanitizeFilename(u.original_filename_sanitized)}`);
        this.vault.materializeToTempFile(u.storage_key, u.is_encrypted_at_rest === 1, tempPath);
        return {
          fileId: u.id,
          originalName: u.original_filename_sanitized,
          extension: u.extension,
          detectedMime: u.detected_mime,
          decryptedTempPath: tempPath,
        };
      });

      this.appendJobEvent(jobId, 'started', 'Executing isolated PDF worker pipeline', 10);
      this.emitJobUpdate(jobId);

      const res = await executePythonWorker({
        pythonBin: this.config.pythonBin,
        workerEntrypoint: this.workerEntrypoint,
        jobId,
        toolSlug: jobRow.tool_slug,
        workDir,
        inputFiles: workerInputs,
        outputDir,
        options: secretOpts,
        runtimeHints: {
          chromiumExecutablePath: this.config.chromiumExecutablePath,
          libreofficeBin: this.config.libreofficeBin,
          enableExternalAi: this.config.enableExternalAi,
          aiProviderBaseUrl: this.config.aiProviderBaseUrl,
          aiProviderApiKey: this.config.aiProviderApiKey,
          aiProviderModel: this.config.aiProviderModel,
        },
        timeoutMs: this.config.jobTimeoutMs,
        abortSignal: abortCtrl.signal,
        onProgress: (upd) => {
          const pct = Math.max(5, Math.min(95, Math.round(upd.percent)));
          this.db.run('UPDATE processing_jobs SET progress_percent = ? WHERE id = ?', pct, jobId);
          this.appendJobEvent(jobId, 'progress', upd.message, pct);
          this.emitJobUpdate(jobId);
        },
      });

      // Check whether job was cancelled concurrently
      const latest = this.db.get<{ status: JobStatus }>('SELECT status FROM processing_jobs WHERE id = ?', jobId);
      if (latest?.status === 'cancelled') {
        return;
      }

      if (!res.success) {
        const completedAt = new Date().toISOString();
        this.db.transaction(() => {
          this.db.run(
            "UPDATE processing_jobs SET status = 'failed', error_code = ?, error_message = ?, result_meta_json = ?, completed_at = ? WHERE id = ?",
            res.errorCode || 'PROCESSING_FAILED',
            res.errorMessage || 'Document processing failed.',
            JSON.stringify(res.resultMeta || {}),
            completedAt,
            jobId
          );
          this.appendJobEvent(jobId, 'failed', res.errorMessage || 'Processing failed', 0);
        });
        this.emitJobUpdate(jobId);
        return;
      }

      const now = new Date().toISOString();
      let totalInputBytes = uploads.reduce((acc, f) => acc + Number(f.size_bytes), 0);
      let totalOutputBytes = 0;

      this.db.transaction(() => {
        for (const out of res.outputs) {
          const genId = crypto.randomUUID();
          const stored = this.vault.writePrivateBlobFromFile('outputs', genId, out.tempPath);
          totalOutputBytes += stored.sizeBytes;
          this.db.run(
            `INSERT INTO generated_files (
              id, job_id, filename_sanitized, mime_type, size_bytes, sha256_digest, storage_key,
              is_encrypted_at_rest, validation_passed, validation_summary_json, status, created_at, expires_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'ready', ?, ?)`,
            genId,
            jobId,
            sanitizeFilename(out.filename),
            out.mimeType,
            stored.sizeBytes,
            stored.sha256Digest,
            stored.storageKey,
            stored.isEncryptedAtRest ? 1 : 0,
            out.validationPassed ? 1 : 0,
            JSON.stringify(out.validationSummary || {}),
            now,
            jobRow.expires_at
          );
        }

        this.db.run(
          `UPDATE processing_jobs SET status = 'completed', progress_percent = 100,
           result_meta_json = ?, completed_at = ? WHERE id = ?`,
          JSON.stringify(res.resultMeta || {}),
          now,
          jobId
        );
        this.db.run(
          `INSERT INTO usage_records (id, user_id, subject_hash, tool_slug, job_id, input_bytes, output_bytes, processing_ms, usage_date, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          crypto.randomUUID(),
          jobRow.user_id,
          jobRow.guest_client_hash ?? 'guest',
          jobRow.tool_slug,
          jobId,
          totalInputBytes,
          totalOutputBytes,
          res.durationMs,
          now.slice(0, 10),
          now
        );
        this.appendJobEvent(jobId, 'completed', 'Processing and independent output validation completed', 100);
      });

      this.emitJobUpdate(jobId);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unexpected worker error';
      this.db.transaction(() => {
        this.db.run(
          "UPDATE processing_jobs SET status = 'failed', error_code = 'INTERNAL_WORKER_ERROR', error_message = ?, completed_at = ? WHERE id = ?",
          msg,
          new Date().toISOString(),
          jobId
        );
        this.appendJobEvent(jobId, 'failed', msg, 0);
      });
      this.emitJobUpdate(jobId);
    } finally {
      this.activeAbortControllers.delete(jobId);
      this.vault.cleanupWorkDir(workDir);
    }
  }
}
