import fs from 'node:fs';
import path from 'node:path';
import type { AppDatabase } from './client.js';

export function resolveMigrationsDir(): string {
  const cwd = process.cwd();
  const root =
    cwd.endsWith(path.join('apps', 'api')) || cwd.endsWith(path.join('apps', 'web'))
      ? path.resolve(cwd, '..', '..')
      : cwd;
  return path.resolve(root, 'database', 'migrations');
}

export function resolveSeedsDir(): string {
  const cwd = process.cwd();
  const root =
    cwd.endsWith(path.join('apps', 'api')) || cwd.endsWith(path.join('apps', 'web'))
      ? path.resolve(cwd, '..', '..')
      : cwd;
  return path.resolve(root, 'database', 'seeds');
}

export function runMigrations(db: AppDatabase, migrationsDir = resolveMigrationsDir()): string[] {
  db.exec(`
    CREATE TABLE IF NOT EXISTS _schema_migrations (
      filename TEXT PRIMARY KEY,
      applied_at TEXT NOT NULL
    );
  `);

  const files = fs
    .readdirSync(migrationsDir)
    .filter((f) => f.endsWith('.sql'))
    .sort();

  const applied: string[] = [];
  for (const file of files) {
    const existing = db.get<{ filename: string }>(
      'SELECT filename FROM _schema_migrations WHERE filename = ?',
      file
    );
    if (existing) continue;

    const sql = fs.readFileSync(path.join(migrationsDir, file), 'utf8');
    db.transaction(() => {
      db.exec(sql);
      db.run(
        'INSERT INTO _schema_migrations (filename, applied_at) VALUES (?, ?)',
        file,
        new Date().toISOString()
      );
    });
    applied.push(file);
  }
  return applied;
}

if (import.meta.url === `file://${process.argv[1]}` || process.argv[1]?.endsWith('migrate.ts')) {
  import('./client.js').then(({ getDatabase }) => {
    const db = getDatabase();
    const applied = runMigrations(db);
    console.log('Migrations applied:', applied);
    db.close();
  });
}
