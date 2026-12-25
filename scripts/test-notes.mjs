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
  class FakeUtterance {
    constructor(text) {
      this.text = text; this.lang = ''; this.rate = 1; this.pitch = 1; this.volume = 1; this.voice = null;
      this.onstart = null; this.onend = null; this.onerror = null;
    }
  }
  Object.defineProperty(window, 'SpeechSynthesisUtterance', { value: FakeUtterance, configurable: true, writable: true });
  const synth = {
    _current: null, speaking: false, pending: false, paused: false,
    getVoices() { return [{ lang: 'zh-CN', localService: true, name: 'Fake Chinese', default: true }]; },
    addEventListener() {}, removeEventListener() {},
    cancel() {
      const current = this._current; this._current = null; this.speaking = false; this.pending = false;
      if (current) window.setTimeout(() => { try { if (typeof current.onerror === 'function') current.onerror({ error: 'canceled' }); } catch { /* ignore */ } }, 0);
    },
    speak(utterance) {
      this._current = utterance; this.speaking = true; window.__spoken.push(utterance.text);
      window.setTimeout(() => {
        if (this._current !== utterance) return;
        if (typeof utterance.onstart === 'function') utterance.onstart();
        window.setTimeout(() => {
          if (this._current !== utterance) return;
          this._current = null; this.speaking = false;
          if (typeof utterance.onend === 'function') utterance.onend();
        }, 35);
      }, 15);
    },
    pause() { this.paused = true; },
    resume() { this.paused = false; },
  };
  Object.defineProperty(window, 'speechSynthesis', { value: synth, configurable: true, writable: true });
}

function installFailingSpeechStub() {
  class FakeUtterance { constructor(text) { this.text = text; this.onstart = null; this.onend = null; this.onerror = null; } }
  Object.defineProperty(window, 'SpeechSynthesisUtterance', { value: FakeUtterance, configurable: true, writable: true });
  const synth = {
    getVoices() { return [{ lang: 'zh-CN', localService: true, name: 'Fake Chinese' }]; },
    addEventListener() {}, removeEventListener() {},
    cancel() {},
    speak(utterance) { window.setTimeout(() => { if (typeof utterance.onerror === 'function') utterance.onerror({ error: 'synthesis-failed' }); }, 5); },
    pause() {}, resume() {},
  };
  Object.defineProperty(window, 'speechSynthesis', { value: synth, configurable: true, writable: true });
}

async function newPage() {
  const context = await browser.newContext({ viewport: { width: 1440, height: 960 } });
  await context.addInitScript(installSpeechStub);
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

let context;
let page;
let errors;

await step('导航到笔记页：空状态与新建按钮', async () => {
  ({ context, page, errors } = await newPage());
  await page.goto(appUrl);
  await page.locator('.nav-btn[data-nav="notes"]').click();
  await page.waitForFunction(() => document.querySelector('#view-notes').classList.contains('active'));
  assert.equal(await page.locator('#view-notes').evaluate((el) => el.classList.contains('active')), true);
  assert.equal(await page.locator('#noteCount').innerText(), '0');
  assert.equal(await page.locator('#noteEmpty').isVisible(), true);
  assert.equal(await page.locator('#notesListEmpty').isVisible(), true);
  return 'ok';
});

await step('新建笔记、自动保存、搜索与持久化', async () => {
  await page.locator('#newNoteBtn').click();
  assert.equal(await page.locator('#noteEditor').isVisible(), true);
  await page.locator('#noteTitleInput').fill('第一篇：晨读');
  await page.locator('#noteContentInput').fill('清晨读人民日报。把读到的好句子记下来。');
  await page.waitForTimeout(80);
  await page.locator('#newNoteBtn').click();
  await page.locator('#noteTitleInput').fill('第二篇：复盘');
  await page.locator('#noteContentInput').fill('晚上复盘申论。今天的框架是提出问题、分析问题、解决问题。');
  await page.waitForTimeout(650);
  assert.equal(await page.locator('.note-list-item').count(), 2);
  assert.equal(await page.locator('#noteCount').innerText(), '2');
  assert.match(await page.locator('#noteWordCount').innerText(), /字/);
  await page.locator('#noteSearch').fill('复盘');
  assert.equal(await page.locator('.note-list-item').count(), 1);
  assert.equal(await page.locator('.note-list-item').innerText().then((text) => text.includes('第二篇：复盘')), true);
  await page.locator('#noteSearch').fill('不存在的关键词');
  assert.equal(await page.locator('#notesListEmpty').isVisible(), true);
  assert.match(await page.locator('#notesListEmpty').innerText(), /没有找到/);
  await page.locator('#noteSearch').fill('');
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('yanxi-calendar-v1')));
  assert.equal(stored.notes.length, 2);
  assert.match(stored.notes[1].content, /晚上复盘申论/);
  return '2 notes';
});

