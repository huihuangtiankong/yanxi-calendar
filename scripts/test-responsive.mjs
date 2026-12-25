import { chromium } from 'playwright-core';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const root = path.resolve(import.meta.dirname, '..');
fs.mkdirSync(path.join(root, 'shots'), { recursive: true });
const appUrl = pathToFileURL(path.join(root, 'app/index.html')).href;
const edge = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const browser = await chromium.launch({ executablePath: edge, headless: true });
const widths = [320, 360, 414, 640, 768, 900, 1024, 1280, 1600];
const results = [];
for (const width of widths) {
  const height = width <= 640 ? 800 : 900;
  const context = await browser.newContext({ viewport: { width, height }, isMobile: width <= 640, hasTouch: width <= 640 });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (err) => errors.push(err.message));
  await page.goto(appUrl);
  await page.waitForSelector('.task-card');
  await page.evaluate(() => {
    const state = JSON.parse(localStorage.getItem('yanxi-calendar-v1'));
    state.settings.autoFullscreen = false;
    state.settings.notify = false;
    localStorage.setItem('yanxi-calendar-v1', JSON.stringify(state));
  });
  await page.reload();
  await page.waitForSelector('.task-card');
  const viewNames = ['today', 'notes', 'data'];
  const row = { width, views: {}, errors };
  for (const view of viewNames) {
    const sidebarVisible = await page.locator('#sidebar').isVisible();
    const nav = sidebarVisible ? page.locator(`.nav-btn[data-nav="${view}"]`) : page.locator(`.mobile-nav-btn[data-nav="${view}"]`);
    await nav.click();
    await page.waitForFunction((name) => document.querySelector(`#view-${name}`).classList.contains('active'), view);
    await page.waitForTimeout(150);
    const metrics = await page.evaluate((name) => {
      const el = document.querySelector(`#view-${name}`);
      return {
        scrollWidth: el.scrollWidth,
        clientWidth: el.clientWidth,
        docWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
        sidebarCollapsed: document.querySelector('#app').classList.contains('sidebar-collapsed'),
        mobileNav: getComputedStyle(document.querySelector('.mobile-nav')).display,
      };
    }, view);
    assert.ok(metrics.scrollWidth <= metrics.clientWidth + 1, `${view} overflow at ${width}: ${JSON.stringify(metrics)}`);
    assert.ok(metrics.docWidth <= metrics.innerWidth + 1, `document overflow at ${width}: ${JSON.stringify(metrics)}`);
    row.views[view] = { ok: true, sidebarCollapsed: metrics.sidebarCollapsed, mobileNav: metrics.mobileNav };
  }
  assert.deepEqual(errors, []);
  results.push(row);
  console.log(`PASS  ${width}px — sidebar=${row.views.today.sidebarCollapsed}, mobileNav=${row.views.today.mobileNav}`);
  await context.close();
}
await browser.close();
fs.writeFileSync(path.join(root, 'shots', 'responsive-test-results.json'), JSON.stringify(results, null, 2));
