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
const results = [];

function installSpeechStub() {
  window.__spoken = [];
  class FakeUtterance { constructor(text) { this.text = text; this.onend = null; this.onerror = null; this.onstart = null; } }
  Object.defineProperty(window, 'SpeechSynthesisUtterance', { value: FakeUtterance, configurable: true, writable: true });
  const synth = {
    _current: null, speaking: false, pending: false, paused: false,
    getVoices() { return [{ lang: 'zh-CN', localService: true, name: 'Fake Chinese' }]; },
    addEventListener() {}, removeEventListener() {},
    cancel() { this._current = null; this.speaking = false; },
    speak(u) { this._current = u; this.speaking = true; window.__spoken.push(u.text); window.setTimeout(() => { if (this._current === u && u.onstart) u.onstart(); }, 10); window.setTimeout(() => { if (this._current === u) { this._current = null; this.speaking = false; if (u.onend) u.onend(); } }, 180); },
    pause() {}, resume() {},
  };
  Object.defineProperty(window, 'speechSynthesis', { value: synth, configurable: true, writable: true });
}

const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
  userAgent: 'Mozilla/5.0 (Linux; HarmonyOS 7; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/138.0.0.0 Mobile Safari/537.36',
});
await context.addInitScript(installSpeechStub);
const page = await context.newPage();
const errors = [];
page.on('console', (msg) => { if (msg.type() === 'error' && !msg.text().includes('Failed to load resource')) errors.push('console: ' + msg.text()); });
page.on('pageerror', (err) => errors.push('pageerror: ' + err.message));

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
async function waitView(view) {
  await page.waitForFunction((name) => document.querySelector(`#view-${name}`).classList.contains('active'), view);
  await page.waitForTimeout(120);
}
async function checkOverflow(selector) {
  return page.evaluate((sel) => {
    const el = document.querySelector(sel);
    return { scrollWidth: el.scrollWidth, clientWidth: el.clientWidth, docWidth: document.documentElement.scrollWidth, innerWidth: window.innerWidth };
  }, selector);
}

await page.goto(appUrl);
await page.evaluate(() => {
  const state = JSON.parse(localStorage.getItem('yanxi-calendar-v1'));
  state.settings.autoFullscreen = false;
  state.settings.notify = false;
  localStorage.setItem('yanxi-calendar-v1', JSON.stringify(state));
});
await page.reload();
await page.waitForSelector('.task-card');
await page.waitForTimeout(300);

await step('移动端初始布局：侧边栏隐藏、底部导航固定、无横向溢出', async () => {
  assert.equal(await page.locator('#sidebar').isVisible(), false);
  assert.equal(await page.locator('.mobile-nav').isVisible(), true);
  assert.equal(await page.locator('.mobile-nav-btn').count(), 3);
  assert.equal(await page.locator('.task-card').count(), 8);
  assert.equal(await page.locator('#todayTimeChip').isVisible(), true);
  const overflow = await checkOverflow('#view-today');
  assert.ok(overflow.scrollWidth <= overflow.clientWidth + 1, JSON.stringify(overflow));
  assert.ok(overflow.docWidth <= overflow.innerWidth + 1, JSON.stringify(overflow));
  assert.equal(await page.locator('#todayWorkspace').getAttribute('data-calendar-side'), 'right');
  await page.screenshot({ path: path.join(root, 'shots', 'mobile-test-today.png') });
  return '390x844';
});

await step('移动端任务：新建、校验与保存', async () => {
  await page.locator('#newTaskBtn').click();
  await page.waitForTimeout(250);
  assert.equal(await page.locator('#taskDialog').evaluate((el) => el.open), true);
  const box = await page.locator('#taskDialog').boundingBox();
  assert.ok(box.width <= 390 && box.height <= 844, JSON.stringify(box));
  await page.locator('#taskTitleInput').fill('手机端新建任务');
  await page.locator('#taskMinutesInput').fill('25');
  await page.locator('#taskModeSeg [data-mode="book"]').click();
  await page.locator('#taskBookInput').fill('手机端资料');
  await page.locator('#taskForm button[type="submit"]').click();
  await page.waitForTimeout(250);
  assert.equal(await page.locator('.task-card').count(), 9);
  const card = page.locator('.task-card', { hasText: '手机端新建任务' });
  assert.equal(await card.count(), 1);
  const overflow = await checkOverflow('#view-today');
  assert.ok(overflow.scrollWidth <= overflow.clientWidth + 1, JSON.stringify(overflow));
  return '9 tasks';
});

