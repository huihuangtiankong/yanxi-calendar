import { chromium } from 'playwright-core';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import fs from 'node:fs';

const root = path.resolve(import.meta.dirname, '..');
const appUrl = pathToFileURL(path.join(root, 'app/index.html')).href;
const edge = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const browser = await chromium.launch({ executablePath: edge, headless: true });
const shotsDir = path.join(root, 'shots');
fs.mkdirSync(shotsDir, { recursive: true });

const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
  userAgent: 'Mozilla/5.0 (Linux; HarmonyOS 7; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/138.0.0.0 Mobile Safari/537.36',
});
await context.addInitScript(() => {
  window.__spoken = [];
  class FakeUtterance { constructor(text) { this.text = text; this.onend = null; this.onerror = null; this.onstart = null; } }
  Object.defineProperty(window, 'SpeechSynthesisUtterance', { value: FakeUtterance, configurable: true, writable: true });
  const synth = {
    _current: null, speaking: false, pending: false, paused: false,
    getVoices() { return [{ lang: 'zh-CN', localService: true, name: 'Fake Chinese' }]; },
    addEventListener() {}, removeEventListener() {},
    cancel() { this._current = null; this.speaking = false; },
    speak(u) { this._current = u; this.speaking = true; window.__spoken.push(u.text); window.setTimeout(() => { if (u.onstart) u.onstart(); }, 20); },
    pause() {}, resume() {},
  };
  Object.defineProperty(window, 'speechSynthesis', { value: synth, configurable: true, writable: true });
});
const page = await context.newPage();
const errors = [];
page.on('console', (msg) => { if (msg.type() === 'error' && !msg.text().includes('Failed to load resource')) errors.push('console: ' + msg.text()); });
page.on('pageerror', (err) => errors.push('pageerror: ' + err.message));
await page.goto(appUrl);

await page.evaluate(() => {
  const state = JSON.parse(localStorage.getItem('yanxi-calendar-v1'));
  const day = (offset) => {
    const base = new Date();
    const d = new Date(base.getFullYear(), base.getMonth(), base.getDate() + offset);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };
  const makeRecord = (seconds, progress, completed = false) => ({ seconds, progress, completed, completedAt: completed ? Date.now() - 3600000 : null, updatedAt: Date.now() - 1000 });
  const goals = { 't-banyuetan': 1200, 't-xwlb': 1800, 't-rmrb': 1200, 't-xhsp': 900, 't-rmsp': 900, 't-interview': 1800, 't-essay': 2700, 't-written': 2700 };
  for (let offset = -8; offset <= -1; offset += 1) {
    const key = day(offset);
    state.records[key] = {};
    for (const [id, seconds] of Object.entries(goals)) state.records[key][id] = makeRecord(seconds, seconds, true);
    state.checkins[key] = { at: Date.now() - 7200000, tasks: 8, completed: 8, minutes: 220 };
  }
  const today = day(0);
  state.records[today] = {
    't-banyuetan': makeRecord(1200, 1200, true),
    't-xwlb': makeRecord(1800, 1800, true),
    't-rmrb': makeRecord(1200, 1200, true),
    't-xhsp': makeRecord(900, 900, true),
    't-rmsp': makeRecord(240, 240, false),
    't-interview': makeRecord(300, 300, false),
  };
  const note = (id, title, content, hoursAgo) => ({ id, title, content, createdAt: Date.now() - hoursAgo * 3600000, updatedAt: Date.now() - hoursAgo * 3600000, deletedAt: null });
  state.notes = [
    note('n-demo-1', '基层治理要下“绣花功夫”', '今天读人民日报评论，最有感触的是“基层治理要下绣花功夫”。\n\n关键不在口号，而在把一件事做细：一张清单、一次回访、一个闭环。申论写作时，可以把这个思路用到对策题里，避免空泛。', 3),
    note('n-demo-2', '新华时评：把调查研究做深做实', '调查研究不是坐着车子转、隔着玻璃看，而是要真正沉下去，听真话、察实情。\n\n面试答题时，遇到组织计划题，可以把调研前、调研中、调研后作为框架。', 7),
    note('n-demo-3', '半月谈：青年与乡村', '读半月谈关于青年返乡的报道，记下一个观点：乡村不是退路，而是另一种可能。', 26),
  ];
  delete state.checkins[today];
  state.settings.notifyAsked = true;
  state.settings.autoFullscreen = false;
  state.settings.notify = false;
  localStorage.setItem('yanxi-calendar-v1', JSON.stringify(state));
  localStorage.setItem('yanxi-calendar-ui-v1', JSON.stringify({ selectedNoteId: 'n-demo-1', ttsRate: 1 }));
});

await page.reload();
await page.waitForTimeout(500);
await page.screenshot({ path: path.join(shotsDir, 'demo-mobile-today.png') });

// Scroll to the calendar.
await page.locator('#view-today').evaluate((el) => { el.scrollTop = el.scrollHeight; });
await page.waitForTimeout(300);
await page.screenshot({ path: path.join(shotsDir, 'demo-mobile-calendar.png') });
await page.locator('#view-today').evaluate((el) => { el.scrollTop = 0; });

// Notes with editor and TTS.
await page.locator('.mobile-nav-btn[data-nav="notes"]').click();
await page.waitForFunction(() => document.querySelector('#view-notes').classList.contains('active'));
await page.waitForTimeout(200);
await page.locator('.note-list-item', { hasText: '基层治理' }).click();
await page.waitForTimeout(200);
await page.locator('#autoReadAllBtn').click();
await page.waitForTimeout(300);
await page.screenshot({ path: path.join(shotsDir, 'demo-mobile-notes.png') });
await page.locator('#ttsStop').click();
await page.locator('#noteBackBtn').click();

// Data view.
await page.locator('.mobile-nav-btn[data-nav="data"]').click();
await page.waitForFunction(() => document.querySelector('#view-data').classList.contains('active'));
await page.waitForTimeout(200);
await page.screenshot({ path: path.join(shotsDir, 'demo-mobile-data.png') });

// Task dialog.
await page.locator('.mobile-nav-btn[data-nav="today"]').click();
await page.waitForFunction(() => document.querySelector('#view-today').classList.contains('active'));
await page.locator('#newTaskBtn').click();
await page.locator('#taskTitleInput').fill('整理今日时政关键词');
await page.locator('#taskMinutesInput').fill('25');
await page.waitForTimeout(200);
await page.screenshot({ path: path.join(shotsDir, 'demo-mobile-task-dialog.png') });

// Overflow diagnostics.
const metrics = await page.evaluate(() => ({
  docWidth: document.documentElement.scrollWidth,
  innerWidth: window.innerWidth,
  bodyWidth: document.body.scrollWidth,
  appWidth: document.querySelector('#app').getBoundingClientRect().width,
  mobileNavVisible: getComputedStyle(document.querySelector('.mobile-nav')).display,
}));
console.log('mobile metrics:', metrics);
console.log('mobile errors:', errors);
await context.close();
await browser.close();
