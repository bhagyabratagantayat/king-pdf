import { chromium } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { TOOL_CATALOGUE, BLOG_POSTS } from '../../packages/shared/dist/index.js';

const baseUrl = (process.argv[2] || 'https://kingpdf--preview-seo-3v0oqdcl.web.app').replace(/\/+$/, '');
const FIXTURES = path.resolve(process.cwd(), 'tests', 'fixtures');

function assert(cond, msg) {
  if (!cond) throw new Error(`ASSERTION FAILED: ${msg}`);
}

async function main() {
  console.log(`=== VERIFYING LIVE FIREBASE SITE: ${baseUrl} ===`);

  // 1. Verify robots.txt, sitemap.xml, 301 redirects, noindex headers, and 404
  const robotsRes = await fetch(`${baseUrl}/robots.txt`);
  assert(robotsRes.status === 200, `robots.txt status ${robotsRes.status}`);
  const robotsTxt = await robotsRes.text();
  assert(robotsTxt.includes('Disallow: /admin'), 'robots.txt must disallow /admin');
  assert(robotsTxt.includes('Sitemap: https://kingpdf.web.app/sitemap.xml'), 'robots.txt sitemap missing');

  const sitemapRes = await fetch(`${baseUrl}/sitemap.xml`);
  assert(sitemapRes.status === 200, `sitemap.xml status ${sitemapRes.status}`);
  const sitemapXml = await sitemapRes.text();
  for (const t of TOOL_CATALOGUE) {
    assert(sitemapXml.includes(`/tools/${t.slug}</loc>`), `sitemap.xml missing tool ${t.slug}`);
  }
  assert(!sitemapXml.includes('/admin'), 'sitemap.xml leaked /admin');
  assert(!sitemapXml.includes('/account'), 'sitemap.xml leaked /account');

  const redirectsToCheck = [
    ['/merge-pdf', '/tools/merge-pdf'],
    ['/split-pdf', '/tools/split-pdf'],
    ['/compress-pdf', '/tools/compress-pdf'],
    ['/pdf-to-word', '/tools/pdf-to-word'],
    ['/tools/remove-pages', '/tools/remove-pdf-pages'],
    ['/tools/extract-pages', '/tools/extract-pdf-pages'],
    ['/tools/ai-summarizer', '/tools/ai-pdf-summarizer'],
  ];
  for (const [src, dst] of redirectsToCheck) {
    const r = await fetch(`${baseUrl}${src}`, { redirect: 'manual' });
    assert(r.status === 301, `Redirect ${src} returned ${r.status} instead of 301`);
    const loc = r.headers.get('location') || '';
    assert(loc.endsWith(dst), `Redirect ${src} pointed to "${loc}", expected "${dst}"`);
  }

  for (const noindexRoute of ['/admin', '/account', '/login', '/register']) {
    const r = await fetch(`${baseUrl}${noindexRoute}`);
    assert(r.status === 200, `Utility route ${noindexRoute} returned ${r.status}`);
    const xRobots = r.headers.get('x-robots-tag') || '';
    assert(xRobots.includes('noindex'), `${noindexRoute} missing X-Robots-Tag: noindex (got "${xRobots}")`);
  }

  const res404 = await fetch(`${baseUrl}/non-existent-route-kingpdf-check`);
  assert(res404.status === 404, `404 route returned status ${res404.status}`);

  // 2. Launch Playwright Chromium to inspect ALL 48 indexable pages (titles, meta, canonicals, JSON-LD, links, console errors)
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, acceptDownloads: true });
  const page = await ctx.newPage();

  const consoleErrors = [];
  const failedRequests = [];
  page.on('console', (m) => {
    if (m.type() === 'error') consoleErrors.push(`${page.url()} -> ${m.text()}`);
  });
  page.on('pageerror', (e) => consoleErrors.push(`${page.url()} -> PAGEERROR: ${e.message}`));
  page.on('requestfailed', (req) => {
    const errText = req.failure()?.errorText || '';
    if (req.url().startsWith(baseUrl) && !errText.includes('ERR_ABORTED')) {
      failedRequests.push(`${req.url()} (${errText})`);
    }
  });
  page.on('response', (res) => {
    if (res.url().startsWith(baseUrl) && res.status() >= 400) {
      failedRequests.push(`HTTP ${res.status()} on ${res.url()}`);
    }
  });

  const indexableRoutes = [
    '/',
    '/tools',
    '/features',
    '/how-it-works',
    '/faq',
    '/about',
    '/contact',
    '/security',
    '/privacy',
    '/terms',
    '/blog',
    ...BLOG_POSTS.map((p) => `/blog/${p.slug}`),
    ...TOOL_CATALOGUE.map((t) => `/tools/${t.slug}`),
  ];

  const titles = new Map();
  const descs = new Map();
  const discoveredInternalLinks = new Set();

  for (const route of indexableRoutes) {
    let res = null;
    try {
      res = await page.goto(`${baseUrl}${route}`, { waitUntil: 'domcontentloaded', timeout: 60_000 });
    } catch {
      res = await page.goto(`${baseUrl}${route}`, { waitUntil: 'domcontentloaded', timeout: 60_000 });
    }
    assert(res && res.status() === 200, `Route ${route} returned status ${res?.status()}`);
    const seo = await page.evaluate(() => {
      const title = document.title.trim();
      const desc = document.querySelector('meta[name="description"]')?.getAttribute('content')?.trim() || '';
      const canonical = document.querySelector('link[rel="canonical"]')?.getAttribute('href')?.trim() || '';
      const h1Count = document.querySelectorAll('h1').length;
      const ldRaw = Array.from(document.querySelectorAll('script[type="application/ld+json"]')).map((s) => s.textContent || '');
      const links = Array.from(document.querySelectorAll('a[href^="/"]')).map((a) => {
        const href = a.getAttribute('href') || '';
        return href.split('#')[0] || '/';
      });
      return { title, desc, canonical, h1Count, ldRaw, links };
    });

    assert(seo.title.length >= 10, `Missing/short title on ${route}: "${seo.title}"`);
    assert(seo.desc.length >= 25, `Missing/short meta description on ${route}: "${seo.desc}"`);
    assert(seo.h1Count === 1, `Expected 1 H1 on ${route}, got ${seo.h1Count}`);
    const expectedCanonicalPath = route === '/' ? '' : route;
    assert(
      seo.canonical === `https://kingpdf.web.app${expectedCanonicalPath}` || seo.canonical === `https://kingpdf.web.app/`,
      `Unexpected canonical on ${route}: "${seo.canonical}"`
    );
    assert(!titles.has(seo.title), `Duplicate title "${seo.title}" on ${route} & ${titles.get(seo.title)}`);
    titles.set(seo.title, route);
    assert(!descs.has(seo.desc), `Duplicate description on ${route} & ${descs.get(seo.desc)}`);
    descs.set(seo.desc, route);

    for (const rawJson of seo.ldRaw) {
      JSON.parse(rawJson); // must parse cleanly
    }
    seo.links.forEach((l) => discoveredInternalLinks.add(l));
  }

  // Verify direct browser reload works on deep URL without 404
  await page.goto(`${baseUrl}/tools/compress-pdf`, { waitUntil: 'networkidle' });
  const reloadRes = await page.reload({ waitUntil: 'domcontentloaded' });
  assert(reloadRes && reloadRes.status() === 200, 'Direct refresh on /tools/compress-pdf failed');

  // Verify zero broken internal links found across all pages
  const brokenLinks = [];
  for (const href of discoveredInternalLinks) {
    if (!href || href.startsWith('/download')) continue;
    const r = await fetch(`${baseUrl}${href}`);
    if (r.status >= 400) brokenLinks.push(`${href} -> ${r.status}`);
  }
  assert(brokenLinks.length === 0, `Broken internal links found: ${brokenLinks.join(', ')}`);

  // 3. Test mobile responsiveness (375x812) & browser-local PDF tool execution on live Firebase static preview
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto(`${baseUrl}/`, { waitUntil: 'networkidle' });
  const homeMobOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  assert(!homeMobOverflow, 'Mobile 375px overflow on homepage');

  const browserToolChecks = [
    ['merge-pdf', [path.join(FIXTURES, 'single_page.pdf'), path.join(FIXTURES, 'multi_page_3.pdf')], '%PDF-'],
    ['split-pdf', [path.join(FIXTURES, 'multi_page_3.pdf')], 'PK'],
    ['jpg-to-pdf', [path.join(FIXTURES, 'sample_photo.jpg')], '%PDF-'],
    ['png-to-pdf', [path.join(FIXTURES, 'sample_badge.png')], '%PDF-'],
    ['compress-pdf', [path.join(FIXTURES, 'heavy_images.pdf')], '%PDF-'],
    ['rotate-pdf', [path.join(FIXTURES, 'single_page.pdf')], '%PDF-'],
    ['pdf-to-jpg', [path.join(FIXTURES, 'multi_page_3.pdf')], 'PK'],
    ['pdf-to-markdown', [path.join(FIXTURES, 'table_invoice.pdf')], 'Quarterly Financial'],
    ['ai-pdf-summarizer', [path.join(FIXTURES, 'single_page.pdf')], 'PDF Summary Report'],
  ];

  await page.setViewportSize({ width: 1280, height: 800 });
  const executedTools = [];
  for (const [slug, files, expectedPrefix] of browserToolChecks) {
    await page.goto(`${baseUrl}/tools/${slug}`, { waitUntil: 'networkidle' });
    await page.locator('[data-testid="tool-file-input"]').setInputFiles(files);
    await page.getByText('Verified & Ready').first().waitFor({ state: 'visible', timeout: 20_000 });
    if (slug === 'compress-pdf') {
      await page.getByRole('button', { name: 'Aim <= 100 KB' }).click();
    }
    await page.locator('[data-testid="run-tool-button"]').click();
    await page.locator('[data-testid="job-completed-panel"]').waitFor({ state: 'visible', timeout: 30_000 });
    const dlPromise = page.waitForEvent('download');
    await page.locator('[data-testid="download-output-link"]').first().click();
    const dl = await dlPromise;
    const saved = await dl.path();
    const bytes = fs.readFileSync(saved);
    assert(bytes.subarray(0, 80).toString('latin1').includes(expectedPrefix), `Output signature mismatch on ${slug}`);
    executedTools.push({ slug, bytes: bytes.length });
  }

  // Verify server-only page (/tools/ocr-pdf) shows honest Server Backend notice without crashing or console errors
  await page.goto(`${baseUrl}/tools/ocr-pdf`, { waitUntil: 'networkidle' });
  await page.getByText('Server Backend Connection Required').waitFor({ state: 'visible', timeout: 10_000 });

  await browser.close();

  assert(consoleErrors.length === 0, `Console errors detected: ${consoleErrors.join(' | ')}`);
  assert(failedRequests.length === 0, `Failed requests detected: ${failedRequests.join(' | ')}`);

  console.log(
    JSON.stringify(
      {
        verifiedUrl: baseUrl,
        indexablePagesChecked: indexableRoutes.length,
        uniqueTitlesCount: titles.size,
        uniqueDescriptionsCount: descs.size,
        internalLinksChecked: discoveredInternalLinks.size,
        brokenLinks: brokenLinks.length,
        redirectsChecked: redirectsToCheck.length,
        browserExecutedTools: executedTools,
        consoleErrors: consoleErrors.length,
        failedRequests: failedRequests.length,
      },
      null,
      2
    )
  );
  console.log('FIREBASE LIVE SITE VERIFICATION PASSED.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
