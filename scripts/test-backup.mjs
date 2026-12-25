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
const TASK_IDS = ['t-banyuetan', 't-xwlb', 't-rmrb', 't-xhsp', 't-rmsp', 't-interview', 't-essay', 't-written'];

async function newPage() {
  const context = await browser.newContext({ viewport: { width: 1440, height: 960 } });
  const page = await context.newPage();
  const errors = [];
  page.on('console', (msg) => { if (msg.type() === 'error' && !msg.text().includes('Failed to load resource')) errors.push('console: ' + msg.text()); });
  page.on('pageerror', (err) => errors.push('pageerror: ' + err.message));
  return { context, page, errors };
}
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
async function addNote(page, title, content) {
  await page.locator('.nav-btn[data-nav="notes"]').click();
  await page.locator('#newNoteBtn').click();
  await page.locator('#noteTitleInput').fill(title);
  await page.locator('#noteContentInput').fill(content);
  await page.waitForTimeout(500);
}

let exportPath = '';
let backupCode = '';

await step('准备源数据：打卡、新增任务、笔记与统计页', async () => {
  const { context, page, errors } = await newPage();
  await page.goto(appUrl);
  for (const id of TASK_IDS) await page.locator(`[data-task-id="${id}"] .check-btn`).click();
  await page.locator('#checkinBtn').click();
  await page.locator('#checkinDialog [data-close-dialog]').click();
  await page.locator('#newTaskBtn').click();
  await page.locator('#taskTitleInput').fill('备份测试任务');
  await page.locator('#taskMinutesInput').fill('20');
  await page.locator('#taskLinkInput').fill('https://example.com/');
  await page.locator('#taskForm button[type="submit"]').click();
  await page.waitForTimeout(100);
  await addNote(page, '备份里的笔记', '这是用于验证电脑与手机数据迁移的一篇笔记。');
  await page.locator('.nav-btn[data-nav="data"]').click();
  await page.waitForTimeout(150);
  assert.equal(await page.locator('.stat-card').count(), 4);
  assert.equal(await page.locator('.chart-col').count(), 7);
  assert.match(await page.locator('#dataStats').innerText(), /累计打卡/);
  assert.match(await page.locator('#dataStats').innerText(), /学习笔记/);
  assert.deepEqual(errors, []);
  // Keep the context open until the export happens (this step closes nothing).
  globalThis.sourceContext = context;
  globalThis.sourcePage = page;
  return '9 tasks, 1 note, 1 check-in';
});

await step('导出备份文件：下载 JSON 并包含任务/打卡/笔记/设置', async () => {
  const page = globalThis.sourcePage;
  const downloadPromise = page.waitForEvent('download');
  await page.locator('#exportBackupBtn').click();
  const download = await downloadPromise;
  exportPath = path.join(root, 'shots', 'test-backup.json');
  await download.saveAs(exportPath);
  const payload = JSON.parse(fs.readFileSync(exportPath, 'utf8'));
  assert.equal(payload.app, 'yanxi-calendar');
  assert.equal(payload.version, 1);
  assert.equal(payload.data.tasks.length, 9);
  assert.equal(payload.data.notes.length, 1);
  assert.ok(Object.keys(payload.data.checkins).length >= 1);
  assert.equal(payload.data.settings.layout.calendarSide, 'right');
  assert.ok(payload.data.records);
  const status = await page.locator('#lastBackupText').innerText();
  assert.match(status, /上次备份/);
  return `${payload.data.tasks.length} tasks`;
});

await step('生成备份码：复制/展示并可用于恢复', async () => {
  const page = globalThis.sourcePage;
  await page.locator('#exportCodeBtn').click();
  await page.waitForFunction(() => {
    const box = document.querySelector('#exportCodeBox');
    return box && (box.value.startsWith('YX1:') || box.value.startsWith('YX0:'));
  }, null, { timeout: 8000 });
  backupCode = await page.locator('#exportCodeBox').inputValue();
  assert.match(backupCode, /^YX[01]:/);
  assert.ok(backupCode.length > 40);
  fs.writeFileSync(path.join(root, 'shots', 'test-backup-code.txt'), backupCode);
  await page.locator('#exportCodeDialog [data-close-dialog]').last().click();
  return `${backupCode.length} chars`;
});

