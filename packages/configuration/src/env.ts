import path from 'node:path';

export interface PlatformConfig {
  nodeEnv: string;
  portWeb: number;
  portApi: number;
  apiBaseUrl: string;
  siteUrl: string;
  databaseDriver: 'sqlite' | 'postgres';
  sqliteDbPath: string;
  databaseUrl: string;
  queueDriver: 'database' | 'bullmq';
  redisUrl: string;
  maxConcurrentJobs: number;
  maxQueueDepth: number;
  jobTimeoutMs: number;
  pythonBin: string;
  storageDriver: 'local' | 's3';
  storageRoot: string;
  tempWorkRoot: string;
  storageEncryptionKey: string;
  downloadSigningSecret: string;
  sessionSigningSecret: string;
  maxUploadSizeMb: number;
  maxFilesPerJob: number;
  defaultRetentionMinutes: number;
  cleanupSweepIntervalSeconds: number;
  enableExternalAi: boolean;
  aiProviderBaseUrl: string;
  aiProviderApiKey: string;
  aiProviderModel: string;
  chromiumExecutablePath: string;
  libreofficeBin: string;
}

function findWorkspaceRoot(): string {
  // Resolve workspace root reliably whether launched from root or apps/api
  const cwd = process.cwd();
  if (cwd.endsWith(path.join('apps', 'api')) || cwd.endsWith(path.join('apps', 'web'))) {
    return path.resolve(cwd, '..', '..');
  }
  return cwd;
}

export function loadPlatformConfig(): PlatformConfig {
  const root = findWorkspaceRoot();
  const resolveFromRoot = (raw: string | undefined, fallbackRel: string) => {
    const val = raw && raw.trim().length > 0 ? raw.trim() : fallbackRel;
    return path.isAbsolute(val) ? val : path.resolve(root, val);
  };

  const defaultPy =
    process.platform === 'win32'
      ? path.join('.venv', 'Scripts', 'python.exe')
      : path.join('.venv', 'bin', 'python');

  return {
    nodeEnv: process.env.NODE_ENV || 'development',
    portWeb: Number(process.env.PORT_WEB || 3000),
    portApi: Number(process.env.PORT_API || 4000),
    apiBaseUrl: process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:4000',
    siteUrl: (process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000').replace(/\/+$/, ''),
    databaseDriver: process.env.DATABASE_DRIVER === 'postgres' ? 'postgres' : 'sqlite',
    sqliteDbPath: resolveFromRoot(process.env.SQLITE_DB_PATH, './runtime-storage/db/pdf_platform.sqlite'),
    databaseUrl: process.env.DATABASE_URL || '',
    queueDriver: process.env.QUEUE_DRIVER === 'bullmq' ? 'bullmq' : 'database',
    redisUrl: process.env.REDIS_URL || '',
    maxConcurrentJobs: Math.max(1, Number(process.env.MAX_CONCURRENT_JOBS || 2)),
    maxQueueDepth: Math.max(5, Number(process.env.MAX_QUEUE_DEPTH || 40)),
    jobTimeoutMs: Math.max(10_000, Number(process.env.JOB_TIMEOUT_MS || 120_000)),
    pythonBin: resolveFromRoot(process.env.PYTHON_BIN, defaultPy),
    storageDriver: process.env.STORAGE_DRIVER === 's3' ? 's3' : 'local',
    storageRoot: resolveFromRoot(process.env.STORAGE_ROOT, './runtime-storage/private'),
    tempWorkRoot: resolveFromRoot(process.env.TEMP_WORK_ROOT, './runtime-storage/tmp'),
    storageEncryptionKey: process.env.STORAGE_ENCRYPTION_KEY || '',
    downloadSigningSecret:
      process.env.DOWNLOAD_SIGNING_SECRET || 'dev-only-change-before-production-32-byte-minimum-secret',
    sessionSigningSecret:
      process.env.SESSION_SIGNING_SECRET || 'dev-only-change-before-production-session-hmac-secret',
    maxUploadSizeMb: Math.max(1, Number(process.env.MAX_UPLOAD_SIZE_MB || 50)),
    maxFilesPerJob: Math.max(1, Number(process.env.MAX_FILES_PER_JOB || 20)),
    defaultRetentionMinutes: Math.max(1, Number(process.env.DEFAULT_RETENTION_MINUTES || 120)),
    cleanupSweepIntervalSeconds: Math.max(5, Number(process.env.CLEANUP_SWEEP_INTERVAL_SECONDS || 60)),
    enableExternalAi: process.env.ENABLE_EXTERNAL_AI === 'true',
    aiProviderBaseUrl: process.env.AI_PROVIDER_BASE_URL || '',
    aiProviderApiKey: process.env.AI_PROVIDER_API_KEY || '',
    aiProviderModel: process.env.AI_PROVIDER_MODEL || '',
    chromiumExecutablePath: process.env.CHROMIUM_EXECUTABLE_PATH || '',
    libreofficeBin: process.env.LIBREOFFICE_BIN || '',
  };
}
