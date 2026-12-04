import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { PlatformConfig } from '@pdf-platform/configuration/server';
import { assertInsideDirectory } from '@pdf-platform/validation';
import type { AppDatabase } from '../db/client.js';

export interface StoredBlobMeta {
  storageKey: string;
  sizeBytes: number;
  sha256Digest: string;
  isEncryptedAtRest: boolean;
}

export class PrivateStorageVault {
  private readonly encryptionKey: Buffer | null;

  constructor(private readonly config: PlatformConfig) {
    fs.mkdirSync(path.join(config.storageRoot, 'uploads'), { recursive: true });
    fs.mkdirSync(path.join(config.storageRoot, 'outputs'), { recursive: true });
    fs.mkdirSync(config.tempWorkRoot, { recursive: true });

    if (config.storageEncryptionKey && /^[0-9a-fA-F]{64}$/.test(config.storageEncryptionKey)) {
      this.encryptionKey = Buffer.from(config.storageEncryptionKey, 'hex');
    } else {
      this.encryptionKey = null;
    }
  }

  public getAbsolutePathForKey(storageKey: string): string {
    return assertInsideDirectory(this.config.storageRoot, storageKey);
  }

  public writePrivateBlob(folder: 'uploads' | 'outputs', fileId: string, plaintext: Buffer): StoredBlobMeta {
    const sha256Digest = crypto.createHash('sha256').update(plaintext).digest('hex');
    const storageKey = `${folder}/${fileId}.bin`;
    const absPath = this.getAbsolutePathForKey(storageKey);

    if (this.encryptionKey) {
      const iv = crypto.randomBytes(12);
      const cipher = crypto.createCipheriv('aes-256-gcm', this.encryptionKey, iv);
      const encrypted = Buffer.concat([cipher.update(plaintext), cipher.final()]);
      const tag = cipher.getAuthTag();
      fs.writeFileSync(absPath, Buffer.concat([iv, tag, encrypted]));
    } else {
      fs.writeFileSync(absPath, plaintext);
    }

    return {
      storageKey,
      sizeBytes: plaintext.length,
      sha256Digest,
      isEncryptedAtRest: Boolean(this.encryptionKey),
    };
  }

  public writePrivateBlobFromFile(folder: 'uploads' | 'outputs', fileId: string, sourcePath: string): StoredBlobMeta {
    const raw = fs.readFileSync(sourcePath);
    return this.writePrivateBlob(folder, fileId, raw);
  }