await step('合并导入：另一台设备保留自己的笔记，同时获得备份数据', async () => {
  const { context, page, errors } = await newPage();
  await page.goto(appUrl);
  await addNote(page, '本机新增笔记', '这是导入之前在这台设备上写的笔记。');
  await page.locator('.nav-btn[data-nav="data"]').click();
  await page.locator('#importFile').setInputFiles(exportPath);
  await page.waitForFunction(() => document.querySelector('#importDialog').open, null, { timeout: 5000 });
  assert.match(await page.locator('#importSummary').innerText(), /项任务/);
  await page.locator('#importDialog [data-import-mode="merge"]').click();
  await page.waitForFunction(() => !document.querySelector('#importDialog').open, null, { timeout: 5000 });
  await page.waitForTimeout(150);
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('yanxi-calendar-v1')));
  assert.equal(stored.tasks.filter((task) => !task.deletedAt).length, 9);
  assert.equal(stored.notes.filter((note) => !note.deletedAt).length, 2);
  assert.ok(stored.notes.some((note) => note.title === '本机新增笔记'));
  assert.ok(stored.notes.some((note) => note.title === '备份里的笔记'));
  assert.ok(Object.keys(stored.checkins).length >= 1);
  await page.locator('.nav-btn[data-nav="today"]').click();
  await page.waitForTimeout(100);
  assert.equal(await page.locator('.task-card').count(), 9);
  assert.equal(await page.locator('#checkinBtn').isDisabled(), true);
  assert.match(await page.locator('#checkinBtn').innerText(), /今日已打卡/);
  assert.deepEqual(errors, []);
  await context.close();
  return '9 tasks, 2 notes, check-in kept';
});

await step('覆盖导入：备份码恢复，让设备数据完全一致', async () => {
  const { context, page, errors } = await newPage();
  await page.goto(appUrl);
  await page.locator('.nav-btn[data-nav="data"]').click();
  await page.locator('#importCodeBtn').click();
  await page.locator('#importCodeBox').fill(backupCode);
  await page.locator('#readCodeBtn').click();
  await page.waitForFunction(() => document.querySelector('#importDialog').open, null, { timeout: 5000 });
  assert.match(await page.locator('#importMeta').innerText(), /备份创建于/);
  await page.locator('#importDialog [data-import-mode="replace"]').click();
  await page.waitForFunction(() => !document.querySelector('#importDialog').open, null, { timeout: 5000 });
  await page.waitForTimeout(150);
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('yanxi-calendar-v1')));
  assert.equal(stored.tasks.filter((task) => !task.deletedAt).length, 9);
  assert.equal(stored.notes.filter((note) => !note.deletedAt).length, 1);
  assert.equal(stored.notes[0].title, '备份里的笔记');
  assert.ok(Object.keys(stored.checkins).length >= 1);
  await page.locator('.nav-btn[data-nav="today"]').click();
  await page.waitForTimeout(100);
  assert.equal(await page.locator('.task-card').count(), 9);
  assert.match(await page.locator('#checkinBtn').innerText(), /今日已打卡/);
  assert.deepEqual(errors, []);
  await context.close();
  return 'exact restore';
});

await step('校验非法备份：错误文件不会被导入', async () => {
  const { context, page, errors } = await newPage();
  await page.goto(appUrl);
  await page.locator('.nav-btn[data-nav="data"]').click();
  const badPath = path.join(root, 'shots', 'not-a-backup.json');
  fs.writeFileSync(badPath, JSON.stringify({ hello: 'world' }));
  await page.locator('#importFile').setInputFiles(badPath);
  await page.waitForTimeout(250);
  assert.equal(await page.locator('#importDialog').evaluate((el) => el.open), false);
  assert.match(await page.locator('#toastRegion').innerText(), /不是研习日历|备份文件/);
  await context.close();
  globalThis.sourceContext.close();
  fs.unlinkSync(badPath);
  return 'rejected';
});

await browser.close();
const failed = results.filter((result) => !result.ok);
console.log(`\n${results.length - failed.length}/${results.length} passed`);
if (failed.length) {
  console.log(failed.map((failure) => `\n${failure.name}\n${failure.error}`).join('\n'));
  process.exitCode = 1;
}
fs.writeFileSync(path.join(root, 'shots', 'backup-test-results.json'), JSON.stringify(results, null, 2));
