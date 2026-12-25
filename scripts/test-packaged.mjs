import { _electron as electron } from 'playwright-core';
import path from 'node:path';
import fs from 'node:fs';
import assert from 'node:assert/strict';

const root = path.resolve(import.meta.dirname, '..');
fs.mkdirSync(path.join(root, 'shots'), { recursive: true });
const exe = path.join(root, 'release', '研习日历-win32-x64', '研习日历.exe');
const profile = path.join(root, 'shots', 'packaged-profile');
fs.rmSync(profile, { recursive: true, force: true });
fs.mkdirSync(profile, { recursive: true });
const env = { ...process.env, YANXI_USER_DATA_DIR: profile, STUDY_CALENDAR_WINDOWED: '1' };
delete env.ELECTRON_RUN_AS_NODE;
const app = await electron.launch({ executablePath: exe, args: ['--no-sandbox'], env, timeout: 60000 });
const page = await app.firstWindow({ timeout: 30000 });
await page.waitForSelector('.task-card', { timeout: 20000 });
const info = await page.evaluate(() => ({
  title: document.title,
  tasks: document.querySelectorAll('.task-card').length,
  desktop: Boolean(window.studyCalendar && window.studyCalendar.isDesktop),
  packaged: true,
}));
assert.equal(info.title, '研习日历 · 今日学习');
assert.equal(info.tasks, 8);
assert.equal(info.desktop, true);
const versions = await app.evaluate(({ app }) => ({ name: app.getName(), version: app.getVersion(), packaged: app.isPackaged, userData: app.getPath('userData') }));
console.log('packaged app:', info, versions);
await page.screenshot({ path: path.join(root, 'shots', 'packaged-main.png') });
await app.close();