await step('自动朗读：从第一篇读到下一篇并自动停止', async () => {
  await page.locator('#noteSearch').fill('第二篇：复盘');
  await page.locator('.note-list-item').click();
  await page.locator('#noteSearch').fill('');
  await page.locator('#autoReadAllBtn').click();
  assert.equal(await page.locator('#ttsPlayer').isVisible(), true);
  assert.match(await page.locator('#ttsProgress').innerText(), /第 1 \/ 2 篇/);
  // Newest note first: 第二篇 -> 第一篇
  await page.waitForTimeout(1600);
  const spoken = await page.evaluate(() => window.__spoken);
  assert.ok(spoken.length >= 2, '至少应朗读两段');
  const joined = spoken.join('\n');
  const secondIndex = joined.indexOf('第二篇：复盘');
  const firstIndex = joined.indexOf('第一篇：晨读');
  assert.ok(secondIndex >= 0 && firstIndex >= 0, '两篇笔记都应被朗读');
  assert.ok(secondIndex < firstIndex, '应按列表顺序自动接着下一 篇');
  await page.waitForFunction(() => document.querySelector('#ttsPlayer').hidden, null, { timeout: 6000 });
  assert.match(await page.locator('#taskCount').innerText(), /0 \/ 8/);
  return `${spoken.length} chunks`;
});

await step('朗读暂停、继续与从当前笔记开始', async () => {
  await page.locator('.note-list-item', { hasText: '第二篇：复盘' }).click();
  await page.locator('#readFromHereBtn').click();
  assert.equal(await page.locator('#ttsPlayer').isVisible(), true);
  await page.waitForTimeout(60);
  await page.locator('#ttsPlay').click();
  assert.equal(await page.locator('#ttsPlayer').evaluate((el) => el.classList.contains('is-paused')), true);
  assert.equal(await page.locator('#ttsKicker').innerText(), '已暂停');
  const before = await page.evaluate(() => window.__spoken.length);
  await page.waitForTimeout(500);
  const afterPause = await page.evaluate(() => window.__spoken.length);
  assert.equal(afterPause, before, '暂停期间不应继续新增朗读');
  await page.locator('#ttsPlay').click();
  await page.waitForTimeout(150);
  const afterResume = await page.evaluate(() => window.__spoken.length);
  assert.ok(afterResume > afterPause, '继续后应恢复朗读');
  if (await page.locator('#ttsStop').isVisible()) await page.locator('#ttsStop').click();
  assert.equal(await page.locator('#ttsPlayer').isVisible(), false);
  return 'pause/resume/stop';
});

await step('笔记删除与刷新后保留', async () => {
  await page.locator('.note-list-item', { hasText: '第一篇：晨读' }).click();
  await page.locator('#deleteNoteBtn').click();
  assert.equal(await page.locator('#confirmDialog').evaluate((el) => el.open), true);
  await page.locator('#confirmOkBtn').click();
  await page.waitForTimeout(150);
  assert.equal(await page.locator('.note-list-item').count(), 1);
  assert.equal(await page.locator('#noteCount').innerText(), '1');
  await page.reload();
  await page.locator('.nav-btn[data-nav="notes"]').click();
  assert.equal(await page.locator('.note-list-item').count(), 1);
  assert.match(await page.locator('.note-list-item').innerText(), /第二篇：复盘/);
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('yanxi-calendar-v1')));
  assert.equal(stored.notes.filter((note) => note.deletedAt).length, 1);
  assert.deepEqual(errors, []);
  await context.close();
  return 'ok';
});

await step('语音不可用时给出明确提示而不是误报读完', async () => {
  const localContext = await browser.newContext({ viewport: { width: 1440, height: 960 } });
  await localContext.addInitScript(installFailingSpeechStub);
  const localPage = await localContext.newPage();
  await localPage.goto(appUrl);
  await localPage.locator('.nav-btn[data-nav="notes"]').click();
  await localPage.waitForFunction(() => document.querySelector('#view-notes').classList.contains('active'));
  await localPage.locator('#newNoteBtn').click();
  await localPage.locator('#noteTitleInput').fill('无法朗读测试');
  await localPage.locator('#noteContentInput').fill('这段文字用于模拟语音引擎不可用的情况。');
  await localPage.waitForTimeout(500);
  await localPage.locator('#autoReadAllBtn').click();
  await localPage.waitForFunction(() => document.querySelector('#toastRegion').innerText.includes('无法使用语音朗读'), null, { timeout: 4000 });
  assert.equal(await localPage.locator('#ttsPlayer').isVisible(), false);
  assert.doesNotMatch(await localPage.locator('#toastRegion').innerText(), /全部读完/);
  await localContext.close();
  return 'error feedback';
});

await browser.close();
const failed = results.filter((result) => !result.ok);
console.log(`\n${results.length - failed.length}/${results.length} passed`);
if (failed.length) {
  console.log(failed.map((failure) => `\n${failure.name}\n${failure.error}`).join('\n'));
  process.exitCode = 1;
}
fs.writeFileSync(path.join(root, 'shots', 'notes-test-results.json'), JSON.stringify(results, null, 2));