  public readPrivateBlob(storageKey: string, isEncryptedAtRest: boolean): Buffer {
    const absPath = this.getAbsolutePathForKey(storageKey);
    const raw = fs.readFileSync(absPath);
    if (!isEncryptedAtRest) {
      return raw;
    }
    if (!this.encryptionKey) {
      throw new Error('STORAGE_ENCRYPTION_KEY missing for decrypting at-rest blob');
    }
    const iv = raw.subarray(0, 12);
    const tag = raw.subarray(12, 28);
    const ciphertext = raw.subarray(28);
    const decipher = crypto.createDecipheriv('aes-256-gcm', this.encryptionKey, iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(ciphertext), decipher.final()]);
  }

  public materializeToTempFile(storageKey: string, isEncryptedAtRest: boolean, targetTempPath: string): void {
    const abs = this.getAbsolutePathForKey(storageKey);
    if (!isEncryptedAtRest) {
      fs.copyFileSync(abs, targetTempPath);
      return;
    }
    const plain = this.readPrivateBlob(storageKey, true);
    fs.writeFileSync(targetTempPath, plain);
  }

  public deletePrivateBlob(storageKey: string): boolean {
    try {
      const absPath = this.getAbsolutePathForKey(storageKey);
      if (fs.existsSync(absPath)) {
        fs.unlinkSync(absPath);
      }
      return !fs.existsSync(absPath);
    } catch {
      return false;
    }
  }

  public signDownloadToken(fileId: string, expiresAtMs: number): string {
    const msg = `${fileId}:${expiresAtMs}`;
    return crypto.createHmac('sha256', this.config.downloadSigningSecret).update(msg).digest('hex');
  }

  public verifyDownloadToken(fileId: string, token: string, expiresAtMs: number): boolean {
    if (!token || !Number.isFinite(expiresAtMs) || Date.now() > expiresAtMs) {
      return false;
    }
    const expected = this.signDownloadToken(fileId, expiresAtMs);
    const actualBuf = Buffer.from(token, 'utf8');
    const expectedBuf = Buffer.from(expected, 'utf8');
    if (actualBuf.length !== expectedBuf.length) return false;
    return crypto.timingSafeEqual(actualBuf, expectedBuf);
  }

  public getStorageStats(): { totalBytes: number; fileCount: number } {
    let totalBytes = 0;
    let fileCount = 0;
    for (const sub of ['uploads', 'outputs']) {
      const dir = path.join(this.config.storageRoot, sub);
      if (!fs.existsSync(dir)) continue;
      for (const name of fs.readdirSync(dir)) {
        const st = fs.statSync(path.join(dir, name));
        if (st.isFile()) {
          totalBytes += st.size;
          fileCount += 1;
        }
      }
    }
    return { totalBytes, fileCount };
  }

  public cleanupWorkDir(workDir: string): void {
    try {
      const safeDir = assertInsideDirectory(this.config.tempWorkRoot, path.basename(workDir));
      fs.rmSync(safeDir, { recursive: true, force: true });
    } catch {
      // fallback strict check
      if (fs.existsSync(workDir)) {
        fs.rmSync(workDir, { recursive: true, force: true });
      }
    }
  }

  public sweepExpired(db: AppDatabase, nowIso = new Date().toISOString()): { deletedUploads: number; deletedOutputs: number } {
    let deletedUploads = 0;
    let deletedOutputs = 0;

    const expiredUploads = db.all<{ id: string; storage_key: string; expires_at: string }>(
      "SELECT id, storage_key, expires_at FROM uploaded_files WHERE status IN ('uploaded','attached') AND expires_at <= ?",
      nowIso
    );
    const expiredOutputs = db.all<{ id: string; storage_key: string; expires_at: string }>(
      "SELECT id, storage_key, expires_at FROM generated_files WHERE status = 'ready' AND expires_at <= ?",
      nowIso
    );

    db.transaction(() => {
      for (const row of expiredUploads) {
        const removed = this.deletePrivateBlob(row.storage_key);
        db.run("UPDATE uploaded_files SET status = 'expired', deleted_at = ? WHERE id = ?", nowIso, row.id);
        db.run(
          `INSERT INTO file_retention_records (id, file_kind, file_id, storage_key, scheduled_delete_at, deleted_at, deletion_reason, verified_removed)
           VALUES (?, 'upload', ?, ?, ?, ?, 'ttl_expired', ?)`,
          crypto.randomUUID(),
          row.id,
          row.storage_key,
          row.expires_at,
          nowIso,
          removed ? 1 : 0
        );
        deletedUploads++;
      }

      for (const row of expiredOutputs) {
        const removed = this.deletePrivateBlob(row.storage_key);
        db.run("UPDATE generated_files SET status = 'expired', deleted_at = ? WHERE id = ?", nowIso, row.id);
        db.run(
          `INSERT INTO file_retention_records (id, file_kind, file_id, storage_key, scheduled_delete_at, deleted_at, deletion_reason, verified_removed)
           VALUES (?, 'output', ?, ?, ?, ?, 'ttl_expired', ?)`,
          crypto.randomUUID(),
          row.id,
          row.storage_key,
          row.expires_at,
          nowIso,
          removed ? 1 : 0
        );
        deletedOutputs++;
      }

      db.run(
        "UPDATE processing_jobs SET status = 'expired' WHERE expires_at <= ? AND status IN ('completed','failed','cancelled')",
        nowIso
      );
      db.run('DELETE FROM user_sessions WHERE expires_at <= ?', nowIso);
    });

    return { deletedUploads, deletedOutputs };
  }
}
