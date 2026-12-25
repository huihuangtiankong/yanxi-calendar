import { chromium } from 'playwright-core';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const root = path.resolve(import.meta.dirname, '..');
const singleFile = path.join(root, 'release', '研习日历-单文件版.html');
const edge = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
assert.equal(fs.existsSync(singleFile), true, '请先运行 npm run build:single');
const browser = await chromium.launch({ executablePath: edge, headless: true });
const context = await browser.newContext({ viewport: { width: 1280, height: 860 } });
const page = await context.newPage();
const requests = [];
const errors = [];
page.on('request', (request) => requests.push(request.url()));
page.on('console', (msg) => { if (msg.type() === 'error') errors.push(msg.text()); });
page.on('pageerror', (err) => errors.push(err.message));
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

await page.goto(pathToFileURL(singleFile).href);
await page.waitForSelector('.task-card');

await step('单文件离线启动：无外部资源请求、无脚本错误', async () => {
  assert.equal(await page.evaluate(() => window.__YANXI_SINGLE_FILE__), true);
  assert.equal(await page.locator('.task-card').count(), 8);
  assert.equal(requests.filter((url) => url.startsWith('http')).length, 0);
  assert.deepEqual(errors, []);
  assert.equal(await page.evaluate(() => Boolean(navigator.serviceWorker && navigator.serviceWorker.controller)), false);
  return `${requests.length} local request(s)`;
});

await step('单文件功能：关闭自动全屏后可新建任务并持久化', async () => {
  await page.evaluate(() => {
    const state = JSON.parse(localStorage.getItem('yanxi-calendar-v1'));
    state.settings.autoFullscreen = false;
    state.settings.notify = false;
    localStorage.setItem('yanxi-calendar-v1', JSON.stringify(state));
  });
  await page.reload();
  await page.waitForSelector('.task-card');
  await page.locator('#newTaskBtn').click();
  await page.locator('#taskTitleInput').fill('单文件版任务');
  await page.locator('#taskMinutesInput').fill('15');
  await page.locator('#taskLinkInput').fill('https://example.com/');
  await page.locator('#taskForm button[type="submit"]').click();
  await page.waitForTimeout(200);
  assert.equal(await page.locator('.task-card').count(), 9);
  await page.reload();
  await page.waitForSelector('.task-card');
  assert.equal(await page.locator('.task-card').count(), 9);
  assert.equal(await page.locator('.task-card', { hasText: '单文件版任务' }).count(), 1);
  return '9 tasks persisted';
});

await step('单文件数据迁移：备份码可生成', async () => {
  await page.locator('.nav-btn[data-nav="data"]').click();
  await page.waitForFunction(() => document.querySelector('#view-data').classList.contains('active'));
  await page.locator('#exportCodeBtn').click();
  await page.waitForFunction(() => {
    const box = document.querySelector('#exportCodeBox');
    return box && (box.value.startsWith('YX1:') || box.value.startsWith('YX0:'));
  }, null, { timeout: 8000 });
  const code = await page.locator('#exportCodeBox').inputValue();
  assert.match(code, /^YX[01]:/);
  return `${code.length} chars`;
});

await browser.close();
const failed = results.filter((result) => !result.ok);
console.log(`\n${results.length - failed.length}/${results.length} passed`);
if (failed.length) process.exitCode = 1;
fs.mkdirSync(path.join(root, 'shots'), { recursive: true });
fs.writeFileSync(path.join(root, 'shots', 'single-test-results.json'), JSON.stringify(results, null, 2));
