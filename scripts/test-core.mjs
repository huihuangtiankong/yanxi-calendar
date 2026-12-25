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

async function newPage(options = {}) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 960 }, acceptDownloads: true, ...options });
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
const TASK_IDS = ['t-banyuetan', 't-xwlb', 't-rmrb', 't-xhsp', 't-rmsp', 't-interview', 't-essay', 't-written'];

await step('初始页面：8 个默认任务、日历在右侧、无脚本错误', async () => {
  const { context, page, errors } = await newPage();
  await page.goto(appUrl);
  await assert.equal(await page.locator('.task-card').count(), 8);
  assert.equal(await page.locator('#todayWorkspace').getAttribute('data-calendar-side'), 'right');
  assert.equal(await page.locator('.calendar-weekdays span').count(), 7);
  assert.equal(await page.locator('#checkinBtn').isDisabled(), true);
  assert.equal(await page.locator('#taskCount').innerText(), '0 / 8');
  assert.deepEqual(errors, []);
  await context.close();
  return 'ok';
});

await step('计时完成：开始书本任务，时间到弹出完成提醒', async () => {
  const { context, page, errors } = await newPage();
  await page.clock.install({ time: new Date('2026-12-25T10:00:00+08:00') });
  await page.goto(appUrl);
  await page.locator('[data-task-id="t-interview"] .start-btn').click();
  assert.equal(await page.locator('#focusBar').isVisible(), true);
  assert.equal(await page.locator('#focusTitle').innerText(), '面试题目学习');
  assert.equal(await page.locator('#focusTime').innerText(), '30:00');
  await page.clock.fastForward(5 * 60 * 1000);
  assert.equal(await page.locator('#focusTime').innerText(), '25:00');
  await page.clock.fastForward(25 * 60 * 1000 + 1200);
  assert.equal(await page.locator('#doneDialog').evaluate((el) => el.open), true);
  assert.match(await page.locator('#doneTask').innerText(), /面试题目学习/);
  assert.equal(await page.locator('#doneCheckinBtn').isVisible(), false);
  assert.equal(await page.locator('[data-task-id="t-interview"]').evaluate((el) => el.classList.contains('is-done')), true);
  assert.equal(await page.locator('#focusBar').isVisible(), false);
  assert.match(await page.locator('#taskCount').innerText(), /^1 \/ 8$/);
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('yanxi-calendar-v1')));
  assert.equal(stored.records['2026-12-25']['t-interview'].completed, true);
  assert.ok(stored.records['2026-12-25']['t-interview'].seconds >= 1800);
  await page.locator('#doneKeepBtn').click();
  assert.equal(await page.locator('#doneDialog').evaluate((el) => el.open), false);
  assert.deepEqual(errors, []);
  await context.close();
  return 'dialog + persistence';
});

await step('暂停/继续：暂停期间不计时，继续后按剩余时间完成', async () => {
  const { context, page, errors } = await newPage();
  await page.clock.install({ time: new Date('2026-12-25T10:00:00+08:00') });
  await page.goto(appUrl);
  await page.locator('[data-task-id="t-interview"] .start-btn').click();
  await page.clock.fastForward(5 * 60 * 1000);
  await page.locator('#focusToggle').click();
  assert.equal(await page.locator('#focusBar').evaluate((el) => el.classList.contains('is-paused')), true);
  assert.equal(await page.locator('#focusToggle').getAttribute('aria-label'), '继续计时');
  const pausedTime = await page.locator('#focusTime').innerText();
  await page.clock.fastForward(10 * 60 * 1000);
  assert.equal(await page.locator('#focusTime').innerText(), pausedTime);
  assert.equal(await page.locator('#doneDialog').evaluate((el) => el.open), false);
  await page.locator('#focusToggle').click();
  await page.clock.fastForward(25 * 60 * 1000 + 1200);
  assert.equal(await page.locator('#doneDialog').evaluate((el) => el.open), true);
  await page.locator('#doneKeepBtn').click();
  assert.deepEqual(errors, []);
  await context.close();
  return 'paused at ' + pausedTime;
});