await step('移动端计时：开始书本任务后计时条显示且不遮住底部导航', async () => {
  const card = page.locator('.task-card', { hasText: '手机端新建任务' });
  await card.locator('.start-btn').click();
  await page.waitForTimeout(250);
  assert.equal(await page.locator('#focusBar').isVisible(), true);
  assert.match(await page.locator('#focusTitle').innerText(), /手机端新建任务/);
  const metrics = await page.evaluate(() => {
    const bar = document.querySelector('#focusBar').getBoundingClientRect();
    const nav = document.querySelector('.mobile-nav').getBoundingClientRect();
    const view = document.querySelector('#view-today').getBoundingClientRect();
    return { barBottom: bar.bottom, viewTop: view.top, navTop: nav.top, viewBottom: view.bottom, navHeight: nav.height };
  });
  assert.ok(metrics.viewTop >= metrics.barBottom - 1, JSON.stringify(metrics));
  assert.ok(metrics.viewBottom <= metrics.navTop + 1, JSON.stringify(metrics));
  await page.locator('#focusToggle').click();
  assert.equal(await page.locator('#focusBar').evaluate((el) => el.classList.contains('is-paused')), true);
  await page.locator('#focusStop').click();
  await page.waitForTimeout(250);
  return 'focus bar above content';
});

await step('移动端笔记：列表、打开编辑、返回列表与新建笔记', async () => {
  await page.locator('.mobile-nav-btn[data-nav="notes"]').click();
  await waitView('notes');
  assert.equal(await page.locator('#noteEmpty').isVisible(), false);
  await page.locator('#newNoteBtn').click();
  assert.equal(await page.locator('#notesShell').evaluate((el) => el.classList.contains('reading')), true);
  await page.locator('#noteTitleInput').fill('手机端笔记');
  await page.locator('#noteContentInput').fill('在鸿蒙手机上记录一段学习笔记。');
  await page.waitForTimeout(600);
  assert.equal(await page.locator('#noteCount').innerText(), '1');
  await page.locator('#noteBackBtn').click();
  await page.waitForTimeout(200);
  assert.equal(await page.locator('#notesList').isVisible(), true);
  assert.equal(await page.locator('.note-list-item').count(), 1);
  await page.locator('.note-list-item').click();
  await page.waitForTimeout(200);
  assert.equal(await page.locator('#notesShell').evaluate((el) => el.classList.contains('reading')), true);
  assert.equal(await page.locator('#noteEditor').isVisible(), true);
  const overflow = await checkOverflow('#view-notes');
  assert.ok(overflow.scrollWidth <= overflow.clientWidth + 1, JSON.stringify(overflow));
  return 'list -> editor -> list';
});

await step('移动端自动朗读：播放条可见，控制项可点', async () => {
  await page.locator('#autoReadAllBtn').click();
  await page.waitForTimeout(200);
  assert.equal(await page.locator('#ttsPlayer').isVisible(), true);
  assert.equal(await page.locator('#ttsStop').isVisible(), true);
  const box = await page.locator('#ttsPlayer').boundingBox();
  assert.ok(box.width <= 390 && box.x >= 0, JSON.stringify(box));
  await page.locator('#ttsPlay').click();
  assert.equal(await page.locator('#ttsPlayer').evaluate((el) => el.classList.contains('is-paused')), true);
  if (await page.locator('#ttsStop').isVisible()) await page.locator('#ttsStop').click();
  await page.screenshot({ path: path.join(root, 'shots', 'mobile-test-notes.png') });
  return 'tts player';
});

await step('移动端数据页：统计、备份按钮与页面宽度', async () => {
  await page.locator('.mobile-nav-btn[data-nav="data"]').click();
  await waitView('data');
  assert.equal(await page.locator('.stat-card').count(), 4);
  assert.equal(await page.locator('.chart-col').count(), 7);
  assert.equal(await page.locator('#exportBackupBtn').isVisible(), true);
  const overflow = await checkOverflow('#view-data');
  assert.ok(overflow.scrollWidth <= overflow.clientWidth + 1, JSON.stringify(overflow));
  await page.locator('#exportBackupBtn').scrollIntoViewIfNeeded();
  await page.screenshot({ path: path.join(root, 'shots', 'mobile-test-data.png') });
  assert.deepEqual(errors, []);
  return 'stats + backup';
});

await page.screenshot({ path: path.join(root, 'shots', 'mobile-test-last.png') });
await browser.close();
const failed = results.filter((result) => !result.ok);
console.log(`\n${results.length - failed.length}/${results.length} passed`);
if (failed.length) {
  console.log(failed.map((failure) => `\n${failure.name}\n${failure.error}`).join('\n'));
  process.exitCode = 1;
}
fs.writeFileSync(path.join(root, 'shots', 'mobile-test-results.json'), JSON.stringify(results, null, 2));
