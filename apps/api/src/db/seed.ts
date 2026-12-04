import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { TOOL_CATALOGUE } from '@pdf-platform/shared';
import type { AppDatabase } from './client.js';
import { resolveSeedsDir } from './migrate.js';

export function hashPasswordScrypt(plainPassword: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(plainPassword, salt, 64).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

export function verifyPasswordScrypt(plainPassword: string, storedHash: string): boolean {
  const parts = storedHash.split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, salt, hexDigest] = parts;
  const derived = crypto.scryptSync(plainPassword, salt, 64);
  const storedBuf = Buffer.from(hexDigest, 'hex');
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}

export function runSeeds(db: AppDatabase, seedsDir = resolveSeedsDir()): void {
  const files = fs
    .readdirSync(seedsDir)
    .filter((f) => f.endsWith('.sql'))
    .sort();

  const now = new Date().toISOString();

  db.transaction(() => {
    for (const file of files) {
      const sql = fs.readFileSync(path.join(seedsDir, file), 'utf8');
      db.exec(sql);
    }

    // Upsert canonical 32 tool definitions cleanly from shared registry
    for (const tool of TOOL_CATALOGUE) {
      db.run(
        `INSERT INTO tool_definitions (
          slug, tool_number, category, title, is_enabled, is_ai_tool, requires_auth,
          max_file_size_mb, max_files, worker_type, sort_order, updated_at
        ) VALUES (?, ?, ?, ?, 1, ?, 0, 50, ?, ?, ?, ?)
        ON CONFLICT(slug) DO UPDATE SET
          tool_number = excluded.tool_number,
          category = excluded.category,
          title = excluded.title,
          is_ai_tool = excluded.is_ai_tool,
          max_files = excluded.max_files,
          worker_type = excluded.worker_type,
          sort_order = excluded.sort_order`,
        tool.slug,
        tool.id,
        tool.category,
        tool.name,
        tool.isAiTool ? 1 : 0,
        tool.maxFiles,
        tool.workerType,
        tool.id,
        now
      );
    }
  });
}

if (import.meta.url === `file://${process.argv[1]}` || process.argv[1]?.endsWith('seed.ts')) {
  Promise.all([import('./client.js'), import('./migrate.js')]).then(([{ getDatabase }, { runMigrations }]) => {
    const db = getDatabase();
    runMigrations(db);
    runSeeds(db);
    console.log('Seed completed cleanly.');
    db.close();
  });
}
