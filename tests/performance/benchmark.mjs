/**
 * Measured performance, CWV (LCP/INP/CLS via Chrome CDP), Small/Medium/Large file timings,
 * interrupted-upload retry recovery, and 1/10/25/50 concurrency load benchmarks.
 */
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const API_URL = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://127.0.0.1:4000';
const WEB_URL = process.env.NEXT_PUBLIC_SITE_URL || 'http://127.0.0.1:3000';

function pct(sorted, p) {
  if (!sorted.length) return 0;
  const idx = Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length));
  return sorted[idx];
}

async function benchHttp(name, url, concurrency, totalRequests) {
  const lat = [];
  let errors = 0;
  let idx = 0;
  async function worker() {
    while (idx < totalRequests) {
      idx += 1;
      const t0 = performance.now();
      try {
        const res = await fetch(url);
        await res.arrayBuffer();
        if (!res.ok) errors += 1;
      } catch {
        errors += 1;
      }
      lat.push(performance.now() - t0);
    }
  }
  const tStart = performance.now();
  await Promise.all(Array.from({ length: concurrency }, () => worker()));
  const elapsedMs = performance.now() - tStart;
  lat.sort((a, b) => a - b);
  return {
    name,
    concurrency,
    totalRequests,
    errors,
    rps: Number(((totalRequests / elapsedMs) * 1000).toFixed(2)),
    p50Ms: Number(pct(lat, 50).toFixed(2)),
    p95Ms: Number(pct(lat, 95).toFixed(2)),
    maxMs: Number((lat[lat.length - 1] ?? 0).toFixed(2)),
  };
}

async function measureFileTierJob(label, filePath, toolSlug, options) {
  const buf = fs.readFileSync(filePath);
  const t0 = performance.now();
  const form = new FormData();
  form.append('file', new Blob([buf], { type: 'application/pdf' }), path.basename(filePath));
  const up = await fetch(`${API_URL}/api/v1/uploads?toolSlug=${toolSlug}`, { method: 'POST', body: form });
  const upMs = performance.now() - t0;
  const uJson = await up.json();

  const tj0 = performance.now();
  const jr = await fetch(`${API_URL}/api/v1/jobs`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ toolSlug, fileIds: [uJson.fileId], options }),
  });
  const jJson = await jr.json();
  let dlUrl = '';
  for (let i = 0; i < 60; i++) {
    await new Promise((r) => setTimeout(r, 150));
    const st = await (await fetch(`${API_URL}/api/v1/jobs/${jJson.jobId}`)).json();
    if (st.status === 'completed') {
      dlUrl = st.outputs[0].downloadUrl;
      break;
    }
    if (st.status === 'failed') throw new Error(st.errorMessage);
  }
  const procMs = performance.now() - tj0;

  const td0 = performance.now();
  const dlRes = await fetch(`${API_URL}${dlUrl}`);
  const outBytes = (await dlRes.arrayBuffer()).byteLength;
  const dlMs = performance.now() - td0;
  await fetch(`${API_URL}/api/v1/jobs/${jJson.jobId}/files`, { method: 'DELETE' });

  return {
    tier: label,
    toolSlug,
    inputBytes: buf.length,
    outputBytes: outBytes,
    uploadMs: Number(upMs.toFixed(1)),
    processMs: Number(procMs.toFixed(1)),
    downloadMs: Number(dlMs.toFixed(1)),
  };
}

async function measureWebVitalsAndNetworkProfiles() {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  const out = {};

  try {
    for (const prof of [
      { name: 'broadband', down: 50_000_000 / 8, up: 20_000_000 / 8, lat: 15 },
      { name: '4g_mobile', down: 4_000_000 / 8, up: 1_500_000 / 8, lat: 80 },
      { name: 'slow_3g', down: 400_000 / 8, up: 400_000 / 8, lat: 400 },
    ]) {
      const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true });
      const page = await ctx.newPage();
      const cdp = await ctx.newCDPSession(page);
      await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
      await cdp.send('Network.emulateNetworkConditions', {
        offline: false,
        downloadThroughput: prof.down,
        uploadThroughput: prof.up,
        latency: prof.lat,
      });

      await page.addInitScript(() => {
        window.__lcp = 0;
        window.__cls = 0;
        new PerformanceObserver((list) => {
          const entries = list.getEntries();
          if (entries.length) window.__lcp = entries[entries.length - 1].startTime;
        }).observe({ type: 'largest-contentful-paint', buffered: true });
        new PerformanceObserver((list) => {
          for (const e of list.getEntries()) {
            if (!e.hadRecentInput) window.__cls += e.value;
          }
        }).observe({ type: 'layout-shift', buffered: true });
      });

      const tNav0 = performance.now();
      const resp = await page.goto(`${WEB_URL}/tools/compress-pdf`, { waitUntil: 'load' });
      const loadMs = performance.now() - tNav0;

      // Real user tap/click interaction latency (INP proxy)
      const tClick0 = performance.now();
      await page.getByRole('button', { name: /High/i }).click();
      const inpMs = performance.now() - tClick0;

      await page.waitForTimeout(200);
      const metrics = await page.evaluate(() => ({
        lcpMs: Math.round(window.__lcp || 0),
        cls: Number((window.__cls || 0).toFixed(4)),
      }));

      out[prof.name] = {
        contentEncoding: resp?.headers()['content-encoding'] || 'none',
        fullLoadMs: Math.round(loadMs),
        lcpMs: metrics.lcpMs,
        interactionMs: Math.round(inpMs),
        cls: metrics.cls,
      };
      await ctx.close();
    }

    // Interrupted upload recovery simulation (abort 1st /api/v1/uploads attempt -> verify auto-retry succeeds)
    const retryCtx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const retryPage = await retryCtx.newPage();
    let uploadAttempts = 0;
    await retryPage.route('**/api/v1/uploads*', async (route) => {
      uploadAttempts += 1;
      if (uploadAttempts === 1) {
        return route.abort('internetdisconnected');
      }
      return route.continue();
    });
    await retryPage.goto(`${WEB_URL}/tools/rotate-pdf`, { waitUntil: 'networkidle' });
    await retryPage.getByTestId('tool-file-input').setInputFiles(path.resolve(process.cwd(), 'tests', 'fixtures', 'single_page.pdf'));
    await retryPage.getByText('Verified & Ready').waitFor({ timeout: 15_000 });
    out.interruptedUploadRetry = { attemptsObserved: uploadAttempts, recoveredAutomatically: uploadAttempts >= 2 };
    await retryCtx.close();
  } finally {
    await browser.close();
  }

  return out;
}

