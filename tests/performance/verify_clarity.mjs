import { chromium } from '@playwright/test';
import path from 'node:path';

const baseUrl = (process.argv[2] || 'http://127.0.0.1:3000').replace(/\/+$/, '');
const CLARITY_ID = 'znwza9zcym';
const FIXTURES = path.resolve(process.cwd(), 'tests', 'fixtures');

function assert(cond, msg) {
  if (!cond) throw new Error(`ASSERTION FAILED: ${msg}`);
}

function getFirstPartyClarityCookies(cookies) {
  const targets = new Set(['_clck', '_clsk']);
  return cookies.filter((c) => targets.has(c.name)).map((c) => c.name);
}

async function main() {
  console.log(`=== VERIFYING MICROSOFT CLARITY INTEGRATION ON: ${baseUrl} ===`);
  const browser = await chromium.launch({ channel: 'chrome', headless: true });

  // 1. Verify Google Search Console verification file remains directly reachable (HTTP 200, 0 redirects)
  const gscCtx = await browser.newContext();
  const gscPage = await gscCtx.newPage();
  const gscRes = await gscPage.goto(`${baseUrl}/google016b4e41a0b2493a.html`, { waitUntil: 'domcontentloaded' });
  assert(gscRes && gscRes.status() === 200, `GSC file expected 200, got ${gscRes?.status()}`);
  assert(gscRes.request().redirectedFrom() === null, 'GSC file must not redirect');
  const gscBody = await gscRes.text();
  assert(gscBody === 'google-site-verification: google016b4e41a0b2493a.html', `Unexpected GSC body: ${gscBody}`);
  await gscCtx.close();

  // 2. Test Default / Cookieless State + Explicit Consent Decline + Global Cookie Purge
  const declineCtx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const declinePage = await declineCtx.newPage();
  const declineNetwork = [];
  declinePage.on('response', (res) => {
    if (res.url().includes('clarity.ms')) {
      declineNetwork.push({ method: res.request().method(), url: res.url(), status: res.status() });
    }
  });

  await declinePage.goto(`${baseUrl}/`, { waitUntil: 'networkidle' });
  await declinePage.waitForSelector(`[data-testid="analytics-consent-banner"]`, { timeout: 10000 });

  // Before acceptance, ZERO Clarity/Bing requests and ZERO tracking cookies may occur
  await declinePage.waitForTimeout(1000);
  assert(declineNetwork.length === 0, `Clarity network request fired before consent: ${JSON.stringify(declineNetwork)}`);
  const cookiesBeforeConsent = await declineCtx.cookies();
  assert(cookiesBeforeConsent.length === 0, `Unexpected cookies before consent: ${cookiesBeforeConsent.map((c) => c.name).join(', ')}`);

  await declinePage.click('[data-testid="consent-decline-btn"]');
  await declinePage.waitForSelector('[data-testid="analytics-consent-banner"]', { state: 'detached', timeout: 5000 });
  const storedDecline = await declinePage.evaluate(() => window.localStorage.getItem('kingpdf_analytics_consent'));
  assert(storedDecline === 'denied', `Expected localStorage consent "denied", got ${storedDecline}`);

  const cookiesAfterDecline = await declineCtx.cookies();
  assert(cookiesAfterDecline.length === 0, `Unexpected cookies after decline: ${cookiesAfterDecline.map((c) => c.name).join(', ')}`);
  await declineCtx.close();

  // 3. Test Consent Accept + Next.js App Router SPA Transitions + Live Clarity Beacons + Zero Duplicate Scripts
  const acceptCtx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await acceptCtx.newPage();
  const clarityEvents = [];
  const consoleErrors = [];

  page.on('console', (m) => {
    if (m.type() === 'error') consoleErrors.push(m.text());
  });
  page.on('pageerror', (e) => consoleErrors.push(`PAGEERROR: ${e.message}`));
  page.on('response', (res) => {
    if (res.url().includes('clarity.ms')) {
      clarityEvents.push({
        method: res.request().method(),
        url: res.url(),
        status: res.status(),
      });
    }
  });

  await page.goto(`${baseUrl}/`, { waitUntil: 'networkidle' });
  await page.waitForSelector('[data-testid="consent-accept-btn"]', { timeout: 10000 });

  // Prior to accepting, Clarity script must NOT be injected yet
  const preConsentTagCount = await page.locator(`script[src*="clarity.ms/tag/${CLARITY_ID}"]`).count();
  assert(preConsentTagCount === 0, `Clarity script should not inject prior to user consent, got ${preConsentTagCount}`);

  // Grant consent via official Cookie Banner -> triggers Clarity tag load once
  await page.click('[data-testid="consent-accept-btn"]');
  await page.waitForSelector('[data-testid="analytics-consent-banner"]', { state: 'detached', timeout: 5000 });
  await page.waitForSelector(`script[src*="clarity.ms/tag/${CLARITY_ID}"]`, { state: 'attached', timeout: 10000 });
  const initialTagCount = await page.locator(`script[src*="clarity.ms/tag/${CLARITY_ID}"]`).count();
  assert(initialTagCount === 1, `Expected exactly 1 Clarity script tag after consent, got ${initialTagCount}`);

  const storedAccept = await page.evaluate(() => window.localStorage.getItem('kingpdf_analytics_consent'));
  assert(storedAccept === 'granted', `Expected localStorage consent "granted", got ${storedAccept}`);

  // Verify Footer Cookie Preferences button re-opens banner, then close accepting again
  await page.click('button:has-text("Cookie Preferences")');
  await page.waitForSelector('[data-testid="consent-accept-btn"]', { timeout: 5000 });
  await page.click('[data-testid="consent-accept-btn"]');
  await page.waitForSelector('[data-testid="analytics-consent-banner"]', { state: 'detached', timeout: 5000 });

  // Soft-navigate using Next.js App Router <Link> elements (NO full page reloads)
  await page.locator('header nav a[href="/tools/merge-pdf"]').click();
  await page.waitForURL('**/tools/merge-pdf', { timeout: 10000 });

  await page.locator('footer a[href="/tools"]').click();
  await page.waitForURL('**/tools', { timeout: 10000 });

  await page.locator('a[href="/tools/merge-pdf"]').first().click();
  await page.waitForURL('**/tools/merge-pdf', { timeout: 10000 });

  // Verify privacy masking on PDF upload, file queue, options, and results
  const inputMasked = await page.locator('[data-testid="tool-file-input"][data-clarity-mask="true"]').count();
  assert(inputMasked === 1, 'File upload input must carry data-clarity-mask="true"');

  await page.locator('[data-testid="tool-file-input"]').setInputFiles([
    path.join(FIXTURES, 'single_page.pdf'),
    path.join(FIXTURES, 'multi_page_3.pdf'),
  ]);
  await page.waitForSelector('[aria-label="Selected files queue"][data-clarity-mask="true"]', { timeout: 10000 });

  await page.waitForFunction(
    () => document.querySelector('[data-testid="run-tool-button"]') && !document.querySelector('[data-testid="run-tool-button"]').hasAttribute('disabled'),
    { timeout: 15000 }
  );
  await page.click('[data-testid="run-tool-button"]');
  await page.waitForSelector('[data-testid="job-completed-panel"][data-clarity-mask="true"]', { timeout: 25000 });

  // Continue App Router navigation to /features and /tools/protect-pdf
  await page.locator('footer a[href="/features"]').click();
  await page.waitForURL('**/features', { timeout: 10000 });

  // Wait briefly for Clarity periodic /collect flush and generate natural pointer movement
  await page.mouse.move(320, 240);
  await page.mouse.move(640, 360);
  await page.waitForTimeout(3500);

  // Trigger pagehide/visibility flush cleanly by switching to another route and waiting
  await page.goto(`${baseUrl}/tools/protect-pdf`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(2000);

  // Assert zero duplicate Clarity tags across App Router navigation
  const finalTagCount = await page.locator(`script[src*="clarity.ms/tag/${CLARITY_ID}"]`).count();
  assert(finalTagCount === 1, `Expected exactly 1 Clarity script tag after SPA navigations, got ${finalTagCount}`);

  // Verify protect-pdf options & /login are masked cleanly
  const optionsMasked = await page.locator('[data-clarity-mask="true"] input[type="password"]').count();
  assert(optionsMasked >= 1, 'Password inputs inside ToolOptionsPanel must be covered by data-clarity-mask="true"');

  await page.goto(`${baseUrl}/login`, { waitUntil: 'networkidle' });
  const loginMasked = await page.locator('[data-clarity-mask="true"] input#email').count();
  assert(loginMasked === 1, 'Login form must be covered by data-clarity-mask="true"');

  const tagReq = clarityEvents.find((e) => e.url.includes(`/tag/${CLARITY_ID}`) && e.status === 200);
  const scriptReq = clarityEvents.find((e) => e.url.includes('scripts.clarity.ms') && e.status === 200);
  const collectReqs = clarityEvents.filter((e) => e.url.includes('/collect') && e.status >= 200 && e.status < 300);

  assert(Boolean(tagReq), `Expected HTTP 200 from clarity.ms/tag/${CLARITY_ID}`);
  assert(Boolean(scriptReq), 'Expected HTTP 200 from scripts.clarity.ms runtime bundle');
  assert(collectReqs.length >= 1, `Expected >= 1 HTTP 2xx POST to Clarity /collect endpoint, saw ${JSON.stringify(clarityEvents)}`);

  const cookiesAfterConsent = getFirstPartyClarityCookies(await acceptCtx.cookies());
  assert(cookiesAfterConsent.includes('_clck'), `Expected _clck cookie after consent grant, got ${JSON.stringify(cookiesAfterConsent)}`);

  // Re-open preferences and withdraw consent -> verify first-party Clarity cookies are purged
  await page.goto(`${baseUrl}/`, { waitUntil: 'networkidle' });
  await page.click('button:has-text("Cookie Preferences")');
  await page.click('[data-testid="consent-decline-btn"]');
  const cookiesAfterWithdraw = getFirstPartyClarityCookies(await acceptCtx.cookies());
  assert(cookiesAfterWithdraw.length === 0, `Expected first-party Clarity cookies purged after withdrawing consent, got ${JSON.stringify(cookiesAfterWithdraw)}`);

  assert(consoleErrors.length === 0, `Browser console errors observed: ${JSON.stringify(consoleErrors)}`);

  await acceptCtx.close();
  await browser.close();

  console.log(
    JSON.stringify(
      {
        verifiedUrl: baseUrl,
        clarityProjectId: CLARITY_ID,
        gscVerificationHttp200ZeroRedirect: true,
        preConsentClarityRequests: declineNetwork.length,
        cookiesBeforeConsentCount: cookiesBeforeConsent.length,
        clarityTagRequests200: clarityEvents.filter((e) => e.url.includes('/tag/')).length,
        clarityRuntimeScripts200: clarityEvents.filter((e) => e.url.includes('scripts.clarity.ms')).length,
        clarityCollectBeacons2xx: collectReqs.length,
        collectSampleUrls: collectReqs.slice(0, 5),
        scriptTagsInDomAfterSpaNav: finalTagCount,
        cookiesAfterConsent,
        cookiesAfterWithdraw,
        privacyMaskingVerified: true,
        consoleErrors: consoleErrors.length,
      },
      null,
      2
    )
  );
  console.log('CLARITY VERIFICATION PASSED.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
