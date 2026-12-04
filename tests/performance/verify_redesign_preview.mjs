import { chromium } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const baseUrl = (process.argv[2] || 'http://127.0.0.1:3000').replace(/\/+$/, '');
const ARTIFACT_DIR = 'C:/Users/BHAGYABRATA GANTAYAT/.gemini/antigravity/brain/ec0909c4-1949-4dca-a40a-f9350e2455d7';
const FIXTURES = path.resolve(process.cwd(), 'tests', 'fixtures');

function assert(cond, msg) {
  if (!cond) throw new Error(`ASSERTION FAILED: ${msg}`);
}

async function dismissConsentIfOpen(page) {
  const btn = page.locator('[data-testid="consent-accept-btn"]');
  if (await btn.isVisible().catch(() => false)) {
    await btn.click();
    await page.waitForSelector('[data-testid="analytics-consent-banner"]', { state: 'detached', timeout: 5000 }).catch(() => {});
  }
}

async function main() {
  console.log(`=== VERIFYING REDESIGN, LOGO, RESPONSIVE UI & SCREENSHOTS ON: ${baseUrl} ===`);
  const browser = await chromium.launch({ channel: 'chrome', headless: true });

  // 1. Verify Favicons, PWA Icons, Manifest & OG Image return HTTP 200 cleanly
  const assetCtx = await browser.newContext();
  for (const assetPath of [
    '/favicon.ico',
    '/favicon-16x16.png',
    '/favicon-32x32.png',
    '/apple-touch-icon.png',
    '/icon-192x192.png',
    '/icon-512x512.png',
    '/og-image.png',
    '/manifest.webmanifest',
    '/brand/king-pdf-logo-sm.webp',
    '/brand/king-pdf-logo.webp',
    '/brand/king-pdf-logo.png',
    '/brand/king-pdf-icon.webp',
    '/google016b4e41a0b2493a.html',
    '/sitemap.xml',
    '/robots.txt',
  ]) {
    const r = await assetCtx.request.get(`${baseUrl}${assetPath}`, { maxRedirects: 0 });
    assert(r.status() === 200, `Asset ${assetPath} returned HTTP ${r.status()}`);
  }
  await assetCtx.close();

  // 2. Desktop Verification (1440px, 1280px, 1024px) & Desktop Screenshots
  const desktopCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const dPage = await desktopCtx.newPage();
  const dErrors = [];
  dPage.on('pageerror', (e) => dErrors.push(e.message));
  dPage.on('console', (m) => { if (m.type() === 'error') dErrors.push(m.text()); });

  await dPage.goto(`${baseUrl}/`, { waitUntil: 'networkidle' });
  await dismissConsentIfOpen(dPage);

  // Check metadata icons, manifest, og:image, and unstretched logo
  const metaCheck = await dPage.evaluate(() => {
    const iconHrefs = Array.from(document.querySelectorAll('link[rel*="icon"]')).map((l) => l.getAttribute('href'));
    const ogImg = document.querySelector('meta[property="og:image"]')?.getAttribute('content') || '';
    const twImg = document.querySelector('meta[name="twitter:image"]')?.getAttribute('content') || '';
    const logoImg = Array.from(document.querySelectorAll('header img[alt="King PDF - Online PDF Tools Platform"]')).find((el) => el.getBoundingClientRect().width > 0);
    const rect = logoImg?.getBoundingClientRect();
    const natRatio = logoImg && logoImg.naturalHeight ? logoImg.naturalWidth / logoImg.naturalHeight : 0;
    const renRatio = rect && rect.height ? rect.width / rect.height : 0;
    return {
      h1: document.querySelector('h1')?.textContent?.trim(),
      iconHrefs,
      ogImg,
      twImg,
      logoLoaded: Boolean(logoImg && logoImg.complete && logoImg.naturalWidth > 0),
      ratioDiff: Math.abs(natRatio - renRatio),
      overflow1440: document.documentElement.scrollWidth > window.innerWidth,
    };
  });
  assert(metaCheck.h1 === 'Every PDF Tool You Need. All in One Place.', `Unexpected H1: ${metaCheck.h1}`);
  assert(metaCheck.iconHrefs.some((h) => h && h.includes('favicon')), `Missing favicon links: ${JSON.stringify(metaCheck.iconHrefs)}`);
  assert(metaCheck.ogImg.includes('og-image.png'), `Missing og:image: ${metaCheck.ogImg}`);
  assert(metaCheck.twImg.includes('og-image.png'), `Missing twitter:image: ${metaCheck.twImg}`);
  assert(metaCheck.logoLoaded && metaCheck.ratioDiff < 0.08, `Desktop header logo issue: ${JSON.stringify(metaCheck)}`);
  assert(!metaCheck.overflow1440, 'Horizontal overflow on 1440px');

  await dPage.screenshot({ path: path.join(ARTIFACT_DIR, 'redesign_desktop_home_1440.png'), fullPage: false });

  // 1280px check & screenshot
  await dPage.setViewportSize({ width: 1280, height: 800 });
  const navCheck1280 = await dPage.evaluate(() => {
    const items = Array.from(document.querySelectorAll('header nav > a, header nav button'));
    const tops = items.map((el) => Math.round(el.getBoundingClientRect().top));
    return {
      overflow1280: document.documentElement.scrollWidth > window.innerWidth,
      uniqueTopCount: new Set(tops).size,
    };
  });
  assert(!navCheck1280.overflow1280, 'Horizontal overflow on 1280px');
  assert(navCheck1280.uniqueTopCount === 1, `Desktop nav wrapped onto multiple rows at 1280px: ${JSON.stringify(navCheck1280)}`);
  await dPage.screenshot({ path: path.join(ARTIFACT_DIR, 'redesign_desktop_home_1280.png'), fullPage: false });

  // 1024px check
  await dPage.setViewportSize({ width: 1024, height: 768 });
  const overflow1024 = await dPage.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  assert(!overflow1024, 'Horizontal overflow on 1024px');

  // Test Convert PDF dropdown & All PDF Tools mega menu at 1280px
  await dPage.setViewportSize({ width: 1280, height: 800 });
  await dPage.click('[data-testid="desktop-convert-trigger"]');
  await dPage.waitForSelector('[data-testid="desktop-convert-menu"]', { timeout: 5000 });
  await dPage.click('[data-testid="desktop-mega-trigger"]');
  await dPage.waitForSelector('[data-testid="desktop-mega-menu"]', { timeout: 5000 });
  await dPage.screenshot({ path: path.join(ARTIFACT_DIR, 'redesign_desktop_megamenu.png'), fullPage: false });
  await dPage.keyboard.press('Escape');
  await dPage.waitForSelector('[data-testid="desktop-mega-menu"]', { state: 'detached', timeout: 5000 });

  // Desktop Footer screenshot
  await dPage.locator('footer').scrollIntoViewIfNeeded();
  await dPage.waitForTimeout(200);
  const footerLogoOk = await dPage.evaluate(() => {
    const img = Array.from(document.querySelectorAll('footer img')).find((el) => el.getBoundingClientRect().width > 0);
    return Boolean(img && img.complete && img.naturalWidth > 0);
  });
  assert(footerLogoOk, 'Footer KING PDF logo failed to load');
  await dPage.screenshot({ path: path.join(ARTIFACT_DIR, 'redesign_desktop_footer.png'), fullPage: false });

  // Desktop Individual Tool Page (/tools/merge-pdf)
  await dPage.goto(`${baseUrl}/tools/merge-pdf`, { waitUntil: 'networkidle' });
  await dismissConsentIfOpen(dPage);
  await dPage.screenshot({ path: path.join(ARTIFACT_DIR, 'redesign_desktop_tool_page.png'), fullPage: false });

  // Verify Login & Register Pages render KING PDF logo cleanly
  for (const authPath of ['/login', '/register']) {
    await dPage.goto(`${baseUrl}${authPath}`, { waitUntil: 'networkidle' });
    const ok = await dPage.evaluate(() => {
      const img = Array.from(document.querySelectorAll('main img')).find((el) => el.getBoundingClientRect().width > 0);
      return Boolean(img && img.complete && img.naturalWidth > 0);
    });
    assert(ok, `Logo missing on ${authPath}`);
  }
  await desktopCtx.close();

  // 3. Mobile Verification (320px, 360px, 375px, 390px, 414px, 768px) & Mobile Screenshots
  const mobCtx = await browser.newContext({ viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true });
  const mPage = await mobCtx.newPage();
  const mErrors = [];
  mPage.on('pageerror', (e) => mErrors.push(e.message));
  mPage.on('console', (m) => { if (m.type() === 'error') mErrors.push(m.text()); });

  for (const w of [320, 360, 375, 390, 414, 768]) {
    await mPage.setViewportSize({ width: w, height: w >= 768 ? 1024 : 812 });
    await mPage.goto(`${baseUrl}/`, { waitUntil: 'networkidle' });
    await dismissConsentIfOpen(mPage);
    const ox = await mPage.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    assert(!ox, `Horizontal overflow on homepage at ${w}px`);
    if (w === 360) await mPage.screenshot({ path: path.join(ARTIFACT_DIR, 'redesign_mobile_home_360.png'), fullPage: false });
    if (w === 375) await mPage.screenshot({ path: path.join(ARTIFACT_DIR, 'redesign_mobile_home_375.png'), fullPage: false });
  }

  // Mobile Hamburger Menu & Accordion + Scroll Lock + Android Back navigation at 375px
  await mPage.setViewportSize({ width: 375, height: 812 });
  await mPage.goto(`${baseUrl}/`, { waitUntil: 'networkidle' });
  await dismissConsentIfOpen(mPage);
  await mPage.evaluate(() => { window.__backSentinel = 'preserved'; });
  await mPage.click('[data-testid="mobile-menu-toggle"]');
  await mPage.waitForSelector('[data-testid="mobile-nav-drawer"]', { timeout: 5000 });
  const drawerMetrics = await mPage.evaluate(() => ({
    bodyOverflow: document.body.style.overflow,
    drawerOverflowX: document.querySelector('[data-testid="mobile-nav-drawer"]')?.scrollWidth > window.innerWidth,
  }));
  assert(drawerMetrics.bodyOverflow === 'hidden', `Background scroll not locked: ${drawerMetrics.bodyOverflow}`);
  assert(!drawerMetrics.drawerOverflowX, 'Mobile drawer overflowed horizontally');
  await mPage.screenshot({ path: path.join(ARTIFACT_DIR, 'redesign_mobile_menu.png'), fullPage: false });

  // Expand Organize PDF accordion, collapse, expand again
  await mPage.click('[data-testid="mobile-cat-toggle-organize"]');
  await mPage.waitForSelector('#mob-cat-organize a[href="/tools/merge-pdf"]', { timeout: 5000 });
  await mPage.screenshot({ path: path.join(ARTIFACT_DIR, 'redesign_mobile_menu_expanded.png'), fullPage: false });
  await mPage.click('[data-testid="mobile-cat-toggle-organize"]');
  await mPage.waitForSelector('#mob-cat-organize', { state: 'detached', timeout: 5000 });

  // Simulate Android Back button while drawer is open -> closes drawer without reloading page
  await mPage.waitForTimeout(200);
  await mPage.goBack();
  await mPage.waitForSelector('[data-testid="mobile-nav-drawer"]', { state: 'detached', timeout: 5000 });
  const sentinelStillIntact = await mPage.evaluate(() => window.__backSentinel);
  assert(sentinelStillIntact === 'preserved', 'Android Back button caused full reload instead of closing drawer');

  // Re-open, expand Organize PDF, tap Merge PDF -> navigates cleanly to /tools/merge-pdf
  await mPage.click('[data-testid="mobile-menu-toggle"]');
  await mPage.click('[data-testid="mobile-cat-toggle-organize"]');
  await mPage.click('#mob-cat-organize a[href="/tools/merge-pdf"]');
  await mPage.waitForURL('**/tools/merge-pdf', { timeout: 10000 });
  const mergeOverflow375 = await mPage.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  assert(!mergeOverflow375, 'Mobile tool page /tools/merge-pdf overflowed horizontally at 375px');
  await mPage.screenshot({ path: path.join(ARTIFACT_DIR, 'redesign_mobile_tool_375.png'), fullPage: false });

  // Upload 2 files & capture mobile upload interface
  await mPage.locator('[data-testid="tool-file-input"]').setInputFiles([
    path.join(FIXTURES, 'single_page.pdf'),
    path.join(FIXTURES, 'multi_page_3.pdf'),
  ]);
  await mPage.waitForSelector('[aria-label="Selected files queue"]', { timeout: 10000 });
  await mPage.locator('[aria-label="Selected files queue"]').scrollIntoViewIfNeeded();
  await mPage.screenshot({ path: path.join(ARTIFACT_DIR, 'redesign_mobile_upload_375.png'), fullPage: false });

  // Run Merge PDF & verify downloaded real PDF + capture mobile result state
  await mPage.waitForFunction(
    () => document.querySelector('[data-testid="run-tool-button"]') && !document.querySelector('[data-testid="run-tool-button"]').hasAttribute('disabled'),
    { timeout: 15000 }
  );
  await mPage.click('[data-testid="run-tool-button"]');
  await mPage.waitForSelector('[data-testid="job-completed-panel"]', { timeout: 30000 });
  const dlPromise = mPage.waitForEvent('download');
  await mPage.locator('[data-testid="download-output-link"]').click();
  const dl = await dlPromise;
  const saved = await dl.path();
  assert(fs.readFileSync(saved).subarray(0, 5).toString('latin1') === '%PDF-', 'Mobile Merge PDF output invalid');
  await mPage.locator('[data-testid="job-completed-panel"]').scrollIntoViewIfNeeded();
  await mPage.screenshot({ path: path.join(ARTIFACT_DIR, 'redesign_mobile_result_375.png'), fullPage: false });

  assert(dErrors.length === 0 && mErrors.length === 0, `Errors detected: ${JSON.stringify({ dErrors, mErrors })}`);
  await mobCtx.close();
  await browser.close();

  console.log('REDESIGN, RESPONSIVE WIDTHS, MOBILE DRAWER & SCREENSHOTS VERIFIED CLEANLY.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