async function main() {
  const webVitalsAndNet = await measureWebVitalsAndNetworkProfiles();

  const results = [];
  for (const conc of [1, 10, 25, 50]) {
    results.push(await benchHttp('GET / (web)', `${WEB_URL}/`, conc, Math.max(conc * 2, 20)));
    results.push(await benchHttp('GET /tools/merge-pdf (web)', `${WEB_URL}/tools/merge-pdf`, conc, Math.max(conc * 2, 20)));
    results.push(await benchHttp('GET /api/v1/health (api)', `${API_URL}/api/v1/health`, conc, Math.max(conc * 2, 20)));
  }

  const fileTiers = [
    await measureFileTierJob('small_2kb', path.resolve(process.cwd(), 'tests', 'fixtures', 'single_page.pdf'), 'rotate-pdf', { angle: 90 }),
    await measureFileTierJob('medium_3pages', path.resolve(process.cwd(), 'tests', 'fixtures', 'multi_page_3.pdf'), 'compress-pdf', { level: 'medium' }),
    await measureFileTierJob('large_raster_pdf', path.resolve(process.cwd(), 'tests', 'fixtures', 'heavy_images.pdf'), 'compress-pdf', { level: 'high' }),
  ];

  // 10-concurrent PDF rotate jobs under bounded worker queue
  const pdfBuf = fs.readFileSync(path.resolve(process.cwd(), 'tests', 'fixtures', 'single_page.pdf'));
  const jobLatencies = [];
  let jobErrors = 0;
  await Promise.all(
    Array.from({ length: 10 }, async () => {
      const t0 = performance.now();
      try {
        const form = new FormData();
        form.append('file', new Blob([pdfBuf], { type: 'application/pdf' }), 'bench.pdf');
        const up = await fetch(`${API_URL}/api/v1/uploads?toolSlug=rotate-pdf`, { method: 'POST', body: form });
        const uJson = await up.json();
        const jr = await fetch(`${API_URL}/api/v1/jobs`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ toolSlug: 'rotate-pdf', fileIds: [uJson.fileId], options: { angle: 90 } }),
        });
        const jJson = await jr.json();
        for (let i = 0; i < 60; i++) {
          await new Promise((r) => setTimeout(r, 150));
          const st = await (await fetch(`${API_URL}/api/v1/jobs/${jJson.jobId}`)).json();
          if (st.status === 'completed') break;
          if (st.status === 'failed') {
            jobErrors += 1;
            break;
          }
        }
      } catch {
        jobErrors += 1;
      }
      jobLatencies.push(performance.now() - t0);
    })
  );
  jobLatencies.sort((a, b) => a - b);

  const healthFinal = await (await fetch(`${API_URL}/api/v1/health`)).json();

  const report = {
    timestamp: new Date().toISOString(),
    httpBenchmarks: results,
    fileTierProcessing: fileTiers,
    tenConcurrentPdfRotateJobs: {
      errors: jobErrors,
      p50Ms: Number(pct(jobLatencies, 50).toFixed(2)),
      p95Ms: Number(pct(jobLatencies, 95).toFixed(2)),
      maxMs: Number((jobLatencies[jobLatencies.length - 1] ?? 0).toFixed(2)),
    },
    webVitalsAndNetworkProfiles: webVitalsAndNet,
    apiHealthAfterLoad: healthFinal,
  };
  console.log(JSON.stringify(report, null, 2));
}

void main();
