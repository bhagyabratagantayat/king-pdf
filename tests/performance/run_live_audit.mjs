import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

async function waitForHttp(url, timeoutMs = 30000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const r = await fetch(url);
      if (r.ok) return true;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 400));
  }
  throw new Error(`Timed out waiting for ${url}`);
}

function runSubcommand(cmd, args, env, useShell = false) {
  return new Promise((resolve) => {
    const p = spawn(cmd, args, { stdio: 'inherit', shell: useShell, env });
    p.on('close', (code) => resolve(code ?? 1));
  });
}

async function main() {
  const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'pdf-plat-live-'));
  const env = {
    ...process.env,
    NODE_ENV: 'production',
    PORT_API: '4000',
    PORT_WEB: '3000',
    NEXT_PUBLIC_API_BASE_URL: 'http://127.0.0.1:4000',
    NEXT_PUBLIC_SITE_URL: 'http://127.0.0.1:3000',
    SQLITE_DB_PATH: path.join(tempRoot, 'db', 'live.sqlite'),
    STORAGE_ROOT: path.join(tempRoot, 'private'),
    TEMP_WORK_ROOT: path.join(tempRoot, 'tmp'),
    DEFAULT_RETENTION_MINUTES: '120',
  };

  console.log('Starting Fastify API (4000) and Next.js Web (3000)...');
  const apiProc = spawn(process.execPath, ['apps/api/dist/server.js'], { stdio: 'pipe', env });
  const webProc = spawn(
    process.platform === 'win32' ? 'npm.cmd' : 'npm',
    ['run', 'start', '--workspace=@pdf-platform/web'],
    { stdio: 'pipe', env, shell: process.platform === 'win32' }
  );

  apiProc.stderr.on('data', (d) => process.stderr.write(`[API-ERR] ${d}`));
  webProc.stderr.on('data', (d) => process.stderr.write(`[WEB-ERR] ${d}`));

  try {
    await waitForHttp('http://127.0.0.1:4000/api/v1/health', 30000);
    await waitForHttp('http://127.0.0.1:3000/', 30000);
    const skipE2e = process.argv.includes('--bench-only');
    if (!skipE2e) {
      console.log('Both servers online cleanly. Running Playwright E2E + Edge + A11y...');
      const e2eCode = await runSubcommand(
        process.platform === 'win32' ? 'npx.cmd' : 'npx',
        ['playwright', 'test'],
        env,
        process.platform === 'win32'
      );
      if (e2eCode !== 0) {
        throw new Error(`Playwright E2E failed with code ${e2eCode}`);
      }
    }

    console.log('Running Load & Latency Benchmarks...');
    const benchCode = await runSubcommand(process.execPath, ['tests/performance/benchmark.mjs'], env, false);
    if (benchCode !== 0) {
      throw new Error(`Benchmark failed with code ${benchCode}`);
    }
    console.log('ALL LIVE E2E & BENCHMARK CHECKS PASSED.');
  } finally {
    console.log('Stopping temporary API & Web servers...');
    try {
      if (process.platform === 'win32' && apiProc.pid) {
        spawn('taskkill', ['/PID', String(apiProc.pid), '/T', '/F'], { stdio: 'ignore' });
      } else {
        apiProc.kill('SIGTERM');
      }
    } catch {}
    try {
      if (process.platform === 'win32' && webProc.pid) {
        spawn('taskkill', ['/PID', String(webProc.pid), '/T', '/F'], { stdio: 'ignore' });
      } else {
        webProc.kill('SIGTERM');
      }
    } catch {}
    await new Promise((r) => setTimeout(r, 1500));
    fs.rmSync(tempRoot, { recursive: true, force: true, maxRetries: 6, retryDelay: 350 });
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
