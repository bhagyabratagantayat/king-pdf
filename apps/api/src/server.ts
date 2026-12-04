import Fastify, { type FastifyInstance } from 'fastify';
import cookie from '@fastify/cookie';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import multipart from '@fastify/multipart';
import rateLimit from '@fastify/rate-limit';
import { loadPlatformConfig, type PlatformConfig } from '@pdf-platform/configuration/server';
import { getDatabase, type AppDatabase } from './db/client.js';
import { runMigrations } from './db/migrate.js';
import { runSeeds } from './db/seed.js';
import { AuthService } from './modules/auth/authService.js';
import { SecurityAuditService } from './modules/security/securityService.js';
import { JobQueueManager } from './queue/jobManager.js';
import { registerV1Routes } from './routes/v1.js';
import { PrivateStorageVault } from './storage/vault.js';

export interface BuiltApiApp {
  app: FastifyInstance;
  db: AppDatabase;
  vault: PrivateStorageVault;
  queue: JobQueueManager;
  auth: AuthService;
  stopTimers: () => Promise<void>;
}

export async function buildApiServer(customConfig?: PlatformConfig): Promise<BuiltApiApp> {
  const config = customConfig ?? loadPlatformConfig();
  const db = getDatabase(config);
  runMigrations(db);
  runSeeds(db);

  const vault = new PrivateStorageVault(config);
  const security = new SecurityAuditService(db, config);
  const auth = new AuthService(db, config, security);
  const queue = new JobQueueManager(db, config, vault);

  const app = Fastify({
    logger: {
      level: config.nodeEnv === 'test' ? 'error' : 'info',
      redact: ['req.headers.cookie', 'req.headers.authorization'],
    },
    bodyLimit: 10 * 1024 * 1024,
  });

  await app.register(helmet, {
    contentSecurityPolicy: false,
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  });

  await app.register(cors, {
    origin: [config.siteUrl, 'http://localhost:3000', 'http://127.0.0.1:3000'],
    credentials: true,
    methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
  });

  await app.register(cookie);

  await app.register(multipart, {
    limits: {
      fileSize: (config.maxUploadSizeMb + 2) * 1024 * 1024,
      files: 1,
    },
  });

  await app.register(rateLimit, {
    max: Number(process.env.RATE_LIMIT_MAX_PER_MIN || 600),
    timeWindow: '1 minute',
    allowList: (req) => req.url.startsWith('/api/v1/health') || req.url.startsWith('/api/v1/metrics'),
  });

  // Strict Origin/CSRF guard on state-changing cookie-authenticated calls
  app.addHook('onRequest', async (request, reply) => {
    if (['POST', 'PATCH', 'PUT', 'DELETE'].includes(request.method)) {
      const origin = request.headers.origin;
      if (origin) {
        const allowedOrigins = new Set([config.siteUrl, 'http://localhost:3000', 'http://127.0.0.1:3000', 'http://localhost:4000']);
        if (!allowedOrigins.has(origin)) {
          security.recordSecurityEvent({
            eventType: 'CSRF_ORIGIN_MISMATCH',
            severity: 'high',
            ip: request.ip,
            requestPath: request.url,
            details: { origin },
          });
          return reply.code(403).send({ error: 'CSRF_ORIGIN_BLOCKED', message: 'Untrusted request origin' });
        }
      }
    }
  });

  registerV1Routes(app, { db, config, vault, queue, auth, security });

  // Background automated retention sweep timer
  const sweepTimer = setInterval(() => {
    try {
      vault.sweepExpired(db);
    } catch {
      // swallow loop error
    }
  }, config.cleanupSweepIntervalSeconds * 1000);
  sweepTimer.unref();

  return {
    app,
    db,
    vault,
    queue,
    auth,
    stopTimers: async () => {
      clearInterval(sweepTimer);
      await queue.shutdown();
    },
  };
}

async function main() {
  const cfg = loadPlatformConfig();
  const built = await buildApiServer(cfg);
  await built.app.listen({ port: cfg.portApi, host: '0.0.0.0' });
  console.log(`PDF_PLATFORM API listening on http://127.0.0.1:${cfg.portApi}`);
}

if (import.meta.url === `file://${process.argv[1]}` || process.argv[1]?.endsWith('server.ts') || process.argv[1]?.endsWith('server.js')) {
  void main();
}
