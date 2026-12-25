import { chromium } from 'playwright-core';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import fs from 'node:fs';

const root = path.resolve(import.meta.dirname, '..');
const appUrl = pathToFileURL(path.join(root, 'app/index.html')).href;
const edge = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const browser = await chromium.launch({ executablePath: edge, headless: true });
const context = await browser.newContext({ viewport: { width: 1440, height: 960 } });
const page = await context.newPage();
await page.goto(appUrl);
await page.evaluate(() => {
  const state = JSON.parse(localStorage.getItem('yanxi-calendar-v1'));
  const base = new Date();
  const day = (offset) => {
    const d = new Date(base.getFullYear(), base.getMonth(), base.getDate() + offset);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };
  const goals = { 't-banyuetan': 1200, 't-xwlb': 1800, 't-rmrb': 1200, 't-xhsp': 900, 't-rmsp': 900, 't-interview': 1800, 't-essay': 2700, 't-written': 2700 };
  const makeRecord = (seconds) => ({ seconds, progress: seconds, completed: true, completedAt: Date.now() - 3600000, updatedAt: Date.now() - 1000 });
  for (let offset = -8; offset <= -1; offset += 1) {
    const key = day(offset);
    state.records[key] = {};
    for (const [id, seconds] of Object.entries(goals)) state.records[key][id] = makeRecord(seconds);
    state.checkins[key] = { at: Date.now() - 7200000, tasks: 8, completed: 8, minutes: 220 };
  }
  const today = day(0);
  state.records[today] = {};
  for (const [id, seconds] of Object.entries(goals)) state.records[today][id] = makeRecord(seconds);
  delete state.checkins[today];
  state.settings.autoFullscreen = false;
  state.settings.notify = false;
  localStorage.setItem('yanxi-calendar-v1', JSON.stringify(state));
});
await page.reload();
await page.waitForSelector('.task-card');
await page.waitForTimeout(400);
await page.locator('#checkinBtn').click();
await page.waitForTimeout(700);
await page.screenshot({ path: path.join(root, 'shots', 'demo-checkin.png') });
console.log('checkin screenshot written');
await context.close();
await browser.close();
