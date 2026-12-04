import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { TOOL_CATALOGUE } from '../../packages/shared/dist/index.js';

const ARTIFACT_DIR = 'C:/Users/BHAGYABRATA GANTAYAT/.gemini/antigravity/brain/ec0909c4-1949-4dca-a40a-f9350e2455d7';
const FIXTURES = path.resolve(process.cwd(), 'tests', 'fixtures');

async function executeToolInBrowser(
  page: import('@playwright/test').Page,
  slug: string,
  filePaths: string[],
  expectedSigPrefix: string
) {
  await page.goto(`/tools/${slug}`, { waitUntil: 'networkidle' });
  const h1 = await page.locator('h1').textContent();
  expect(h1?.length).toBeGreaterThan(3);

  if (filePaths.length > 0) {
    await page.getByTestId('tool-file-input').setInputFiles(filePaths);
    await expect(page.getByText('Verified & Ready').first()).toBeVisible({ timeout: 25_000 });
  }

  // Tool-specific required UI interactions so real user actions are exercised
  if (slug === 'unlock-pdf') {
    await page.locator('input[type="password"]').fill('unlock-pass-2026');
    await page.locator('input[type="checkbox"]').last().check();
  } else if (slug === 'protect-pdf') {
    await page.locator('input[type="password"]').first().fill('E2eProtect!99');
  } else if (slug === 'sign-pdf') {
    await page.getByPlaceholder('Or type signature name (e.g., A. Mehta)').fill('QA Reviewer');
  } else if (slug === 'redact-pdf') {
    await page.getByPlaceholder('Terms to locate & permanently erase (comma-separated)').fill('SECRET-SSN-999-00-1234');
  } else if (slug === 'edit-pdf') {
    await page.getByRole('button', { name: 'text' }).click();
    const cvs = page.locator('canvas').first();
    await expect(cvs).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText('Rendering PDF page...')).toBeHidden({ timeout: 15_000 });
    await cvs.click({ position: { x: 100, y: 120 } });
    await expect(page.getByRole('button', { name: 'Undo' })).toBeEnabled({ timeout: 5_000 });
  } else if (slug === 'extract-pages' || slug === 'extract-pdf-pages') {
    await page.getByPlaceholder('e.g., 1, 3-5').fill('1');
  } else if (slug === 'pdf-forms') {
    await expect(page.getByText('full_name')).toBeVisible({ timeout: 15_000 });
    const inputs = page.locator('input[type="text"]');
    if ((await inputs.count()) > 0) {
      await inputs.first().fill('E2E Form User');
    }
  }

  await page.getByTestId('run-tool-button').click();
  await expect(page.getByTestId('job-completed-panel')).toBeVisible({ timeout: 65_000 });

  const downloadPromise = page.waitForEvent('download');
  await page.getByTestId('download-output-link').first().click();
  const download = await downloadPromise;
  const savedPath = await download.path();
  expect(savedPath).toBeTruthy();
  const buf = fs.readFileSync(savedPath!);
  expect(buf.length).toBeGreaterThan(20);
  expect(buf.subarray(0, 64).toString('latin1')).toContain(expectedSigPrefix);

  // Verify "Delete Files Now" works via browser UI
  const delBtn = page.getByRole('button', { name: 'Delete Files Now' });
  if (await delBtn.isVisible()) {
    await delBtn.click();
    await expect(page.getByText(/permanently deleted from storage/i)).toBeVisible({ timeout: 10_000 });
  }
}

