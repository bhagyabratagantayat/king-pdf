import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { loadPlatformConfig, type PlatformConfig } from '@pdf-platform/configuration/server';

export type DbRow = Record<string, unknown>;

export interface AppDatabase {
  driver: 'sqlite' | 'postgres';
  exec(sql: string): void;
  get<T extends DbRow = DbRow>(sql: string, ...params: unknown[]): T | undefined;
  all<T extends DbRow = DbRow>(sql: string, ...params: unknown[]): T[];
  run(sql: string, ...params: unknown[]): { changes: number; lastInsertRowid: number | bigint };
  transaction<T>(fn: () => T): T;
  close(): void;
}

class SqliteAppDatabase implements AppDatabase {
  public readonly driver = 'sqlite' as const;
  private readonly db: DatabaseSync;

  constructor(dbPath: string) {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
    this.db = new DatabaseSync(dbPath);
    this.db.exec('PRAGMA journal_mode = WAL;');
    this.db.exec('PRAGMA foreign_keys = ON;');
    this.db.exec('PRAGMA busy_timeout = 5000;');
  }

  exec(sql: string): void {
    this.db.exec(sql);
  }

  get<T extends DbRow = DbRow>(sql: string, ...params: unknown[]): T | undefined {
    const stmt = this.db.prepare(sql);
    return stmt.get(...(params as never[])) as T | undefined;
  }

  all<T extends DbRow = DbRow>(sql: string, ...params: unknown[]): T[] {
    const stmt = this.db.prepare(sql);
    return stmt.all(...(params as never[])) as T[];
  }

  run(sql: string, ...params: unknown[]): { changes: number; lastInsertRowid: number | bigint } {
    const stmt = this.db.prepare(sql);
    const info = stmt.run(...(params as never[]));
    return {
      changes: Number(info.changes ?? 0),
      lastInsertRowid: info.lastInsertRowid ?? 0,
    };
  }

  transaction<T>(fn: () => T): T {
    this.db.exec('BEGIN IMMEDIATE;');
    try {
      const result = fn();
      this.db.exec('COMMIT;');
      return result;
    } catch (err) {
      this.db.exec('ROLLBACK;');
      throw err;
    }
  }

  close(): void {
    this.db.close();
  }
}

let cachedDb: AppDatabase | null = null;

export function getDatabase(config?: PlatformConfig): AppDatabase {
  if (cachedDb) return cachedDb;
  const cfg = config ?? loadPlatformConfig();
  if (cfg.databaseDriver === 'postgres') {
    throw new Error(
      'PostgreSQL driver mode selected via DATABASE_DRIVER=postgres. Use Docker PostgreSQL async adapter or set DATABASE_DRIVER=sqlite for embedded node:sqlite.'
    );
  }
  cachedDb = new SqliteAppDatabase(cfg.sqliteDbPath);
  return cachedDb;
}

export function resetDatabaseForTests(): void {
  if (cachedDb) {
    cachedDb.close();
    cachedDb = null;
  }
}
