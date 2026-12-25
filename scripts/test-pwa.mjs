import { chromium } from 'playwright-core';
import http from 'node:http';
import path from 'node:path';
import fs from 'node:fs';
import assert from 'node:assert/strict';

const root = path.resolve(import.meta.dirname, '..');
fs.mkdirSync(path.join(root, 'shots'), { recursive: true });
const appRoot = path.join(root, 'app');
const mime = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon' };
const requests = [];
const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://127.0.0.1');
  requests.push(url.pathname);
  let filePath = path.join(appRoot, decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname));
  if (!filePath.startsWith(appRoot) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) { res.writeHead(404); res.end('not found'); return; }
  res.writeHead(200, { 'Content-Type': mime[path.extname(filePath)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
  fs.createReadStream(filePath).pipe(res);
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const port = server.address().port;
const base = `http://127.0.0.1:${port}`;
const edge = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const browser = await chromium.launch({ executablePath: edge, headless: true });
const context = await browser.newContext({ viewport: { width: 1280, height: 860 } });
const page = await context.newPage();
const results = [];
async function step(name, fn) {
  try {
    const detail = await fn();
    results.push({ name, ok: true, detail });
    console.log(`PASS  ${name}${detail ? ' — ' + detail : ''}`);
  } catch (error) {
    results.push({ name, ok: false, error: error.stack || String(error) });
    console.log(`FAIL  ${name} — ${error.message}`);
  }
}

await page.goto(`${base}/index.html`);
await page.waitForSelector('.task-card');

await step('Manifest：可安装 PWA 的名称、全屏显示与图标', async () => {
  const manifest = await page.evaluate(async () => (await fetch('manifest.webmanifest')).json());
  assert.equal(manifest.display, 'fullscreen');
  assert.equal(manifest.short_name, '研习日历');
  assert.ok(manifest.icons.some((icon) => icon.sizes === '512x512' && icon.purpose === 'any'));
  assert.ok(manifest.icons.some((icon) => icon.purpose === 'maskable'));
  for (const icon of manifest.icons) {
    const response = await page.request.get(`${base}/${icon.src}`);
    assert.equal(response.status(), 200);
  }
  return `${manifest.icons.length} icons`;
});

await step('Service Worker：注册、激活并控制页面', async () => {
  const state = await page.evaluate(async () => {
    if (!('serviceWorker' in navigator)) return { supported: false };
    const registration = await navigator.serviceWorker.ready;
    await new Promise((resolve) => setTimeout(resolve, 600));
    return {
      supported: true,
      scope: registration.scope,
      active: Boolean(registration.active),
      controller: Boolean(navigator.serviceWorker.controller),
      caches: await caches.keys(),
    };
  });
  assert.equal(state.supported, true);
  assert.equal(state.active, true);
  assert.ok(state.caches.length >= 1);
  return `scope=${state.scope}`;
});

await step('离线启动：断网刷新后仍能打开并显示任务', async () => {
  await page.waitForTimeout(600);
  await context.setOffline(true);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForSelector('.task-card', { timeout: 10000 });
  assert.equal(await page.locator('.task-card').count(), 8);
  assert.equal(await page.locator('#checkinBtn').isDisabled(), true);
  await page.screenshot({ path: path.join(root, 'shots', 'pwa-offline.png') });
  await context.setOffline(false);
  return 'offline reload works';
});

await browser.close();
server.close();
const failed = results.filter((result) => !result.ok);
console.log(`\n${results.length - failed.length}/${results.length} passed`);
if (failed.length) process.exitCode = 1;
fs.writeFileSync(path.join(root, 'shots', 'pwa-test-results.json'), JSON.stringify(results, null, 2));
