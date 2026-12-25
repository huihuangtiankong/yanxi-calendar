import { chromium } from 'playwright-core';
import http from 'node:http';
import path from 'node:path';
import fs from 'node:fs';
import assert from 'node:assert/strict';

const root = path.resolve(import.meta.dirname, '..');
fs.mkdirSync(path.join(root, 'shots'), { recursive: true });
const appRoot = path.join(root, 'app');
const results = [];
const mime = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon' };
const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://127.0.0.1');
  if (url.pathname.startsWith('/app/')) {
    let filePath = path.join(appRoot, decodeURIComponent(url.pathname.slice(5)));
    if (url.pathname === '/app/') filePath = path.join(appRoot, 'index.html');
    if (!filePath.startsWith(appRoot) || !fs.existsSync(filePath)) { res.writeHead(404); res.end('not found'); return; }
    res.writeHead(200, { 'Content-Type': mime[path.extname(filePath)] || 'application/octet-stream' });
    fs.createReadStream(filePath).pipe(res);
    return;
  }
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end('<title>可嵌入页面</title><h1>OK</h1><p>这是可以嵌入的页面。</p>');
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const port = server.address().port;
const base = `http://127.0.0.1:${port}`;
const edge = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const browser = await chromium.launch({ executablePath: edge, headless: true });
const context = await browser.newContext({ viewport: { width: 1440, height: 960 } });
const page = await context.newPage();
const errors = [];
page.on('console', (msg) => { if (msg.type() === 'error' && !msg.text().includes('Failed to load resource')) errors.push(msg.text()); });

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

async function addTaskAndOpen(title, url) {
  await page.locator('#newTaskBtn').click();
  await page.waitForTimeout(250);
  await page.locator('#taskTitleInput').fill(title);
  await page.locator('#taskMinutesInput').fill('20');
  await page.locator('#taskLinkInput').fill(url);
  await page.locator('#taskForm button[type="submit"]').click();
  await page.waitForTimeout(200);
  const card = page.locator('.task-card', { hasText: title });
  assert.equal(await card.count(), 1);
  await card.locator('.start-btn').click();
  await page.waitForTimeout(250);
  assert.equal(await page.locator('#browserOverlay').isVisible(), true);
}
async function closeOverlayAndStop() {
  if (await page.locator('#browserOverlay').isVisible()) await page.locator('#browserClose').click();
  if (await page.locator('#focusBar').isVisible()) {
    await page.locator('#focusStop').click();
    await page.waitForTimeout(250);
  }
}

await page.goto(`${base}/app/index.html`);
await page.waitForSelector('.task-card');
await page.evaluate(() => {
  const state = JSON.parse(localStorage.getItem('yanxi-calendar-v1'));
  state.settings.autoFullscreen = false;
  state.settings.notify = false;
  localStorage.setItem('yanxi-calendar-v1', JSON.stringify(state));
});
await page.reload();
await page.waitForSelector('.task-card');

await step('网页版内嵌浏览：可嵌入页面直接在应用内显示', async () => {
  await addTaskAndOpen('嵌入测试', `${base}/ok`);
  await page.waitForFunction(() => document.querySelector('#browserLoading').hidden, null, { timeout: 5000 });
  assert.equal(await page.locator('#browserFallback').isHidden(), true);
  assert.equal(await page.frameLocator('#browserFrame').locator('h1').innerText(), 'OK');
  await page.screenshot({ path: path.join(root, 'shots', 'web-browser-ok.png') });
  await closeOverlayAndStop();
  return 'iframe loaded';
});

await step('网页版内嵌浏览：已知限制嵌入的半月谈自动显示回退提示', async () => {
  await addTaskAndOpen('半月谈嵌入', 'http://www.banyuetan.org/');
  await page.waitForFunction(() => !document.querySelector('#browserFallback').hidden, null, { timeout: 3000 });
  assert.equal(await page.locator('#browserLoading').isHidden(), true);
  assert.match(await page.locator('#browserFallback').innerText(), /无法在应用内显示/);
  assert.equal(await page.locator('#focusBar').isVisible(), true);
  await page.screenshot({ path: path.join(root, 'shots', 'web-browser-blocked.png') });
  await closeOverlayAndStop();
  return 'fallback shown';
});

await browser.close();
server.close();
const failed = results.filter((result) => !result.ok);
console.log(`\n${results.length - failed.length}/${results.length} passed`);
if (errors.length) console.log('console errors:', errors);
if (failed.length) {
  console.log(failed.map((failure) => `\n${failure.name}\n${failure.error}`).join('\n'));
  process.exitCode = 1;
}
fs.writeFileSync(path.join(root, 'shots', 'iframe-test-results.json'), JSON.stringify(results, null, 2));
