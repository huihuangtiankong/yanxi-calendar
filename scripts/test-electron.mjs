import { _electron as electron } from 'playwright-core';
import http from 'node:http';
import path from 'node:path';
import fs from 'node:fs';
import assert from 'node:assert/strict';

const root = path.resolve(import.meta.dirname, '..');
fs.mkdirSync(path.join(root, 'shots'), { recursive: true });
const results = [];
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const server = http.createServer((req, res) => {
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  if (req.url.startsWith('/page2')) {
    res.end('<!doctype html><html><head><meta charset="utf-8"><title>第二页 · 本地阅读</title></head><body><h1>第二页</h1><p>这是应用内浏览器测试的第二个页面。</p></body></html>');
  } else {
    res.end('<!doctype html><html><head><meta charset="utf-8"><title>本地阅读测试</title><style>body{font-family:"Microsoft YaHei",sans-serif;padding:56px;background:#fffdf8;color:#1e2b28}h1{font-size:32px;color:#1d5c4f}p{line-height:1.8}a{color:#b96532;font-weight:700}</style></head><body><h1>本地阅读测试</h1><p>这是研习日历「应用内浏览器」的测试网页。</p><p><a id="next" href="/page2">前往第二页</a></p></body></html>');
  }
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const port = server.address().port;
const testUrl = `http://127.0.0.1:${port}/`;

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

function launchEnv(profile) {
  const env = { ...process.env, YANXI_USER_DATA_DIR: profile, STUDY_CALENDAR_WINDOWED: '1' };
  delete env.ELECTRON_RUN_AS_NODE;
  delete env.ELECTRON_NO_ATTACH_CONSOLE;
  return env;
}

const profile = path.join(root, 'shots', 'electron-profile');
fs.rmSync(profile, { recursive: true, force: true });
fs.mkdirSync(profile, { recursive: true });
const app = await electron.launch({
  executablePath: path.join(root, 'node_modules', 'electron', 'dist', 'electron.exe'),
  args: ['--no-sandbox', root],
  env: launchEnv(profile),
  timeout: 60000,
});
const page = await app.firstWindow({ timeout: 30000 });
const errors = [];
page.on('console', (msg) => { if (msg.type() === 'error' && !msg.text().includes('Failed to load resource')) errors.push('console: ' + msg.text()); });
page.on('pageerror', (err) => errors.push('pageerror: ' + err.message));
await page.waitForLoadState('domcontentloaded');
await page.waitForSelector('.task-card');
await page.waitForTimeout(500);

let browserPage = null;

await step('Electron 主窗口加载：桥接、默认任务与字体资源', async () => {
  assert.equal(await page.title(), '研习日历 · 今日学习');
  assert.equal(await page.locator('.task-card').count(), 8);
  const bridge = await page.evaluate(async () => ({
    desktop: Boolean(window.studyCalendar && window.studyCalendar.isDesktop),
    platform: window.studyCalendar && window.studyCalendar.platform,
    isFullscreen: window.studyCalendar && window.studyCalendar.isFullscreen ? await window.studyCalendar.isFullscreen() : null,
  }));
  assert.equal(bridge.desktop, true);
  assert.equal(bridge.isFullscreen, false);
  const tts = await page.evaluate(() => ({
    supported: typeof window.speechSynthesis !== 'undefined' && typeof window.SpeechSynthesisUtterance !== 'undefined',
    voices: typeof window.speechSynthesis !== 'undefined' ? window.speechSynthesis.getVoices().map((voice) => `${voice.lang}:${voice.name}`).slice(0, 8) : [],
  }));
  await page.screenshot({ path: path.join(root, 'shots', 'electron-main.png') });
  return `platform=${bridge.platform}; TTS=${tts.supported} (${tts.voices.length} voices)`;
});

await step('新建本地链接任务并打开应用内浏览器窗口', async () => {
  await page.locator('#newTaskBtn').click();
  await page.locator('#taskTitleInput').fill('本地阅读页面');
  await page.locator('#taskMinutesInput').fill('20');
  await page.locator('#taskLinkInput').fill(testUrl);
  await page.locator('#taskForm button[type="submit"]').click();
  await page.waitForTimeout(200);
  const card = page.locator('.task-card', { hasText: '本地阅读页面' });
  assert.equal(await card.count(), 1);
  const windowPromise = app.waitForEvent('window', { timeout: 15000 });
  await card.locator('.start-btn').click();
  browserPage = await windowPromise;
  await browserPage.waitForLoadState('domcontentloaded');
  await browserPage.waitForSelector('#view');
  await browserPage.waitForFunction(() => {
    const title = document.querySelector('#pageTitle');
    return title && title.textContent === '本地阅读测试';
  }, null, { timeout: 15000 });
  const guestInfo = await app.evaluate(async ({ webContents }) => {
    const guest = webContents.getAllWebContents().find((contents) => contents.getType() === 'webview');
    return guest ? { url: guest.getURL(), title: guest.getTitle() } : null;
  });
  assert.ok(guestInfo, '应存在 webview 访客页面');
  assert.match(guestInfo.url, /^http:\/\/127\.0\.0\.1:/);
  assert.equal(guestInfo.title, '本地阅读测试');
  assert.equal(await page.locator('#focusBar').isVisible(), true);
  await browserPage.waitForTimeout(450);
  await browserPage.screenshot({ path: path.join(root, 'shots', 'electron-browser.png') });
  return `guest=${guestInfo.title}`;
});

await step('应用内浏览器：网页内跳转、工具栏标题与后退', async () => {
  const linkRect = await app.evaluate(async ({ webContents }) => {
    const guest = webContents.getAllWebContents().find((contents) => contents.getType() === 'webview');
    return JSON.parse(await guest.executeJavaScript('JSON.stringify(document.getElementById("next").getBoundingClientRect())'));
  });
  await app.evaluate(async ({ webContents }, rect) => {
    const guest = webContents.getAllWebContents().find((contents) => contents.getType() === 'webview');
    guest.focus();
    const x = Math.round(rect.x + rect.width / 2);
    const y = Math.round(rect.y + rect.height / 2);
    guest.sendInputEvent({ type: 'mouseMove', x, y });
    guest.sendInputEvent({ type: 'mouseDown', x, y, button: 'left', clickCount: 1 });
    guest.sendInputEvent({ type: 'mouseUp', x, y, button: 'left', clickCount: 1 });
  }, linkRect);
  await browserPage.waitForFunction(() => document.querySelector('#pageTitle').textContent === '第二页 · 本地阅读', null, { timeout: 10000 });
  assert.match(await browserPage.locator('#pageUrl').innerText(), /page2/);
  await browserPage.waitForFunction(() => !document.querySelector('#backBtn').disabled, null, { timeout: 5000 });
  await browserPage.locator('#backBtn').click();
  await browserPage.waitForFunction(() => document.querySelector('#pageTitle').textContent === '本地阅读测试', null, { timeout: 10000 });
  return 'navigation + title + back';
});

await step('计时完成提醒：浏览器内显示完成条，可返回学习日历', async () => {
  await page.evaluate(() => window.studyCalendar.notifyCompletion({ title: '已完成学习', body: '本地阅读页面 · 20 分钟', taskTitle: '本地阅读页面' }));
  await browserPage.waitForFunction(() => !document.querySelector('#notice').hidden, null, { timeout: 5000 });
  assert.match(await browserPage.locator('#notice').innerText(), /已完成学习/);
  await browserPage.waitForTimeout(350);
  await browserPage.screenshot({ path: path.join(root, 'shots', 'electron-browser-notice.png') });
  const closed = browserPage.waitForEvent('close', { timeout: 5000 });
  await browserPage.locator('#noticeGoBtn').click();
  await closed;
  await sleep(300);
  const visible = await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().filter((win) => win.isVisible()).length);
  assert.equal(visible, 1);
  assert.equal(await page.locator('#focusBar').isVisible(), true);
  await page.locator('#focusStop').click();
  return 'notice + back';
});

await step('备份保存对话框（测试桩）：导出文件写入磁盘', async () => {
  const backupFile = path.join(root, 'shots', 'electron-backup.json');
  fs.rmSync(backupFile, { force: true });
  await app.evaluate(({ dialog }, filePath) => {
    dialog.showSaveDialog = async () => ({ canceled: false, filePath });
  }, backupFile);
  await page.locator('.nav-btn[data-nav="data"]').click();
  await page.waitForFunction(() => document.querySelector('#view-data').classList.contains('active'));
  await page.locator('#exportBackupBtn').click();
  for (let i = 0; i < 30; i += 1) {
    if (fs.existsSync(backupFile)) break;
    await sleep(200);
  }
  assert.equal(fs.existsSync(backupFile), true);
  const payload = JSON.parse(fs.readFileSync(backupFile, 'utf8'));
  assert.equal(payload.app, 'yanxi-calendar');
  assert.equal(payload.data.tasks.length, 9);
  assert.match(await page.locator('#lastBackupText').innerText(), /上次备份/);
  return `${payload.data.tasks.length} tasks`;
});

await step('全屏切换：主窗口可进入并退出全屏', async () => {
  const before = await app.evaluate(({ BrowserWindow }) => {
    const win = BrowserWindow.getAllWindows().find((item) => item.webContents.getURL().includes('index.html'));
    return win ? win.isFullScreen() : null;
  });
  assert.equal(before, false);
  await page.locator('#fullscreenBtnData').click();
  await sleep(500);
  const entered = await app.evaluate(({ BrowserWindow }) => {
    const win = BrowserWindow.getAllWindows().find((item) => item.webContents.getURL().includes('index.html'));
    return win ? win.isFullScreen() : null;
  });
  assert.equal(entered, true);
  await page.locator('#fullscreenBtnData').click();
  await sleep(500);
  const left = await app.evaluate(({ BrowserWindow }) => {
    const win = BrowserWindow.getAllWindows().find((item) => item.webContents.getURL().includes('index.html'));
    return win ? win.isFullScreen() : null;
  });
  assert.equal(left, false);
  return 'enter + exit';
});

await app.close();
await new Promise((resolve) => server.close(resolve));

// Second launch: verify the default launch is full-screen.
await step('默认启动：应用打开时处于全屏', async () => {
  const profile2 = path.join(root, 'shots', 'electron-profile-default');
  fs.rmSync(profile2, { recursive: true, force: true });
  fs.mkdirSync(profile2, { recursive: true });
  const env = launchEnv(profile2);
  delete env.STUDY_CALENDAR_WINDOWED;
  const app2 = await electron.launch({
    executablePath: path.join(root, 'node_modules', 'electron', 'dist', 'electron.exe'),
    args: ['--no-sandbox', root],
    env,
    timeout: 60000,
  });
  const page2 = await app2.firstWindow({ timeout: 30000 });
  await page2.waitForLoadState('domcontentloaded');
  await sleep(700);
  const isFull = await app2.evaluate(({ BrowserWindow }) => {
    const win = BrowserWindow.getAllWindows().find((item) => item.webContents.getURL().includes('index.html'));
    return win ? win.isFullScreen() : null;
  });
  assert.equal(isFull, true);
  await app2.close();
  return 'fullscreen by default';
});

const failed = results.filter((result) => !result.ok);
console.log(`\n${results.length - failed.length}/${results.length} passed`);
if (failed.length) {
  console.log(failed.map((failure) => `\n${failure.name}\n${failure.error}`).join('\n'));
  process.exitCode = 1;
}
fs.writeFileSync(path.join(root, 'shots', 'electron-test-results.json'), JSON.stringify(results, null, 2));
