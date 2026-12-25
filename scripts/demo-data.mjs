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

function installSlowSpeech() {
  window.__spoken = [];
  class FakeUtterance {
    constructor(text) {
      this.text = text; this.onend = null; this.onerror = null; this.onstart = null;
    }
  }
  Object.defineProperty(window, 'SpeechSynthesisUtterance', { value: FakeUtterance, configurable: true, writable: true });
  const synth = {
    _current: null, speaking: false, pending: false, paused: false,
    getVoices() { return [{ lang: 'zh-CN', localService: true, name: 'Fake Chinese' }]; },
    addEventListener() {}, removeEventListener() {},
    cancel() {
      const cur = this._current; this._current = null; this.speaking = false;
      if (cur) window.setTimeout(() => { try { if (cur.onerror) cur.onerror({ error: 'canceled' }); } catch { /* ignore */ } }, 0);
    },
    speak(u) {
      this._current = u; this.speaking = true; window.__spoken.push(u.text);
      window.setTimeout(() => {
        if (this._current !== u) return;
        if (u.onstart) u.onstart();
        window.setTimeout(() => {
          if (this._current !== u) return;
          this._current = null; this.speaking = false;
          if (u.onend) u.onend();
        }, 30000);
      }, 20);
    },
    pause() {}, resume() {},
  };
  Object.defineProperty(window, 'speechSynthesis', { value: synth, configurable: true, writable: true });
}

const context = await browser.newContext({ viewport: { width: 1440, height: 960 }, deviceScaleFactor: 1 });
await context.addInitScript(installSlowSpeech);
const page = await context.newPage();
const errors = [];
page.on('console', (msg) => { if (msg.type() === 'error' && !msg.text().includes('Failed to load resource')) errors.push('console: ' + msg.text()); });
page.on('pageerror', (err) => errors.push('pageerror: ' + err.message));
await page.goto(appUrl);