await step('关闭或刷新时自动暂停计时，重新打开后可继续', async () => {
  const { context, page, errors } = await newPage();
  await page.clock.install({ time: new Date('2026-12-25T10:00:00+08:00') });
  await page.goto(appUrl);
  await page.locator('[data-task-id="t-interview"] .start-btn').click();
  await page.clock.fastForward(5 * 60 * 1000);
  await page.reload();
  await page.waitForSelector('.task-card');
  assert.equal(await page.locator('#focusBar').isVisible(), true);
  assert.equal(await page.locator('#focusBar').evaluate((el) => el.classList.contains('is-paused')), true);
  assert.equal(await page.locator('#focusTime').innerText(), '25:00');
  await page.locator('#focusToggle').click();
  assert.equal(await page.locator('#focusBar').evaluate((el) => el.classList.contains('is-paused')), false);
  await page.clock.fastForward(25 * 60 * 1000 + 1200);
  assert.equal(await page.locator('#doneDialog').evaluate((el) => el.open), true);
  await page.locator('#doneKeepBtn').click();
  assert.deepEqual(errors, []);
  await context.close();
  return 'paused on pagehide, resumed after reload';
});

await step('任务切换：确认后结束旧任务计时并开始新任务', async () => {
  const { context, page, errors } = await newPage();
  await page.clock.install({ time: new Date('2026-12-25T10:00:00+08:00') });
  await page.goto(appUrl);
  await page.locator('[data-task-id="t-interview"] .start-btn').click();
  await page.clock.fastForward(60 * 1000);
  await page.locator('[data-task-id="t-essay"] .start-btn').click();
  assert.equal(await page.locator('#confirmDialog').evaluate((el) => el.open), true);
  assert.match(await page.locator('#confirmTitle').innerText(), /切换学习任务/);
  await page.locator('#confirmCancelBtn').click();
  assert.equal(await page.locator('#focusTitle').innerText(), '面试题目学习');
  assert.equal(await page.locator('#focusBar').evaluate((el) => el.classList.contains('is-paused')), false);
  await page.locator('[data-task-id="t-essay"] .start-btn').click();
  await page.locator('#confirmOkBtn').click();
  await page.waitForTimeout(100);
  assert.equal(await page.locator('#focusTitle').innerText(), '申论学习');
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('yanxi-calendar-v1')));
  assert.ok(stored.records['2026-12-25']['t-interview'].progress > 0);
  await page.locator('#focusStop').click();
  assert.deepEqual(errors, []);
  await context.close();
  return 'ok';
});

await step('每日打卡：完成全部任务后可打卡一次，日历标记并持久化', async () => {
  const { context, page, errors } = await newPage();
  await page.clock.install({ time: new Date('2026-12-25T10:00:00+08:00') });
  await page.goto(appUrl);
  for (const id of TASK_IDS) await page.locator(`[data-task-id="${id}"] .check-btn`).click();
  assert.equal(await page.locator('#checkinBtn').isDisabled(), false);
  assert.match(await page.locator('#checkinBtn').innerText(), /今日打卡/);
  await page.locator('#checkinBtn').click();
  assert.equal(await page.locator('#checkinDialog').evaluate((el) => el.open), true);
  assert.equal(await page.locator('.confetti i').count(), 34);
  await page.locator('#checkinDialog [data-close-dialog]').click();
  assert.equal(await page.locator('#checkinBtn').isDisabled(), true);
  assert.match(await page.locator('#checkinBtn').innerText(), /今日已打卡/);
  assert.equal(await page.locator('.cal-day.is-today.is-checked').count(), 1);
  assert.match(await page.locator('#calDetail').innerText(), /已打卡/);
  await page.reload();
  assert.equal(await page.locator('.cal-day.is-today.is-checked').count(), 1);
  await page.locator('.cal-day.is-today').click();
  assert.match(await page.locator('#calDetail').innerText(), /已打卡/);
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('yanxi-calendar-v1')));
  assert.ok(stored.checkins['2026-12-25']);
  assert.deepEqual(errors, []);
  await context.close();
  return 'ok';
});

