import { _electron as electron } from 'playwright-core';
import http from 'node:http';
import path from 'node:path';
import fs from 'node:fs';
import assert from 'node:assert/strict';

const root = path.resolve(import.meta.dirname, '..');
fs.mkdirSync(path.join(root, 'shots'), { recursive: true });
const results = [];
const server = http.createServer((req, res) => {
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end('<title>计时测试页</title><h1>计时测试页</h1>');
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const port = server.address().port;
const profile = path.join(root, 'shots', 'electron-timer-profile');
fs.rmSync(profile, { recursive: true, force: true });
fs.mkdirSync(profile, { recursive: true });
const env = { ...process.env, YANXI_USER_DATA_DIR: profile, STUDY_CALENDAR_WINDOWED: '1' };
delete env.ELECTRON_RUN_AS_NODE;
const app = await electron.launch({ executablePath: path.join(root, 'node_modules', 'electron', 'dist', 'electron.exe'), args: ['--no-sandbox', root], env });
const page = await app.firstWindow();
await page.waitForLoadState('domcontentloaded');
await page.waitForSelector('.task-card');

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

let browserPage = null;

await step('安装可控时钟并重载，使计时器使用测试时间', async () => {
  await page.clock.install({ time: new Date() });
  await page.reload();
  await page.waitForSelector('.task-card');
  await page.waitForTimeout(300);
  assert.equal(await page.evaluate(() => window.studyCalendar.isDesktop), true);
  return await page.evaluate(() => new Date().toString());
});

await step('启动 1 分钟链接任务，打开应用内浏览器', async () => {
  await page.locator('#newTaskBtn').click();
  await page.waitForTimeout(250);
  await page.locator('#taskTitleInput').fill('计时完成测试');
  await page.locator('#taskMinutesInput').fill('1');
  await page.locator('#taskLinkInput').fill(`http://127.0.0.1:${port}/`);
  await page.locator('#taskForm button[type="submit"]').click();
  await page.waitForTimeout(200);
  const card = page.locator('.task-card', { hasText: '计时完成测试' });
  const windowPromise = app.waitForEvent('window', { timeout: 15000 });
  await card.locator('.start-btn').click();
  browserPage = await windowPromise;
  await browserPage.waitForLoadState('domcontentloaded');
  await browserPage.waitForFunction(() => document.querySelector('#pageTitle').textContent === '计时测试页', null, { timeout: 10000 });
  let closed = false;
  browserPage.on('close', () => { closed = true; });
  browserPage.__closedFlag = () => closed;
  return 'browser opened';
});

await step('快进 61 秒，计时完成但浏览器保持打开并显示提醒', async () => {
  await page.clock.fastForward(61 * 1000);
  await page.waitForTimeout(800);
  const mainState = await page.evaluate(() => ({
    doneOpen: document.querySelector('#doneDialog').open,
    focusVisible: !document.querySelector('#focusBar').hidden,
  }));
  const browserState = await browserPage.evaluate(() => ({
    noticeVisible: !document.querySelector('#notice').hidden,
    noticeText: document.querySelector('#notice').innerText,
    title: document.querySelector('#pageTitle').textContent,
  }));
  console.log('timer completion state:', { mainState, browserState });
  assert.equal(mainState.doneOpen, true);
  assert.equal(mainState.focusVisible, false);
  assert.equal(browserState.noticeVisible, true);
  assert.match(browserState.noticeText, /已完成学习/);
  const visibleWindows = await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().filter((win) => win.isVisible()).length);
  console.log('visible windows:', visibleWindows);
  return `done dialog + browser notice`;
});

await step('完成弹窗展示任务与打卡提示', async () => {
  assert.match(await page.locator('#doneTask').innerText(), /计时完成测试/);
  assert.match(await page.locator('#doneHint').innerText(), /还需要完成|可以打卡/);
  await page.screenshot({ path: path.join(root, 'shots', 'electron-done-dialog.png') });
  return 'ok';
});

await step('浏览器提醒中返回应用后完成弹窗仍在，可继续操作', async () => {
  const closed = browserPage.waitForEvent('close');
  await browserPage.locator('#noticeGoBtn').click();
  await closed;
  await page.waitForTimeout(400);
  assert.equal(await page.locator('#doneDialog').evaluate((el) => el.open), true);
  assert.match(await page.locator('#doneTask').innerText(), /计时完成测试/);
  await page.locator('#doneKeepBtn').click();
  assert.equal(await page.locator('#doneDialog').evaluate((el) => el.open), false);
  return 'ok';
});

await app.close();
server.close();
const failed = results.filter((result) => !result.ok);
console.log(`\n${results.length - failed.length}/${results.length} passed`);
if (failed.length) process.exitCode = 1;
fs.writeFileSync(path.join(root, 'shots', 'electron-timer-test-results.json'), JSON.stringify(results, null, 2));