// Seed realistic demo data into the normal local-store shape.
await page.evaluate(() => {
  const state = JSON.parse(localStorage.getItem('yanxi-calendar-v1'));
  const target = (task, seconds) => ({ task, seconds });
  function record(task, { seconds, progress, completed = false, completedAt = null }) {
    return { seconds, progress, completed, completedAt, updatedAt: Date.now() - 1000 };
  }
  function ensureDay(key) { if (!state.records[key]) state.records[key] = {}; return state.records[key]; }
  const day = (offset) => {
    const base = new Date();
    const d = new Date(base.getFullYear(), base.getMonth(), base.getDate() + offset);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };
  const goals = { 't-banyuetan': 20, 't-xwlb': 30, 't-rmrb': 20, 't-xhsp': 15, 't-rmsp': 15, 't-interview': 30, 't-essay': 45, 't-written': 45 };
  function fillDay(offset, completedSeconds, checkin) {
    const key = day(offset);
    const dayRecords = ensureDay(key);
    for (const [id, goal] of Object.entries(completedSeconds)) {
      dayRecords[id] = record(id, { seconds: goal, progress: goal, completed: true, completedAt: Date.now() - 3600000 });
      dayRecords[id].completed = true;
    }
    if (checkin) state.checkins[key] = { at: Date.now() - 7200000, tasks: 8, completed: Object.keys(completedSeconds).length, minutes: Math.round(Object.values(completedSeconds).reduce((a, b) => a + b, 0) / 60) };
  }
  // Past days for the calendar streak and 7-day chart.
  fillDay(-8, { 't-banyuetan': 1200, 't-xwlb': 1800, 't-rmrb': 1200, 't-xhsp': 900, 't-rmsp': 900, 't-interview': 1800, 't-essay': 2700, 't-written': 2700 }, true);
  fillDay(-7, { 't-banyuetan': 1200, 't-xwlb': 1800, 't-rmrb': 1200, 't-xhsp': 900, 't-rmsp': 900, 't-interview': 1800, 't-essay': 2700, 't-written': 2700 }, true);
  fillDay(-6, { 't-banyuetan': 1100, 't-xwlb': 1750, 't-rmrb': 1100, 't-xhsp': 800, 't-rmsp': 800, 't-interview': 1600, 't-essay': 2400, 't-written': 2500 }, true);
  fillDay(-5, { 't-banyuetan': 1200, 't-xwlb': 1800, 't-rmrb': 1200, 't-xhsp': 900, 't-rmsp': 900, 't-interview': 1800, 't-essay': 2700, 't-written': 2700 }, true);
  fillDay(-4, { 't-banyuetan': 1000, 't-xwlb': 1500, 't-rmrb': 900, 't-xhsp': 700, 't-rmsp': 700, 't-interview': 1500, 't-essay': 2100, 't-written': 2300 }, true);
  fillDay(-3, { 't-banyuetan': 1200, 't-xwlb': 1800, 't-rmrb': 1200, 't-xhsp': 900, 't-rmsp': 900, 't-interview': 1800, 't-essay': 2700, 't-written': 2700 }, true);
  fillDay(-2, { 't-banyuetan': 1150, 't-xwlb': 1800, 't-rmrb': 1200, 't-xhsp': 900, 't-rmsp': 900, 't-interview': 1800, 't-essay': 2700, 't-written': 2700 }, true);
  fillDay(-1, { 't-banyuetan': 1200, 't-xwlb': 1800, 't-rmrb': 1200, 't-xhsp': 900, 't-rmsp': 900, 't-interview': 1800, 't-essay': 2700, 't-written': 2700 }, true);

  // Today: four completed, one active, some partial.
  const today = day(0);
  const records = ensureDay(today);
  records['t-banyuetan'] = record('t-banyuetan', { seconds: 1200, progress: 1200, completed: true, completedAt: Date.now() - 5400000 });
  records['t-xwlb'] = record('t-xwlb', { seconds: 1800, progress: 1800, completed: true, completedAt: Date.now() - 4200000 });
  records['t-rmrb'] = record('t-rmrb', { seconds: 1200, progress: 1200, completed: true, completedAt: Date.now() - 3000000 });
  records['t-xhsp'] = record('t-xhsp', { seconds: 900, progress: 900, completed: true, completedAt: Date.now() - 1800000 });
  records['t-rmsp'] = record('t-rmsp', { seconds: 240, progress: 240, completed: false });
  records['t-interview'] = record('t-interview', { seconds: 300, progress: 300, completed: false });
  localStorage.setItem('yanxi-calendar-v1', JSON.stringify(state));

  const note = (id, title, content, hoursAgo) => ({
    id, title, content, createdAt: Date.now() - hoursAgo * 3600000, updatedAt: Date.now() - hoursAgo * 3600000, deletedAt: null,
  });
  state.notes = [
    note('n-demo-1', '基层治理要下“绣花功夫”', '今天读人民日报评论，最有感触的是“基层治理要下绣花功夫”。\n\n关键不在口号，而在把一件事做细：一张清单、一次回访、一个闭环。申论写作时，可以把这个思路用到“对策题”里，避免空泛。\n\n积累表达：把群众的小事当作自己的大事，把治理的难点变成工作的支点。', 3),
    note('n-demo-2', '新华时评：把调查研究做深做实', '调查研究不是“坐着车子转、隔着玻璃看”，而是要真正沉下去，听真话、察实情。\n\n面试答题时，遇到组织计划题，可以把“调研前—调研中—调研后”作为框架，体现问题意识和结果导向。', 7),
    note('n-demo-3', '半月谈：青年与乡村', '读半月谈关于青年返乡的报道，记下一个观点：乡村不是退路，而是另一种可能。\n\n可以用在申论大作文的结尾：让青年与乡村双向奔赴，让青春在希望的田野上扎根。', 26),
  ];
  state.notes[0].updatedAt = Date.now() - 30 * 60000;
  state.checkins[today] = undefined;
  delete state.checkins[today];
  state.settings.notifyAsked = true;
  state.settings.autoFullscreen = false;
  state.settings.notify = false;
  localStorage.setItem('yanxi-calendar-v1', JSON.stringify(state));
  localStorage.setItem('yanxi-calendar-ui-v1', JSON.stringify({ selectedNoteId: 'n-demo-1', ttsRate: 1 }));
  localStorage.setItem('yanxi-calendar-timer-v1', JSON.stringify({
    taskId: 't-interview', date: today, accumulated: 120, runningSince: Date.now() - 30000,
  }));
});

await page.reload();
await page.waitForTimeout(500);
await page.screenshot({ path: path.join(shotsDir, 'demo-today.png') });

// Notes with the TTS player visible and paused.
await page.locator('.nav-btn[data-nav="notes"]').click();
await page.waitForFunction(() => document.querySelector('#view-notes').classList.contains('active'));
await page.locator('.note-list-item', { hasText: '基层治理' }).click();
await page.locator('#autoReadAllBtn').click();
await page.waitForTimeout(250);
await page.locator('#ttsPlay').click();
await page.waitForTimeout(200);
await page.screenshot({ path: path.join(shotsDir, 'demo-notes.png') });

// Data view.
await page.locator('.nav-btn[data-nav="data"]').click();
await page.waitForFunction(() => document.querySelector('#view-data').classList.contains('active'));
await page.waitForTimeout(250);
await page.screenshot({ path: path.join(shotsDir, 'demo-data.png') });

// Task dialog.
await page.locator('.nav-btn[data-nav="today"]').click();
await page.waitForFunction(() => document.querySelector('#view-today').classList.contains('active'));
await page.locator('#newTaskBtn').click();
await page.locator('#taskTitleInput').fill('整理今日时政关键词');
await page.locator('#taskMinutesInput').fill('25');
await page.locator('#taskLinkInput').fill('https://www.people.com.cn/');
await page.waitForTimeout(150);
await page.screenshot({ path: path.join(shotsDir, 'demo-task-dialog.png') });
await page.locator('#taskDialog [data-close-dialog]').last().click();

// Layout drawer.
await page.locator('#layoutBtn').click();
await page.waitForTimeout(150);
await page.screenshot({ path: path.join(shotsDir, 'demo-layout.png') });
await page.locator('#layoutDialog [data-close-dialog]').last().click();

console.log('demo screenshots written; errors:', errors);
await context.close();
await browser.close();