await step('应用内网页：点击链接任务打开内置网页并同时计时', async () => {
  const { context, page, errors } = await newPage();
  await page.route(/^https?:\/\//, (route) => route.abort());
  await page.clock.install({ time: new Date('2026-12-25T10:00:00+08:00') });
  await page.goto(appUrl);
  await page.locator('[data-task-id="t-banyuetan"] .start-btn').click();
  await page.waitForTimeout(150);
  assert.equal(await page.locator('#browserOverlay').isVisible(), true);
  // The browser (PWA) edition detects known frame-blocking sites and shows
  // the in-app fallback panel instead of a blank iframe.
  assert.equal(await page.locator('#browserFallback').isVisible(), true);
  assert.equal(await page.locator('#focusBar').isVisible(), true);
  await page.locator('#browserClose').click();
  assert.equal(await page.locator('#browserOverlay').isVisible(), false);
  assert.equal(await page.locator('#focusBar').isVisible(), true);
  await page.locator('#focusStop').click();
  assert.deepEqual(errors, []);
  await context.close();
  return 'overlay + timer';
});

await step('任务管理：新建、编辑、删除与校验', async () => {
  const { context, page, errors } = await newPage();
  await page.goto(appUrl);
  await page.locator('#newTaskBtn').click();
  await page.locator('#taskForm button[type="submit"]').click();
  assert.match(await page.locator('#taskFormError').innerText(), /任务名称/);
  await page.locator('#taskTitleInput').fill('晨读时评');
  await page.locator('#taskMinutesInput').fill('20');
  await page.locator('#taskLinkInput').fill('example.com');
  await page.locator('#taskForm button[type="submit"]').click();
  await page.waitForTimeout(100);
  assert.equal(await page.locator('.task-card').count(), 9);
  let card = page.locator('.task-card', { hasText: '晨读时评' });
  assert.equal(await card.count(), 1);
  await card.locator('.more-btn').click();
  await page.locator('#taskMenu [data-menu-action="edit"]').click();
  assert.equal(await page.locator('#taskTitleInput').inputValue(), '晨读时评');
  assert.equal(await page.locator('#taskLinkInput').inputValue(), 'https://example.com/');
  await page.locator('#taskTitleInput').fill('晚间书桌');
  await page.locator('#taskMinutesInput').fill('25');
  await page.locator('#taskModeSeg [data-mode="book"]').click();
  await page.locator('#taskBookInput').fill('时评精选');
  await page.locator('#taskForm button[type="submit"]').click();
  await page.waitForTimeout(100);
  card = page.locator('.task-card', { hasText: '晚间书桌' });
  assert.equal(await card.count(), 1);
  assert.match(await card.innerText(), /25 分钟/);
  assert.match(await card.innerText(), /书本学习/);
  await card.locator('.more-btn').click();
  await page.locator('#taskMenu [data-menu-action="delete"]').click();
  assert.equal(await page.locator('#confirmDialog').evaluate((el) => el.open), true);
  await page.locator('#confirmOkBtn').click();
  await page.waitForTimeout(100);
  assert.equal(await page.locator('.task-card').count(), 8);
  assert.equal(await page.locator('.task-card', { hasText: '晚间书桌' }).count(), 0);
  assert.deepEqual(errors, []);
  await context.close();
  return 'CRUD';
});

await step('布局调整：日历位置、宽度、密度与侧边栏折叠持久化', async () => {
  const { context, page, errors } = await newPage();
  await page.goto(appUrl);
  await page.locator('#layoutBtn').click();
  await page.locator('#layoutSideSeg [data-side="left"]').click();
  assert.equal(await page.locator('#todayWorkspace').getAttribute('data-calendar-side'), 'left');
  await page.locator('#layoutWidthRange').evaluate((el) => { el.value = '430'; el.dispatchEvent(new Event('input', { bubbles: true })); });
  await page.locator('#layoutDensitySeg [data-density="compact"]').click();
  await page.locator('#sidebarCollapseToggle').check();
  assert.equal(await page.locator('#app').evaluate((el) => el.classList.contains('sidebar-collapsed')), true);
  assert.equal(await page.locator('#app').getAttribute('data-density'), 'compact');
  await page.locator('#layoutDialog [data-close-dialog]').last().click();
  await page.reload();
  assert.equal(await page.locator('#todayWorkspace').getAttribute('data-calendar-side'), 'left');
  assert.equal(await page.locator('#todayWorkspace').evaluate((el) => el.style.getPropertyValue('--calendar-width')), '430px');
  assert.equal(await page.locator('#app').getAttribute('data-density'), 'compact');
  assert.equal(await page.locator('#app').evaluate((el) => el.classList.contains('sidebar-collapsed')), true);
  await page.locator('#layoutBtn').click();
  await page.locator('#resetLayoutBtn').click();
  await page.locator('#layoutDialog [data-close-dialog]').last().click();
  assert.equal(await page.locator('#todayWorkspace').getAttribute('data-calendar-side'), 'right');
  assert.deepEqual(errors, []);
  await context.close();
  return 'persisted';
});

await contextCloseAll();
async function contextCloseAll() {
  await browser.close();
  const failed = results.filter((result) => !result.ok);
  console.log(`\n${results.length - failed.length}/${results.length} passed`);
  if (failed.length) {
    console.log(failed.map((failure) => `\n${failure.name}\n${failure.error}`).join('\n'));
    process.exitCode = 1;
  }
  fs.writeFileSync(path.join(root, 'shots', 'core-test-results.json'), JSON.stringify(results, null, 2));
}
