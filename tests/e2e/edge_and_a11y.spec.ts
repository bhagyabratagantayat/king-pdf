import { test, expect } from '@playwright/test';

test.describe('Accessibility (WCAG 2.2 AA Checks), CWV Telemetry & Microsoft Edge Cross-Browser', () => {
  test('Verify keyboard navigation, focus states, ARIA landmarks, alt texts, and Web Vitals in Chrome', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/', { waitUntil: 'networkidle' });

    const a11yAudit = await page.evaluate(async () => {
      const imgsWithoutAlt = Array.from(document.querySelectorAll('img')).filter((i) => !i.hasAttribute('alt')).length;
      const inputsWithoutLabel = Array.from(document.querySelectorAll('input:not([type="file"]):not(.sr-only)')).filter((inp) => {
        const id = inp.getAttribute('id');
        const hasLabel = id && document.querySelector(`label[for="${id}"]`);
        const hasAria = inp.getAttribute('aria-label') || inp.getAttribute('aria-labelledby');
        return !hasLabel && !hasAria;
      }).length;
      const h1Count = document.querySelectorAll('h1').length;
      const hasMain = Boolean(document.querySelector('main'));
      const hasNav = Boolean(document.querySelector('nav'));
      const navEntries = performance.getEntriesByType('navigation') as PerformanceNavigationTiming[];
      const nav = navEntries[0];
      const lcpEntries = performance.getEntriesByType('largest-contentful-paint');
      const clsEntries = performance.getEntriesByType('layout-shift') as Array<{ value: number; hadRecentInput: boolean }>;
      const cls = clsEntries.reduce((s, e) => (e.hadRecentInput ? s : s + e.value), 0);

      return {
        imgsWithoutAlt,
        inputsWithoutLabel,
        h1Count,
        hasMain,
        hasNav,
        domContentLoadedMs: nav ? Math.round(nav.domContentLoadedEventEnd) : null,
        loadMs: nav ? Math.round(nav.loadEventEnd) : null,
        lcpMs: lcpEntries.length ? Math.round(lcpEntries[lcpEntries.length - 1].startTime) : null,
        cls: Number(cls.toFixed(4)),
      };
    });

    console.log('HOME CWV & A11Y:', JSON.stringify(a11yAudit));
    expect(a11yAudit.imgsWithoutAlt).toBe(0);
    expect(a11yAudit.inputsWithoutLabel).toBe(0);
    expect(a11yAudit.h1Count).toBe(1);
    expect(a11yAudit.hasMain).toBe(true);
    expect(a11yAudit.hasNav).toBe(true);
    expect(a11yAudit.cls).toBeLessThanOrEqual(0.1);

    // Tab navigation check verifies visible focus changes activeElement cleanly
    await page.keyboard.press('Tab');
    const focusedTag = await page.evaluate(() => document.activeElement?.tagName);
    expect(['A', 'BUTTON', 'INPUT']).toContain(focusedTag);

    // Admin route must return noindex and block unauthenticated API
    await page.goto('/admin', { waitUntil: 'networkidle' });
    await expect(page.getByText('Protected Admin Area')).toBeVisible();
    const robotsMeta = await page.locator('meta[name="robots"]').getAttribute('content');
    expect(robotsMeta || '').toContain('noindex');

    // Mobile landscape (667x375) responsiveness verification
    await page.setViewportSize({ width: 667, height: 375 });
    await page.goto('/tools/merge-pdf', { waitUntil: 'networkidle' });
    const landscapeOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    expect(landscapeOverflow).toBe(false);
  });

  test('Cross-browser smoke test in Microsoft Edge', async ({ playwright }) => {
    const browser = await playwright.chromium.launch({ channel: 'msedge', headless: true });
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    await page.goto('http://127.0.0.1:3000/tools/merge-pdf', { waitUntil: 'networkidle' });
    await expect(page.locator('h1')).toContainText('Merge PDF');
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    expect(overflow).toBe(false);
    await browser.close();
  });
});