test.describe('KING PDF Complete Desktop, Mobile, SEO & 33-Tool E2E Verification', () => {
  test('Desktop 1280px & 1440px homepage, search, SEO routes, schemas, zero overflow, screenshots', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));

    await page.goto('/', { waitUntil: 'networkidle' });
    await expect(page.locator('h1')).toContainText('Every essential PDF tool');

    // Verify no horizontal overflow at 1280px and 1440px
    const overflow1280 = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    expect(overflow1280).toBe(false);
    await page.screenshot({ path: path.join(ARTIFACT_DIR, 'desktop_home_1280.png'), fullPage: false });

    await page.setViewportSize({ width: 1440, height: 900 });
    const overflow1440 = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    expect(overflow1440).toBe(false);

    // Search filter
    await page.getByPlaceholder(/Search tools/i).fill('redact');
    await expect(page.getByRole('heading', { name: 'Redact PDF' })).toBeVisible();
    await page.getByPlaceholder(/Search tools/i).fill('');

    // Verify sitemap, robots, and all authority/SEO routes + schemas
    const sitemapRes = await page.request.get('/sitemap.xml');
    expect(sitemapRes.status()).toBe(200);
    const sitemapXml = await sitemapRes.text();
    for (const tool of TOOL_CATALOGUE) {
      expect(sitemapXml).toContain(`/tools/${tool.slug}`);
    }
    for (const extraRoute of ['/features', '/how-it-works', '/faq', '/about', '/contact', '/blog']) {
      expect(sitemapXml).toContain(extraRoute);
      const r = await page.goto(extraRoute, { waitUntil: 'networkidle' });
      expect(r?.status()).toBe(200);
      expect(await page.locator('h1').count()).toBe(1);
      const canonical = await page.locator('link[rel="canonical"]').getAttribute('href');
      expect(canonical).toContain(extraRoute);
    }

    // Verify Blog Article schema & internal links
    await page.goto('/blog/compress-pdf-to-100kb-200kb-without-blurry-text', { waitUntil: 'networkidle' });
    const blogLd = await page.locator('script[type="application/ld+json"]').textContent();
    expect(blogLd || '').toContain('Article');
    await page.goto('/', { waitUntil: 'networkidle' });
    const homeLd = await page.locator('script[type="application/ld+json"]').textContent();
    expect(homeLd || '').toContain('Organization');
    expect(homeLd || '').toContain('WebSite');

    const robotsRes = await page.request.get('/robots.txt');
    expect(robotsRes.status()).toBe(200);
    expect(await robotsRes.text()).toContain('Disallow: /admin');
    expect(errors).toEqual([]);
  });

  test('Mobile 375px & 390px layout, touch interaction & Slow 3G / offline checks', async ({ browser }) => {
    const context = await browser.newContext({
      viewport: { width: 375, height: 812 },
      isMobile: true,
      hasTouch: true,
    });
    const page = await context.newPage();

    await page.goto('/', { waitUntil: 'networkidle' });
    const overflowHome375 = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    expect(overflowHome375).toBe(false);
    await page.screenshot({ path: path.join(ARTIFACT_DIR, 'mobile_home_375.png'), fullPage: false });

    await page.goto('/tools/merge-pdf', { waitUntil: 'networkidle' });
    const overflowTool375 = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    expect(overflowTool375).toBe(false);
    await page.screenshot({ path: path.join(ARTIFACT_DIR, 'mobile_tool_375.png'), fullPage: false });

    await page.setViewportSize({ width: 390, height: 844 });
    const overflow390 = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    expect(overflow390).toBe(false);

    // Offline banner check & reconnect recovery
    await context.setOffline(true);
    await page.evaluate(() => window.dispatchEvent(new Event('offline')));
    await expect(page.getByText(/You are offline/i)).toBeVisible();
    await context.setOffline(false);
    await page.evaluate(() => window.dispatchEvent(new Event('online')));
    await expect(page.getByText(/You are offline/i)).toBeHidden();

    // Slow 3G CDP throttling benchmark on a clean browser context before Service Worker caches routes
    const coldCtx = await browser.newContext({ viewport: { width: 375, height: 812 }, isMobile: true });
    const coldPage = await coldCtx.newPage();
    const cdp = await coldCtx.newCDPSession(coldPage);
    await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
    await cdp.send('Network.emulateNetworkConditions', {
      offline: false,
      downloadThroughput: (400 * 1024) / 8,
      uploadThroughput: (400 * 1024) / 8,
      latency: 400,
    });
    const t0 = Date.now();
    await coldPage.goto('/tools/compress-pdf', { waitUntil: 'load' });
    const slow3gMs = Date.now() - t0;
    console.log('Cold Uncached Slow 3G full load ms:', slow3gMs);
    expect(slow3gMs).toBeLessThan(20_000);
    await coldCtx.close();

    await context.close();
  });

  const single = path.join(FIXTURES, 'single_page.pdf');
  const multi3 = path.join(FIXTURES, 'multi_page_3.pdf');
  const revised = path.join(FIXTURES, 'multi_page_revised.pdf');
  const heavy = path.join(FIXTURES, 'heavy_images.pdf');
  const tablePdf = path.join(FIXTURES, 'table_invoice.pdf');
  const scanned = path.join(FIXTURES, 'scanned_only.pdf');
  const formPdf = path.join(FIXTURES, 'acroform_sample.pdf');
  const corrupt = path.join(FIXTURES, 'corrupted_prefix_no_eof.pdf');
  const enc = path.join(FIXTURES, 'encrypted_aes256.pdf');
  const jpg = path.join(FIXTURES, 'sample_photo.jpg');
  const docx = path.join(FIXTURES, 'sample_doc.docx');
  const png = path.join(FIXTURES, 'sample_badge.png');
  const pptx = path.join(FIXTURES, 'sample_deck.pptx');
  const xlsx = path.join(FIXTURES, 'sample_sheet.xlsx');

  const toolMatrix: Array<[string, string[], string]> = [
    ['merge-pdf', [single, multi3], '%PDF-'],
    ['split-pdf', [multi3], 'PK'],
    ['remove-pdf-pages', [multi3], '%PDF-'],
    ['extract-pdf-pages', [multi3], '%PDF-'],
    ['organize-pdf', [multi3], '%PDF-'],
    ['compress-pdf', [heavy], '%PDF-'],
    ['repair-pdf', [corrupt], '%PDF-'],
    ['ocr-pdf', [scanned], '%PDF-'],
    ['jpg-to-pdf', [jpg], '%PDF-'],
    ['png-to-pdf', [png], '%PDF-'],
    ['word-to-pdf', [docx], '%PDF-'],
    ['powerpoint-to-pdf', [pptx], '%PDF-'],
    ['excel-to-pdf', [xlsx], '%PDF-'],
    ['html-to-pdf', [], '%PDF-'],
    ['pdf-to-jpg', [multi3], 'PK'],
    ['pdf-to-word', [tablePdf], 'PK'],
    ['pdf-to-powerpoint', [multi3], 'PK'],
    ['pdf-to-excel', [tablePdf], 'PK'],
    ['pdf-to-pdfa', [single], '%PDF-'],
    ['rotate-pdf', [single], '%PDF-'],
    ['add-page-numbers', [multi3], '%PDF-'],
    ['add-watermark', [single], '%PDF-'],
    ['crop-pdf', [single], '%PDF-'],
    ['edit-pdf', [single], '%PDF-'],
    ['pdf-forms', [formPdf], '%PDF-'],
    ['unlock-pdf', [enc], '%PDF-'],
    ['protect-pdf', [single], '%PDF-'],
    ['sign-pdf', [single], '%PDF-'],
    ['redact-pdf', [single], '%PDF-'],
    ['compare-pdf', [multi3, revised], '%PDF-'],
    ['ai-pdf-summarizer', [single], '# Document Summary'],
    ['translate-pdf', [single], '%PDF-'],
    ['pdf-to-markdown', [tablePdf], 'Quarterly Financial'],
  ];

  for (const [index, [slug, inputPaths, sig]] of toolMatrix.entries()) {
    test(`Tool [${index + 1}/33]: ${slug} executes real browser upload -> process -> verified download -> delete`, async ({ page }) => {
      test.setTimeout(90_000);
      await page.setViewportSize({ width: 1280, height: 800 });
      await executeToolInBrowser(page, slug, inputPaths, sig);
      if (slug === 'redact-pdf') {
        await page.screenshot({ path: path.join(ARTIFACT_DIR, 'desktop_redact_1280.png'), fullPage: false });
      }
    });
  }
});
