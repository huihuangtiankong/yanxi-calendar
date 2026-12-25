/* =========================================================
   研习日历 · Application logic
   ========================================================= */
(() => {
  'use strict';

  const STORAGE_KEY = 'yanxi-calendar-v1';
  const TIMER_KEY = 'yanxi-calendar-timer-v1';
  const UI_KEY = 'yanxi-calendar-ui-v1';
  const APP_VERSION = '1.0.0';
  const SCHEMA_VERSION = 1;
  const WEEKDAYS = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];
  const WEEKDAYS_SHORT = ['日', '一', '二', '三', '四', '五', '六'];
  const ID_RE = /^[A-Za-z0-9_-]{1,80}$/;
  const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
  // These sites are known to send X-Frame-Options / frame-ancestors rules
  // that prevent embedding in the browser (PWA) edition. The Windows desktop
  // edition uses an in-app WebView and is not subject to this restriction.
  const KNOWN_BLOCKED_EMBED_HOSTS = ['banyuetan.org'];

  const DEFAULT_LAYOUT = Object.freeze({
    calendarSide: 'right',
    calendarWidth: 360,
    density: 'standard',
    sidebarCollapsed: false,
  });

  const DEFAULT_SETTINGS = Object.freeze({
    sound: true,
    notify: true,
    autoFullscreen: true,
    notifyAsked: false,
    lastBackupAt: null,
  });

  const CATEGORY_META = Object.freeze({
    news: { label: '时政新闻', tone: 'teal', icon: 'newspaper' },
    broadcast: { label: '新闻联播', tone: 'sky', icon: 'tv' },
    interview: { label: '面试', tone: 'amber', icon: 'mic' },
    essay: { label: '申论', tone: 'rose', icon: 'pen' },
    written: { label: '笔试', tone: 'indigo', icon: 'book' },
    other: { label: '其他', tone: 'sand', icon: 'bookmark' },
  });

  const DEFAULT_TASK_DEFS = Object.freeze([
    { id: 't-banyuetan', title: '阅读半月谈新闻', minutes: 20, mode: 'link', link: 'https://www.banyuetan.org/', book: '', category: 'news' },
    { id: 't-xwlb', title: '观看新闻联播', minutes: 30, mode: 'link', link: 'https://tv.cctv.com/lm/xwlb/', book: '', category: 'broadcast' },
    { id: 't-rmrb', title: '阅读人民日报', minutes: 20, mode: 'link', link: 'https://paper.people.com.cn/', book: '', category: 'news' },
    { id: 't-xhsp', title: '学习新华时评', minutes: 15, mode: 'link', link: 'https://www.news.cn/politics/xhsp.htm', book: '', category: 'news' },
    { id: 't-rmsp', title: '学习人民时评', minutes: 15, mode: 'link', link: 'http://opinion.people.com.cn/GB/223228/index.html', book: '', category: 'news' },
    { id: 't-interview', title: '面试题目学习', minutes: 30, mode: 'book', link: '', book: '面试真题与答题思路', category: 'interview' },
    { id: 't-essay', title: '申论学习', minutes: 45, mode: 'book', link: '', book: '申论范文与素材积累', category: 'essay' },
    { id: 't-written', title: '笔试题学习', minutes: 45, mode: 'book', link: '', book: '行测、公基与写作练习', category: 'written' },
  ]);

  const DAILY_LEADS = [
    '把今天的阅读与练习，读成自己的底气。',
    '不必急着看到结果，先把今天过扎实。',
    '读书如行路，走一步有一步的风景。',
    '把大目标，拆成今天安安静静的一小时。',
    '稳稳地学，慢慢地赢。',
    '每一次专注，都是在给未来投票。',
    '今天多读的一页，会变成考场上的底气。',
  ];

  const CHECKIN_QUOTES = [
    '日拱一卒，功不唐捐。',
    '你认真的每一个今天，都在替未来铺路。',
    '慢慢来，比较快。',
    '把书读薄，把路走宽。',
    '不驰于空想，不骛于虚声。',
    '今天的坚持，是明天的从容。',
    '一念既出，万山无阻。',
  ];

  const CHART_DAYS = 7;
  const CAL_RING_CIRCUMFERENCE = 2 * Math.PI * 23;

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  const desktopBridge = (typeof window !== 'undefined' && window.studyCalendar && window.studyCalendar.isDesktop) ? window.studyCalendar : null;
  const isDesktop = Boolean(desktopBridge);

  // ---------- DOM references ----------
  const app = $('#app');
  const sidebar = $('#sidebar');
  const sidebarToggle = $('#sidebarToggle');
  const focusBar = $('#focusBar');
  const focusRing = $('#focusRing');
  const focusProgress = $('#focusProgress');
  const focusTitle = $('#focusTitle');
  const focusKicker = $('#focusKicker');
  const focusTime = $('#focusTime');
  const focusToggle = $('#focusToggle');
  const focusStop = $('#focusStop');

  const todayEyebrow = $('#todayEyebrow');
  const todayLead = $('#todayLead');
  const todayDoneChip = $('#todayDoneChip');
  const todayTimeChip = $('#todayTimeChip');
  const todayWorkspace = $('#todayWorkspace');
  const taskCount = $('#taskCount');
  const tasksHint = $('#tasksHint');
  const taskProgress = $('#taskProgress');
  const taskProgressBar = $('#taskProgressBar');
  const taskList = $('#taskList');
  const taskEmpty = $('#taskEmpty');
  const newTaskBtn = $('#newTaskBtn');
  const emptyNewTaskBtn = $('#emptyNewTaskBtn');
  const calTitle = $('#calTitle');
  const calGrid = $('#calGrid');
  const calPrev = $('#calPrev');
  const calNext = $('#calNext');
  const calToday = $('#calToday');
  const calDetail = $('#calDetail');
  const checkinBtn = $('#checkinBtn');
  const checkinBtnText = $('#checkinBtnText');
  const checkinBtnSub = $('#checkinBtnSub');
  const calStreak = $('#calStreak');
  const calMonthCount = $('#calMonthCount');
  const calTotalCount = $('#calTotalCount');
  const taskMenu = $('#taskMenu');
  const layoutBtn = $('#layoutBtn');
  const layoutBtnData = $('#layoutBtnData');
  const fullscreenBtn = $('#fullscreenBtn');
  const fullscreenBtnData = $('#fullscreenBtnData');

  const notesShell = $('#notesShell');
  const notesList = $('#notesList');
  const notesListEmpty = $('#notesListEmpty');
  const noteSearch = $('#noteSearch');
  const noteCount = $('#noteCount');
  const noteEmpty = $('#noteEmpty');
  const noteEditor = $('#noteEditor');
  const noteTitleInput = $('#noteTitleInput');
  const noteContentInput = $('#noteContentInput');
  const noteWordCount = $('#noteWordCount');
  const noteTimestamp = $('#noteTimestamp');
  const noteSaved = $('#noteSaved');
  const noteBackBtn = $('#noteBackBtn');
  const readFromHereBtn = $('#readFromHereBtn');
  const deleteNoteBtn = $('#deleteNoteBtn');
  const autoReadAllBtn = $('#autoReadAllBtn');
  const newNoteBtn = $('#newNoteBtn');
  const emptyNewNoteBtn = $('#emptyNewNoteBtn');
  const ttsPlayer = $('#ttsPlayer');
  const ttsKicker = $('#ttsKicker');
  const ttsTitle = $('#ttsTitle');
  const ttsProgress = $('#ttsProgress');
  const ttsPrev = $('#ttsPrev');
  const ttsPlay = $('#ttsPlay');
  const ttsNext = $('#ttsNext');
  const ttsStop = $('#ttsStop');
  const ttsRate = $('#ttsRate');

  const dataStats = $('#dataStats');
  const weekChart = $('#weekChart');
  const chartTotal = $('#chartTotal');
  const exportBackupBtn = $('#exportBackupBtn');
  const importBackupBtn = $('#importBackupBtn');
  const exportCodeBtn = $('#exportCodeBtn');
  const importCodeBtn = $('#importCodeBtn');
  const lastBackupText = $('#lastBackupText');
  const soundToggle = $('#soundToggle');
  const notifyToggle = $('#notifyToggle');
  const notifyRow = $('#notifyRow');
  const autoFsToggle = $('#autoFsToggle');
  const autoFsRow = $('#autoFsRow');
  const layoutEntryBtn = $('#layoutEntryBtn');
  const installAppBtn = $('#installAppBtn');
  const installTip = $('#installTip');
  const resetDataBtn = $('#resetDataBtn');

  const browserOverlay = $('#browserOverlay');
  const browserFrame = $('#browserFrame');
  const browserClose = $('#browserClose');
  const browserExternal = $('#browserExternal');
  const browserTitle = $('#browserTitle');
  const browserLoading = $('#browserLoading');
  const browserUrlLabel = $('#browserUrlLabel');
  const browserFallback = $('#browserFallback');
  const browserFallbackOpen = $('#browserFallbackOpen');
  const browserRetryBtn = $('#browserRetryBtn');
  const browserFallbackOpenBtn = $('#browserFallbackOpenBtn');

  const taskDialog = $('#taskDialog');
  const taskForm = $('#taskForm');
  const taskDialogTitle = $('#taskDialogTitle');
  const taskTitleInput = $('#taskTitleInput');
  const taskMinutesInput = $('#taskMinutesInput');
  const taskCategoryInput = $('#taskCategoryInput');
  const taskModeSeg = $('#taskModeSeg');
  const linkField = $('#linkField');
  const bookField = $('#bookField');
  const taskLinkInput = $('#taskLinkInput');
  const taskBookInput = $('#taskBookInput');
  const taskFormError = $('#taskFormError');
  const durationChips = $('#durationChips');

  const layoutDialog = $('#layoutDialog');
  const layoutSideSeg = $('#layoutSideSeg');
  const layoutWidthRange = $('#layoutWidthRange');
  const layoutWidthValue = $('#layoutWidthValue');
  const layoutDensitySeg = $('#layoutDensitySeg');
  const sidebarCollapseToggle = $('#sidebarCollapseToggle');
  const resetLayoutBtn = $('#resetLayoutBtn');

  const checkinDialog = $('#checkinDialog');
  const checkinMessage = $('#checkinMessage');
  const checkinSummary = $('#checkinSummary');
  const checkinQuote = $('#checkinQuote');
  const confetti = $('#confetti');
  const doneDialog = $('#doneDialog');
  const doneMessage = $('#doneMessage');
  const doneTask = $('#doneTask');
  const doneHint = $('#doneHint');
  const doneCheckinBtn = $('#doneCheckinBtn');
  const doneKeepBtn = $('#doneKeepBtn');
  const confirmDialog = $('#confirmDialog');
  const confirmTitle = $('#confirmTitle');
  const confirmMessage = $('#confirmMessage');
  const confirmOkBtn = $('#confirmOkBtn');
  const confirmCancelBtn = $('#confirmCancelBtn');
  const confirmMark = $('#confirmMark');
  const importDialog = $('#importDialog');
  const importMeta = $('#importMeta');
  const importSummary = $('#importSummary');
  const importFile = $('#importFile');
  const exportCodeDialog = $('#exportCodeDialog');
  const exportCodeBox = $('#exportCodeBox');
  const copyCodeBtn = $('#copyCodeBtn');
  const importCodeDialog = $('#importCodeDialog');
  const importCodeBox = $('#importCodeBox');
  const importCodeError = $('#importCodeError');
  const readCodeBtn = $('#readCodeBtn');
  const toastRegion = $('#toastRegion');

  // ---------- Runtime state ----------
  let state = loadState();
  let activeTimer = loadTimer();
  let ui = loadUi();
  let currentView = 'today';
  let currentDayKey = todayKey();
  let calState = { year: new Date().getFullYear(), month: new Date().getMonth(), selectedKey: todayKey() };
  let editingTaskId = null;
  let formMode = 'link';
  let noteQuery = '';
  let noteSaveTimeout = null;
  let menuTaskId = null;
  let pendingImport = null;
  let confirmResolver = null;
  let audioCtx = null;
  let deferredInstallPrompt = null;
  let browserInfo = { url: '', title: '', loaded: false, fallbackTimer: null };
  let lastFocusBeforeBrowser = null;
  let titleAlert = false;
  let fullscreenListening = false;
  let currentFullscreenState = isDesktop;
  let autoFullscreenTimer = null;
  let tts = {
    queue: [],
    index: 0,
    chunkIndex: 0,
    session: 0,
    playing: false,
    paused: false,
    failures: 0,
    startedAny: false,
    hadError: false,
    timer: null,
    rate: [0.8, 1, 1.2, 1.5].includes(Number(ui.ttsRate)) ? Number(ui.ttsRate) : 1,
  };

  const speechSupported = typeof window.speechSynthesis !== 'undefined' && typeof window.SpeechSynthesisUtterance !== 'undefined';
  let cachedVoices = [];

  // =========================================================
  // Utilities
  // =========================================================
  function pad2(value) { return String(value).padStart(2, '0'); }
  function dateKey(date) {
    return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
  }
  function todayKey() { return dateKey(new Date()); }
  function isDateKey(value) {
    if (typeof value !== 'string' || !DATE_RE.test(value)) return false;
    const parsed = parseDateKey(value);
    return !Number.isNaN(parsed.getTime()) && dateKey(parsed) === value;
  }
  function parseDateKey(key) {
    const [year, month, day] = String(key).split('-').map(Number);
    return new Date(year, month - 1, day);
  }
  function addDays(date, days) {
    const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    d.setDate(d.getDate() + days);
    return d;
  }
  function weekdayName(date) { return WEEKDAYS[date.getDay()]; }
  function dayOfYear(date) {
    const start = Date.UTC(date.getFullYear(), 0, 1);
    const current = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
    return Math.floor((current - start) / 86400000) + 1;
  }
  function isTimestamp(value) { return typeof value === 'number' && Number.isFinite(value) && value > 0; }
  function validTimestamp(value) { return isTimestamp(value) ? value : null; }
  function clampNumber(value, min, max, fallback) {
    const number = Number(value);
    if (!Number.isFinite(number)) return fallback;
    return Math.min(max, Math.max(min, number));
  }
  function clampInt(value, min, max, fallback) { return Math.round(clampNumber(value, min, max, fallback)); }
  function cleanText(value, maxLength = 100000) {
    if (typeof value !== 'string') return '';
    return value.slice(0, maxLength);
  }
  function escapeHtml(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
  }
  function normalizeUrl(value) {
    let raw = String(value == null ? '' : value).trim();
    if (!raw) return '';
    if (!/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(raw)) raw = 'https://' + raw;
    try {
      const url = new URL(raw);
      if (url.protocol !== 'http:' && url.protocol !== 'https:') return '';
      if (!url.hostname) return '';
      return url.href;
    } catch {
      return '';
    }
  }
  function hostOf(url) {
    try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return ''; }
  }
  function uid(prefix) {
    try {
      if (window.crypto && typeof window.crypto.randomUUID === 'function') return `${prefix}-${window.crypto.randomUUID()}`;
    } catch { /* ignore */ }
    return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  }
  function icon(name) { return `<svg aria-hidden="true"><use href="#i-${name}"></use></svg>`; }
  function formatMinutes(minutes) {
    const total = Math.max(0, Math.round(Number(minutes) || 0));
    const hours = Math.floor(total / 60);
    const rest = total % 60;
    if (hours <= 0) return `${rest} 分钟`;
    if (rest === 0) return `${hours} 小时`;
    return `${hours} 小时 ${rest} 分钟`;
  }
  function formatCountdown(totalSeconds) {
    const seconds = Math.max(0, Math.ceil(Number(totalSeconds) || 0));
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const rest = seconds % 60;
    if (hours > 0) return `${hours}:${pad2(minutes)}:${pad2(rest)}`;
    return `${pad2(minutes)}:${pad2(rest)}`;
  }
  function formatShortDuration(seconds) {
    const minutes = Math.floor(Math.max(0, seconds) / 60);
    if (minutes >= 60) {
      const hours = minutes / 60;
      return `${Number.isInteger(hours) ? hours : hours.toFixed(1)}h`;
    }
    return `${minutes}m`;
  }
  function formatClock(timestamp) {
    const d = new Date(timestamp);
    return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
  }
  function formatShortDateTime(timestamp) {
    if (!isTimestamp(timestamp)) return '';
    const d = new Date(timestamp);
    const now = new Date();
    const dateText = d.getFullYear() === now.getFullYear() ? `${d.getMonth() + 1}月${d.getDate()}日` : `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日`;
    return `${dateText} ${formatClock(timestamp)}`;
  }
  function formatFullDateTime(timestamp) {
    if (!isTimestamp(timestamp)) return '';
    const d = new Date(timestamp);
    return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日 ${formatClock(timestamp)}`;
  }
  function formatImportedAt(value) {
    if (!value) return '未知时间';
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return '未知时间';
    return formatFullDateTime(d.getTime());
  }
  function formatDateLabel(key) {
    const d = parseDateKey(key);
    return `${d.getMonth() + 1}月${d.getDate()}日`;
  }
  function formatDurationFromSeconds(seconds) { return formatMinutes(Math.floor(Math.max(0, seconds) / 60)); }
  function formatChartValue(seconds) {
    if (seconds <= 0) return '';
    const minutes = Math.floor(seconds / 60);
    if (minutes >= 60) {
      const hours = minutes / 60;
      return `${Number.isInteger(hours) ? hours : hours.toFixed(1)}h`;
    }
    return `${minutes}m`;
  }

  function toast(message, options = {}) {
    if (!message) return null;
    const node = document.createElement('div');
    node.className = 'toast';
    node.innerHTML = `${icon(options.icon || 'check')}<span>${escapeHtml(message)}</span>`;
    toastRegion.appendChild(node);
    const timeout = options.duration || 3600;
    window.setTimeout(() => {
      node.classList.add('is-leaving');
      window.setTimeout(() => node.remove(), 260);
    }, timeout);
    return node;
  }

  function openDialog(dialog) {
    if (!dialog) return;
    if (!dialog.open) {
      try { dialog.showModal(); } catch { dialog.setAttribute('open', ''); }
    }
  }
  function closeDialog(dialog) {
    if (dialog && dialog.open) dialog.close();
  }

  // =========================================================
  // State shape, sanitising, persistence
  // =========================================================
  function defaultSettings() {
    return { ...DEFAULT_SETTINGS, layout: { ...DEFAULT_LAYOUT } };
  }
  function createDefaultTasks(now) {
    return DEFAULT_TASK_DEFS.map((def) => ({
      id: def.id,
      title: def.title,
      minutes: def.minutes,
      mode: def.mode,
      link: def.link,
      book: def.book,
      category: def.category,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    }));
  }
  function createInitialState(now = Date.now()) {
    return {
      schema: SCHEMA_VERSION,
      tasks: createDefaultTasks(now),
      records: {},
      checkins: {},
      notes: [],
      settings: defaultSettings(),
      meta: { createdAt: now, updatedAt: now, version: APP_VERSION },
    };
  }

  function sanitizeTask(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const id = typeof raw.id === 'string' && ID_RE.test(raw.id) ? raw.id : null;
    if (!id) return null;
    const deletedAt = validTimestamp(raw.deletedAt);
    const title = cleanText(raw.title, 60).trim();
    if (!title && !deletedAt) return null;
    const mode = raw.mode === 'book' ? 'book' : 'link';
    const category = Object.prototype.hasOwnProperty.call(CATEGORY_META, raw.category) ? raw.category : 'other';
    const minutes = clampInt(raw.minutes, 1, 480, 30);
    const link = mode === 'link' ? normalizeUrl(raw.link) : '';
    const book = mode === 'book' ? cleanText(raw.book, 60).trim() : '';
    const createdAt = validTimestamp(raw.createdAt) || Date.now();
    const updatedAt = Math.max(createdAt, validTimestamp(raw.updatedAt) || createdAt);
    return { id, title, mode, minutes, link, book: book || (mode === 'book' && !deletedAt ? title : ''), category, createdAt, updatedAt, deletedAt };
  }

  function sanitizeNote(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const id = typeof raw.id === 'string' && ID_RE.test(raw.id) ? raw.id : null;
    if (!id) return null;
    const deletedAt = validTimestamp(raw.deletedAt);
    const title = cleanText(raw.title, 90).trim();
    const content = cleanText(raw.content, 200000);
    if (deletedAt) {
      return { id, title: '', content: '', createdAt: validTimestamp(raw.createdAt) || deletedAt, updatedAt: validTimestamp(raw.updatedAt) || deletedAt, deletedAt };
    }
    const createdAt = validTimestamp(raw.createdAt) || Date.now();
    const updatedAt = Math.max(createdAt, validTimestamp(raw.updatedAt) || createdAt);
    return { id, title, content, createdAt, updatedAt, deletedAt: null };
  }

  function sanitizeRecords(raw) {
    const out = {};
    if (!raw || typeof raw !== 'object') return out;
    for (const [date, day] of Object.entries(raw)) {
      if (!isDateKey(date) || !day || typeof day !== 'object') continue;
      const inner = {};
      for (const [taskId, value] of Object.entries(day)) {
        if (!ID_RE.test(taskId) || !value || typeof value !== 'object') continue;
        const progress = clampNumber(value.progress, 0, 86400, 0);
        const seconds = Math.max(progress, clampNumber(value.seconds, 0, 86400, 0));
        inner[taskId] = {
          seconds,
          progress,
          completed: Boolean(value.completed),
          completedAt: validTimestamp(value.completedAt),
          updatedAt: validTimestamp(value.updatedAt) || Date.now(),
        };
      }
      if (Object.keys(inner).length) out[date] = inner;
    }
    return out;
  }

  function sanitizeCheckins(raw) {
    const out = {};
    if (!raw || typeof raw !== 'object') return out;
    for (const [date, value] of Object.entries(raw)) {
      if (!isDateKey(date) || !value || typeof value !== 'object') continue;
      out[date] = {
        at: validTimestamp(value.at) || Date.now(),
        tasks: clampInt(value.tasks, 0, 999, 0),
        completed: clampInt(value.completed, 0, 999, 0),
        minutes: clampInt(value.minutes, 0, 525600, 0),
      };
    }
    return out;
  }

  function sanitizeSettings(raw) {
    const source = raw && typeof raw === 'object' ? raw : {};
    const layoutSource = source.layout && typeof source.layout === 'object' ? source.layout : {};
    const layout = {
      calendarSide: layoutSource.calendarSide === 'left' ? 'left' : 'right',
      calendarWidth: clampInt(layoutSource.calendarWidth, 300, 460, DEFAULT_LAYOUT.calendarWidth),
      density: ['comfortable', 'standard', 'compact'].includes(layoutSource.density) ? layoutSource.density : 'standard',
      sidebarCollapsed: Boolean(layoutSource.sidebarCollapsed),
    };
    return {
      layout,
      sound: source.sound !== false,
      notify: source.notify !== false,
      autoFullscreen: source.autoFullscreen !== false,
      notifyAsked: Boolean(source.notifyAsked),
      lastBackupAt: validTimestamp(source.lastBackupAt),
    };
  }

  function normalizeState(raw) {
    const source = raw && typeof raw === 'object' ? raw : {};
    const now = Date.now();
    const tasks = Array.isArray(source.tasks) ? source.tasks.map(sanitizeTask).filter(Boolean) : [];
    const notes = Array.isArray(source.notes) ? source.notes.map(sanitizeNote).filter(Boolean) : [];
    const records = sanitizeRecords(source.records);
    const checkins = sanitizeCheckins(source.checkins);
    const settings = sanitizeSettings(source.settings);
    const metaSource = source.meta && typeof source.meta === 'object' ? source.meta : {};
    return {
      schema: SCHEMA_VERSION,
      tasks,
      records,
      checkins,
      notes,
      settings,
      meta: {
        createdAt: validTimestamp(metaSource.createdAt) || now,
        updatedAt: validTimestamp(metaSource.updatedAt) || now,
        version: APP_VERSION,
      },
    };
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return createInitialState();
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return createInitialState();
      return normalizeState(parsed);
    } catch (error) {
      console.warn('读取本地数据失败，将使用默认数据。', error);
      return createInitialState();
    }
  }

  function saveState() {
    try {
      state.meta.updatedAt = Date.now();
      state.meta.version = APP_VERSION;
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      return true;
    } catch (error) {
      console.warn('保存失败', error);
      toast('保存失败：本地存储空间不足或被浏览器禁用', { icon: 'info', duration: 4800 });
      return false;
    }
  }

  function loadTimer() {
    try {
      const raw = JSON.parse(localStorage.getItem(TIMER_KEY) || 'null');
      if (!raw || typeof raw !== 'object') return null;
      if (typeof raw.taskId !== 'string' || !ID_RE.test(raw.taskId) || !isDateKey(raw.date)) return null;
      return {
        taskId: raw.taskId,
        date: raw.date,
        accumulated: clampNumber(raw.accumulated, 0, 86400, 0),
        runningSince: validTimestamp(raw.runningSince),
      };
    } catch { return null; }
  }
  function saveTimer() {
    try {
      if (activeTimer) localStorage.setItem(TIMER_KEY, JSON.stringify(activeTimer));
      else localStorage.removeItem(TIMER_KEY);
    } catch (error) { console.warn('保存计时状态失败', error); }
  }

  function loadUi() {
    try {
      const raw = JSON.parse(localStorage.getItem(UI_KEY) || 'null');
      return {
        selectedNoteId: raw && typeof raw.selectedNoteId === 'string' ? raw.selectedNoteId : null,
        ttsRate: raw && Number(raw.ttsRate) ? Number(raw.ttsRate) : 1,
      };
    } catch { return { selectedNoteId: null, ttsRate: 1 }; }
  }
  function saveUi() {
    try { localStorage.setItem(UI_KEY, JSON.stringify({ selectedNoteId: ui.selectedNoteId || null, ttsRate: tts.rate })); } catch { /* ignore */ }
  }

  function getActiveTasks() { return state.tasks.filter((task) => !task.deletedAt); }
  function findTask(id, includeDeleted = false) {
    const task = state.tasks.find((item) => item.id === id);
    if (!task) return null;
    if (task.deletedAt && !includeDeleted) return null;
    return task;
  }
  function getActiveNotes() {
    return state.notes.filter((note) => !note.deletedAt).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  }
  function findNote(id) {
    const note = state.notes.find((item) => item.id === id);
    return note && !note.deletedAt ? note : null;
  }
  function getRecord(date, taskId) {
    return state.records[date] && state.records[date][taskId] ? state.records[date][taskId] : null;
  }
  function ensureRecord(date, taskId) {
    if (!state.records[date]) state.records[date] = {};
    if (!state.records[date][taskId]) {
      state.records[date][taskId] = { seconds: 0, progress: 0, completed: false, completedAt: null, updatedAt: Date.now() };
    }
    return state.records[date][taskId];
  }

  // =========================================================
  // Timer
  // =========================================================
  function timerElapsed(timer, now = Date.now()) {
    if (!timer) return 0;
    const accumulated = Number(timer.accumulated) || 0;
    const live = timer.runningSince ? Math.max(0, (now - timer.runningSince) / 1000) : 0;
    return accumulated + live;
  }
  function taskDuration(task) { return Math.max(1, Number(task.minutes) || 1) * 60; }
  function activeCountsFor(date) {
    return activeTimer && activeTimer.date === date ? timerElapsed(activeTimer) : 0;
  }
  function studySecondsForDate(date, now = Date.now()) {
    let total = 0;
    const records = state.records[date];
    if (records) {
      for (const record of Object.values(records)) total += Math.max(0, Number(record.seconds) || 0);
    }
    if (activeTimer && activeTimer.date === date) total += timerElapsed(activeTimer, now);
    return total;
  }
  function totalStudySeconds(now = Date.now()) {
    let total = 0;
    for (const date of Object.keys(state.records)) {
      for (const record of Object.values(state.records[date] || {})) total += Math.max(0, Number(record.seconds) || 0);
    }
    if (activeTimer) total += timerElapsed(activeTimer, now);
    return total;
  }
  function hasStudyRecord(date) {
    if (state.checkins[date]) return true;
    const records = state.records[date];
    if (records && Object.values(records).some((record) => record.completed || record.seconds > 0 || record.progress > 0)) return true;
    return Boolean(activeTimer && activeTimer.date === date && timerElapsed(activeTimer) > 0);
  }
  function canCheckinToday() {
    const today = todayKey();
    if (state.checkins[today]) return { status: 'done', remaining: 0, total: getActiveTasks().length };
    const tasks = getActiveTasks();
    if (!tasks.length) return { status: 'no-tasks', remaining: 0, total: 0 };
    const remaining = tasks.filter((task) => !(getRecord(today, task.id) || {}).completed).length;
    return { status: remaining === 0 ? 'ready' : 'pending', remaining, total: tasks.length };
  }
  function pauseActiveTimer() {
    if (!activeTimer || !activeTimer.runningSince) return false;
    activeTimer.accumulated += timerElapsed(activeTimer);
    activeTimer.runningSince = null;
    saveTimer();
    return true;
  }
  function resumeActiveTimer() {
    if (!activeTimer || activeTimer.runningSince) return false;
    activeTimer.runningSince = Date.now();
    saveTimer();
    return true;
  }
  function commitActiveTimer({ forceComplete = false, now = Date.now() } = {}) {
    if (!activeTimer) return null;
    const timer = activeTimer;
    const task = findTask(timer.taskId, true);
    const record = ensureRecord(timer.date, timer.taskId);
    if (!task) {
      activeTimer = null;
      saveTimer();
      return null;
    }
    const wasCompleted = Boolean(record.completed);
    if (wasCompleted) {
      activeTimer = null;
      saveTimer();
      return { task, date: timer.date, record, applied: 0, elapsed: timerElapsed(timer, now), reached: false, wasCompleted: true };
    }
    const target = taskDuration(task);
    const elapsed = Math.max(0, timerElapsed(timer, now));
    const remaining = Math.max(0, target - (Number(record.progress) || 0));
    const applied = Math.min(elapsed, remaining);
    record.progress = Math.min(target, (Number(record.progress) || 0) + applied);
    record.seconds = (Number(record.seconds) || 0) + applied;
    record.updatedAt = now;
    const reached = forceComplete || record.progress >= target - 0.0001;
    if (reached) {
      record.progress = target;
      record.completed = true;
      record.completedAt = now;
    }
    activeTimer = null;
    saveTimer();
    saveState();
    return { task, date: timer.date, record, applied, elapsed, reached, wasCompleted, completedNow: reached && !wasCompleted };
  }
  function commitAndStopActive({ showDone = false } = {}) {
    if (!activeTimer) return null;
    const result = commitActiveTimer();
    if (!result) { renderToday(); updateFocusBar(); return null; }
    renderToday();
    updateFocusBar();
    if (currentView === 'data') renderData();
    if (showDone && result.reached) {
      showDoneForResult(result);
    } else if (showDone) {
      const minutes = Math.max(1, Math.round(result.applied / 60));
      toast(`本次计时已结束，学习 ${minutes} 分钟已记录`);
    }
    return result;
  }

  function pendingKicker(timer) {
    const dateLabel = timer.date === todayKey() ? '' : ` · ${formatDateLabel(timer.date)}`;
    return `${timer.runningSince ? '正在专注' : '已暂停'}${dateLabel}`;
  }
  function updateFocusBar() {
    if (!activeTimer) { focusBar.hidden = true; return; }
    const task = findTask(activeTimer.taskId);
    if (!task) { focusBar.hidden = true; return; }
    const record = getRecord(activeTimer.date, task.id) || { progress: 0 };
    const target = taskDuration(task);
    const elapsed = timerElapsed(activeTimer);
    const progress = Math.min(target, (Number(record.progress) || 0) + elapsed);
    const remaining = Math.max(0, target - progress);
    const ratio = target > 0 ? Math.min(1, progress / target) : 0;
    focusBar.hidden = false;
    focusBar.classList.toggle('is-paused', !activeTimer.runningSince);
    focusTitle.textContent = task.title;
    focusKicker.textContent = pendingKicker(activeTimer);
    focusTime.textContent = formatCountdown(remaining);
    focusProgress.style.width = `${(ratio * 100).toFixed(2)}%`;
    if (focusRing) focusRing.style.strokeDashoffset = String(CAL_RING_CIRCUMFERENCE * (1 - ratio));
    const iconUse = focusToggle.querySelector('use');
    if (iconUse) iconUse.setAttribute('href', activeTimer.runningSince ? '#i-pause' : '#i-play');
    focusToggle.title = activeTimer.runningSince ? '暂停计时' : '继续计时';
    focusToggle.setAttribute('aria-label', activeTimer.runningSince ? '暂停计时' : '继续计时');
  }

  function tickTimer() {
    if (!activeTimer) return;
    const task = findTask(activeTimer.taskId);
    if (!task) {
      activeTimer = null;
      saveTimer();
      updateFocusBar();
      renderToday();
      return;
    }
    if (activeTimer.runningSince) {
      const record = getRecord(activeTimer.date, task.id);
      const progress = (record ? Number(record.progress) || 0 : 0) + Math.min(timerElapsed(activeTimer), taskDuration(task));
      if (progress >= taskDuration(task) - 0.0001) {
        completeActiveByTimer();
        return;
      }
      updateFocusBar();
    }
  }

  function completeActiveByTimer() {
    if (!activeTimer) return;
    const timerDate = activeTimer.date;
    const timerTask = findTask(activeTimer.taskId, true);
    const result = commitActiveTimer({ forceComplete: false });
    if (!result) {
      renderToday();
      updateFocusBar();
      return;
    }
    if (!result.reached) {
      renderToday();
      updateFocusBar();
      return;
    }
    renderToday();
    updateFocusBar();
    if (currentView === 'data') renderData();
    showDoneForResult(result);
  }

  // =========================================================
  // Browser overlay (web / PWA fallback)
  // =========================================================
  function isHttpUrl(url) { return typeof url === 'string' && /^https?:\/\//i.test(url); }

  function embedBlockReason(url) {
    try {
      const target = new URL(url);
      const host = target.hostname.toLowerCase();
      const knownBlocked = KNOWN_BLOCKED_EMBED_HOSTS.some((domain) => host === domain || host.endsWith(`.${domain}`));
      if (knownBlocked) return 'blocked';
      if (location.protocol === 'https:' && target.protocol === 'http:') return 'mixed';
    } catch { /* ignore */ }
    return '';
  }

  function showBrowserFallback() {
    browserInfo.loaded = false;
    window.clearTimeout(browserInfo.fallbackTimer);
    browserLoading.hidden = true;
    browserFallback.hidden = false;
  }

  function openInAppBrowser(url, title) {
    if (!isHttpUrl(url)) {
      toast('这个任务的链接无效，请先编辑任务。', { icon: 'info', duration: 4200 });
      return;
    }
    if (isDesktop && desktopBridge.openBrowser) {
      Promise.resolve(desktopBridge.openBrowser(url, title || '应用内阅读')).catch(() => toast('无法打开应用内浏览器', { icon: 'info' }));
      return;
    }
    lastFocusBeforeBrowser = document.activeElement;
    browserInfo.url = url;
    browserInfo.title = title || '应用内阅读';
    browserInfo.loaded = false;
    window.clearTimeout(browserInfo.fallbackTimer);
    browserTitle.textContent = title || '正在加载…';
    browserUrlLabel.textContent = url;
    browserLoading.hidden = false;
    browserFallback.hidden = true;
    browserOverlay.hidden = false;
    const blockReason = embedBlockReason(url);
    if (blockReason) {
      showBrowserFallback();
      browserClose.focus({ preventScroll: true });
      return;
    }
    browserFrame.src = url;
    browserInfo.fallbackTimer = window.setTimeout(() => {
      if (browserOverlay.hidden || browserInfo.loaded) return;
      showBrowserFallback();
    }, 7000);
    browserClose.focus({ preventScroll: true });
  }

  function closeBrowserOverlay() {
    if (browserOverlay.hidden) return;
    window.clearTimeout(browserInfo.fallbackTimer);
    browserOverlay.hidden = true;
    browserFrame.src = 'about:blank';
    browserInfo.loaded = false;
    browserLoading.hidden = false;
    browserFallback.hidden = true;
    if (lastFocusBeforeBrowser && typeof lastFocusBeforeBrowser.focus === 'function') {
      try { lastFocusBeforeBrowser.focus({ preventScroll: true }); } catch { /* ignore */ }
    }
  }

  function retryBrowserOverlay() {
    if (!browserInfo.url) return;
    browserInfo.loaded = false;
    browserLoading.hidden = false;
    browserFallback.hidden = true;
    if (embedBlockReason(browserInfo.url)) {
      showBrowserFallback();
      return;
    }
    browserFrame.src = browserInfo.url;
    window.clearTimeout(browserInfo.fallbackTimer);
    browserInfo.fallbackTimer = window.setTimeout(() => {
      if (browserOverlay.hidden || browserInfo.loaded) return;
      showBrowserFallback();
    }, 7000);
  }

  function openBrowserExternally() {
    if (!browserInfo.url) return;
    try { window.open(browserInfo.url, '_blank', 'noopener,noreferrer'); } catch { window.location.href = browserInfo.url; }
    // Keep the timer running and return to the app overlay. A blocked site can
    // still be opened in a new tab from the top bar if the iframe is empty.
  }

  // =========================================================
  // Rendering: Today
  // =========================================================
  function taskCardHtml(task, today) {
    const record = getRecord(today, task.id);
    const meta = CATEGORY_META[task.category] || CATEGORY_META.other;
    const target = taskDuration(task);
    const isDone = Boolean(record && record.completed);
    const isActive = Boolean(activeTimer && activeTimer.taskId === task.id && activeTimer.date === today);
    const live = isActive ? timerElapsed(activeTimer) : 0;
    const progress = isDone ? target : Math.min(target, (record ? Number(record.progress) || 0 : 0) + live);
    const percent = target > 0 ? Math.min(100, (progress / target) * 100) : 0;
    const isRunning = isActive && Boolean(activeTimer.runningSince);
    const detail = task.mode === 'book' ? (task.book || '未填写资料') : (hostOf(task.link) || '未设置链接');
    const metadata = [
      `${icon('clock')}<span>${task.minutes} 分钟</span>`,
      `<span class="meta-dot"></span>`,
      `<span class="meta-mode">${task.mode === 'book' ? '书本学习' : '网址学习'}</span>`,
      `<span class="meta-dot"></span>`,
      `<span class="meta-link" title="${escapeHtml(task.mode === 'book' ? detail : task.link || detail)}">${escapeHtml(detail)}</span>`,
    ].join('');
    let action = '';
    if (isDone) {
      action = `<span class="task-done-label">已完成</span>`;
    } else if (isActive) {
      const shortLabel = isRunning ? '暂停' : '继续';
      const longLabel = isRunning ? '暂停学习' : '继续学习';
      action = `<button class="start-btn${isRunning ? ' is-pause' : ''}" type="button" data-action="toggle-timer" title="${longLabel}" aria-label="${longLabel}">
        ${icon(isRunning ? 'pause' : 'play')}<span class="btn-long">${longLabel}</span><span class="btn-short">${shortLabel}</span>
      </button>`;
    } else {
      const resuming = progress > 0.5;
      action = `<button class="start-btn" type="button" data-action="start-timer" title="${resuming ? '继续学习' : '开始学习'}" aria-label="${resuming ? '继续学习' : '开始学习'}">
        ${icon('play')}<span class="btn-long">${resuming ? '继续学习' : '开始学习'}</span><span class="btn-short">${resuming ? '继续' : '开始'}</span>
      </button>`;
    }
    const checkLabel = isDone ? '取消完成' : '标记完成';
    return `<article class="task-card${isDone ? ' is-done' : ''}${isActive ? ' is-active' : ''}" data-task-id="${escapeHtml(task.id)}">
      <span class="task-icon tone-${meta.tone}">${icon(meta.icon)}</span>
      <div class="task-body">
        <h3 class="task-title" title="${escapeHtml(task.title)}">${escapeHtml(task.title)}</h3>
        <div class="task-meta">${metadata}</div>
        ${(!isDone && progress > 0.5) ? `<div class="task-progress-mini" title="已计时 ${formatDurationFromSeconds(progress)} / ${formatMinutes(task.minutes)}"><span style="width:${percent.toFixed(1)}%"></span></div>` : ''}
      </div>
      <div class="task-actions">
        <button class="check-btn" type="button" data-action="toggle-complete" title="${checkLabel}" aria-label="${checkLabel}" aria-pressed="${isDone ? 'true' : 'false'}">${icon('check')}</button>
        ${action}
        <button class="more-btn" type="button" data-action="task-menu" title="更多操作" aria-label="更多操作">${icon('more')}</button>
      </div>
    </article>`;
  }

  function renderToday() {
    const now = new Date();
    const today = todayKey();
    currentDayKey = today;
    todayEyebrow.textContent = `${now.getFullYear()}年${now.getMonth() + 1}月${now.getDate()}日 · ${weekdayName(now)}`;
    todayLead.textContent = DAILY_LEADS[(dayOfYear(now) - 1) % DAILY_LEADS.length];
    const tasks = getActiveTasks();
    const done = tasks.filter((task) => (getRecord(today, task.id) || {}).completed).length;
    const seconds = studySecondsForDate(today);
    todayDoneChip.textContent = `已完成 ${done} / ${tasks.length}`;
    todayTimeChip.textContent = `已学 ${formatDurationFromSeconds(seconds)}`;
    taskCount.textContent = `${done} / ${tasks.length}`;
    const percent = tasks.length ? Math.round((done / tasks.length) * 100) : 0;
    taskProgressBar.style.width = `${percent}%`;
    taskProgress.setAttribute('aria-valuenow', String(percent));
    const checkedToday = Boolean(state.checkins[today]);
    if (!tasks.length) {
      tasksHint.textContent = '先新建一个学习任务，再开始今天的计划。';
    } else if (checkedToday) {
      tasksHint.textContent = '今日已打卡，今天的节奏很好。';
    } else if (done === tasks.length) {
      tasksHint.textContent = '全部任务已完成，去右侧日历打卡吧。';
    } else {
      tasksHint.textContent = '完成全部任务后，记得在右侧日历打卡。';
    }
    if (!tasks.length) {
      taskList.innerHTML = '';
      taskList.hidden = true;
      taskEmpty.hidden = false;
    } else {
      taskEmpty.hidden = true;
      taskList.hidden = false;
      taskList.innerHTML = tasks.map((task) => taskCardHtml(task, today)).join('');
    }
    renderCalendar();
    updateFocusBar();
  }

  function calendarMonthCount(year, month) {
    return Object.keys(state.checkins).filter((key) => {
      const date = parseDateKey(key);
      return date.getFullYear() === year && date.getMonth() === month;
    }).length;
  }
  function currentMonthCheckins() {
    const now = new Date();
    return calendarMonthCount(now.getFullYear(), now.getMonth());
  }
  function calcCurrentStreak() {
    let cursor = new Date();
    if (!state.checkins[dateKey(cursor)]) cursor = addDays(cursor, -1);
    let count = 0;
    while (state.checkins[dateKey(cursor)]) {
      count += 1;
      cursor = addDays(cursor, -1);
    }
    return count;
  }
  function calcLongestStreak() {
    const keys = Object.keys(state.checkins).filter(isDateKey).sort();
    let longest = 0;
    let current = 0;
    let previous = null;
    for (const key of keys) {
      const date = parseDateKey(key);
      if (previous && dateKey(addDays(previous, 1)) === key) current += 1;
      else current = 1;
      longest = Math.max(longest, current);
      previous = date;
    }
    return longest;
  }

  function renderCalendar() {
    const now = new Date();
    const today = todayKey();
    const year = calState.year;
    const month = calState.month;
    calTitle.textContent = `${year}年${month + 1}月`;
    const firstDay = new Date(year, month, 1);
    const offset = (firstDay.getDay() + 6) % 7;
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells = Math.ceil((offset + daysInMonth) / 7) * 7;
    let html = '';
    for (let i = 0; i < cells; i += 1) {
      const date = new Date(year, month, 1 - offset + i);
      const key = dateKey(date);
      const outside = date.getMonth() !== month;
      const checked = Boolean(state.checkins[key]);
      const partial = !checked && hasStudyRecord(key);
      const selected = calState.selectedKey === key;
      const isToday = key === today;
      const labelParts = [`${date.getMonth() + 1}月${date.getDate()}日`];
      if (checked) labelParts.push('已打卡');
      else if (partial) labelParts.push('有学习记录');
      if (isToday) labelParts.push('今天');
      html += `<button type="button" class="cal-day${outside ? ' is-outside' : ''}${checked ? ' is-checked' : ''}${partial ? ' is-partial' : ''}${selected ? ' is-selected' : ''}${isToday ? ' is-today' : ''}" data-date="${key}" aria-label="${labelParts.join('，')}"${selected ? ' aria-pressed="true"' : ''}><span class="cal-number">${date.getDate()}</span></button>`;
    }
    calGrid.innerHTML = html;

    const status = canCheckinToday();
    const streak = calcCurrentStreak();
    calStreak.textContent = String(streak);
    calMonthCount.textContent = String(calendarMonthCount(year, month));
    calTotalCount.textContent = String(Object.keys(state.checkins).length);
    checkinBtn.classList.toggle('is-done', status.status === 'done');
    checkinBtn.classList.toggle('is-ready', status.status === 'ready');
    if (status.status === 'done') {
      checkinBtn.disabled = true;
      checkinBtnText.textContent = '今日已打卡';
      checkinBtnSub.textContent = `连续打卡 ${streak} 天，今天也完成了`;
      checkinBtn.querySelector('.checkin-btn-main use').setAttribute('href', '#i-check-circle');
    } else if (status.status === 'ready') {
      checkinBtn.disabled = false;
      checkinBtnText.textContent = '今日打卡';
      checkinBtnSub.textContent = '全部任务已完成，收下今天的肯定';
      checkinBtn.querySelector('.checkin-btn-main use').setAttribute('href', '#i-check');
    } else {
      checkinBtn.disabled = true;
      checkinBtnText.textContent = '完成全部任务后打卡';
      checkinBtnSub.textContent = status.status === 'no-tasks' ? '先新建学习任务' : `还差 ${status.remaining} 项任务`;
      checkinBtn.querySelector('.checkin-btn-main use').setAttribute('href', '#i-lock');
    }

    const selectedKey = calState.selectedKey;
    if (selectedKey && isDateKey(selectedKey)) {
      const date = parseDateKey(selectedKey);
      const checkin = state.checkins[selectedKey];
      const records = state.records[selectedKey] || {};
      const recordValues = Object.values(records);
      const completedRecords = recordValues.filter((record) => record.completed).length;
      const totalSeconds = studySecondsForDate(selectedKey);
      const isToday = selectedKey === today;
      let badge = '';
      let text = '';
      if (checkin) {
        badge = `<span class="detail-badge checked">${icon('check')}已打卡</span>`;
        text = `完成 ${checkin.completed} 项任务 · 学习 ${formatMinutes(checkin.minutes)}`;
      } else if (isToday) {
        const doneToday = getActiveTasks().filter((task) => (getRecord(today, task.id) || {}).completed).length;
        if (doneToday > 0 || totalSeconds > 0.5) {
          badge = `<span class="detail-badge studied">${icon('clock')}学习中</span>`;
          text = `已完成 ${doneToday} / ${getActiveTasks().length} 项任务 · 已学 ${formatDurationFromSeconds(totalSeconds)}`;
        } else {
          badge = `<span class="detail-badge none">${icon('calendar')}今天</span>`;
          text = '今天还没有开始，点一个任务开始学习吧。';
        }
      } else if (totalSeconds > 0.5 || completedRecords > 0) {
        badge = `<span class="detail-badge studied">${icon('clock')}有学习</span>`;
        text = `完成 ${completedRecords} 项任务 · 学习 ${formatDurationFromSeconds(totalSeconds)}`;
      } else {
        badge = `<span class="detail-badge none">${icon('calendar')}暂无记录</span>`;
        text = '这一天还没有学习记录。';
      }
      calDetail.innerHTML = `<div class="cal-detail-head"><span>${date.getMonth() + 1}月${date.getDate()}日 ${weekdayName(date)}</span>${badge}</div><p>${text}</p>`;
    } else {
      calDetail.innerHTML = `<div class="cal-detail-head"><span>点击日期查看记录</span></div><p>有学习记录或已打卡的日期会被标记。</p>`;
    }
  }

  function changeCalendarMonth(delta) {
    const target = new Date(calState.year, calState.month + delta, 1);
    calState.year = target.getFullYear();
    calState.month = target.getMonth();
    const now = new Date();
    calState.selectedKey = (target.getFullYear() === now.getFullYear() && target.getMonth() === now.getMonth()) ? todayKey() : null;
    renderCalendar();
  }

  // =========================================================
  // Task actions & dialogs
  // =========================================================
  function showFormError(message) {
    taskFormError.textContent = message;
    taskFormError.hidden = false;
  }
  function clearFormError() {
    taskFormError.textContent = '';
    taskFormError.hidden = true;
  }
  function setTaskMode(mode) {
    formMode = mode === 'book' ? 'book' : 'link';
    $$('#taskModeSeg [data-mode]').forEach((button) => button.classList.toggle('active', button.dataset.mode === formMode));
    linkField.hidden = formMode !== 'link';
    bookField.hidden = formMode !== 'book';
    clearFormError();
  }
  function syncDurationChips() {
    const minutes = Number(taskMinutesInput.value);
    $$('#durationChips [data-minutes]').forEach((button) => button.classList.toggle('is-picked', Number(button.dataset.minutes) === minutes));
  }
  function openTaskDialog(taskId = null) {
    editingTaskId = taskId;
    const task = taskId ? findTask(taskId, true) : null;
    clearFormError();
    if (task) {
      taskDialogTitle.textContent = '编辑学习任务';
      taskTitleInput.value = task.title;
      taskMinutesInput.value = String(task.minutes);
      taskCategoryInput.value = Object.prototype.hasOwnProperty.call(CATEGORY_META, task.category) ? task.category : 'other';
      setTaskMode(task.mode);
      taskLinkInput.value = task.mode === 'link' ? task.link : '';
      taskBookInput.value = task.book || '';
    } else {
      taskDialogTitle.textContent = '新建学习任务';
      taskTitleInput.value = '';
      taskMinutesInput.value = '30';
      taskCategoryInput.value = 'news';
      setTaskMode('link');
      taskLinkInput.value = '';
      taskBookInput.value = '';
    }
    syncDurationChips();
    openDialog(taskDialog);
    taskTitleInput.focus();
    taskTitleInput.select();
  }

  async function submitTaskForm(event) {
    event.preventDefault();
    clearFormError();
    const wasEditing = Boolean(editingTaskId);
    const title = taskTitleInput.value.trim();
    if (!title) { showFormError('请填写任务名称。'); taskTitleInput.focus(); return; }
    const minutes = Number(taskMinutesInput.value);
    if (!Number.isFinite(minutes) || !Number.isInteger(minutes) || minutes < 1 || minutes > 480) {
      showFormError('学习时长需要是 1 到 480 之间的整数分钟。');
      taskMinutesInput.focus();
      return;
    }
    const mode = formMode;
    let link = '';
    let book = '';
    if (mode === 'link') {
      link = normalizeUrl(taskLinkInput.value);
      if (!link) { showFormError('请输入有效的网址（例如 https://www.banyuetan.org/）。'); taskLinkInput.focus(); return; }
    } else {
      book = taskBookInput.value.trim();
      if (!book) { showFormError('请填写书本或资料名称。'); taskBookInput.focus(); return; }
    }
    const category = Object.prototype.hasOwnProperty.call(CATEGORY_META, taskCategoryInput.value) ? taskCategoryInput.value : 'other';
    const now = Date.now();
    let task;
    if (editingTaskId) {
      task = findTask(editingTaskId, true);
      if (!task) { closeDialog(taskDialog); toast('这个任务已不存在', { icon: 'info' }); return; }
      task.title = title;
      task.minutes = minutes;
      task.mode = mode;
      task.link = mode === 'link' ? link : '';
      task.book = mode === 'book' ? book : '';
      task.category = category;
      task.updatedAt = now;
    } else {
      task = {
        id: uid('t'),
        title,
        minutes,
        mode,
        link: mode === 'link' ? link : '',
        book: mode === 'book' ? book : '',
        category,
        createdAt: now,
        updatedAt: now,
        deletedAt: null,
      };
      state.tasks.push(task);
    }
    saveState();
    closeDialog(taskDialog);
    renderToday();
    if (currentView === 'data') renderData();
    toast(wasEditing ? '任务已更新' : '任务已创建');
    editingTaskId = null;
    if (activeTimer && activeTimer.taskId === task.id) {
      const record = getRecord(activeTimer.date, task.id);
      const progress = (record ? Number(record.progress) || 0 : 0) + timerElapsed(activeTimer);
      if (progress >= taskDuration(task) - 0.0001) {
        // Let the normal ticking path handle completions; this makes the
        // shortened-duration case feel instant instead of waiting for a tick.
        if (activeTimer.date === todayKey()) completeActiveByTimer();
      }
    }
  }

  function toggleTaskComplete(taskId) {
    const task = findTask(taskId);
    if (!task) return;
    const today = todayKey();
    const wasCompleted = Boolean((getRecord(today, taskId) || {}).completed);
    if (activeTimer && activeTimer.taskId === taskId && activeTimer.date === today) {
      commitActiveTimer();
    }
    const record = ensureRecord(today, taskId);
    const now = Date.now();
    if (wasCompleted) {
      record.completed = false;
      record.completedAt = null;
      record.progress = 0;
      record.updatedAt = now;
      saveState();
      renderToday();
      toast('已取消完成标记');
    } else {
      record.completed = true;
      record.completedAt = now;
      record.progress = taskDuration(task);
      record.updatedAt = now;
      saveState();
      renderToday();
      const status = canCheckinToday();
      if (status.status === 'ready') toast('全部任务已完成，可以在日历里打卡了');
      else toast('任务已完成');
    }
  }

  async function toggleTimerForTask(taskId) {
    const task = findTask(taskId);
    if (!task) return;
    if (activeTimer && activeTimer.taskId === taskId && activeTimer.date === todayKey()) {
      if (activeTimer.runningSince) {
        pauseActiveTimer();
        renderToday();
      } else {
        resumeActiveTimer();
        ensureAudio();
        maybeRequestNotifyPermission();
        if (task.mode === 'link') openInAppBrowser(task.link, task.title);
        renderToday();
      }
      return;
    }
    await startTimerForTask(task);
  }

  async function startTimerForTask(task) {
    const today = todayKey();
    if (!task) return;
    if (activeTimer && activeTimer.taskId === task.id && activeTimer.date === today) {
      if (!activeTimer.runningSince) {
        resumeActiveTimer();
        ensureAudio();
        maybeRequestNotifyPermission();
        if (task.mode === 'link') openInAppBrowser(task.link, task.title);
        renderToday();
      }
      return;
    }
    if ((getRecord(today, task.id) || {}).completed) {
      toast('这个任务今天已经完成了。');
      return;
    }
    if (activeTimer) {
      const previousTask = findTask(activeTimer.taskId, true);
      const previousTaskId = activeTimer.taskId;
      const wasRunning = Boolean(activeTimer.runningSince);
      if (wasRunning) pauseActiveTimer();
      updateFocusBar();
      const confirmed = await askConfirm({
        title: '切换学习任务？',
        message: `“${previousTask ? previousTask.title : '当前任务'}”的计时还没有结束。结束它，开始“${task.title}”吗？`,
        okText: '结束并切换',
        cancelText: '继续当前任务',
      });
      if (!confirmed) {
        if (wasRunning && activeTimer && activeTimer.taskId === previousTaskId && !activeTimer.runningSince) {
          resumeActiveTimer();
        }
        renderToday();
        return;
      }
      commitAndStopActive({ showDone: false });
      renderToday();
    }
    if ((getRecord(today, task.id) || {}).completed) {
      toast('这个任务今天已经完成了。');
      return;
    }
    activeTimer = { taskId: task.id, date: today, accumulated: 0, runningSince: Date.now() };
    saveTimer();
    ensureAudio();
    maybeRequestNotifyPermission();
    if (task.mode === 'link') {
      openInAppBrowser(task.link, task.title);
    } else {
      toast(`开始计时：${task.title} · ${task.minutes} 分钟`);
    }
    renderToday();
  }

  function openTaskMenu(taskId, anchor) {
    menuTaskId = taskId;
    const task = findTask(taskId);
    if (!task) return;
    taskMenu.hidden = false;
    const buttonRect = anchor.getBoundingClientRect();
    const menuRect = taskMenu.getBoundingClientRect();
    let left = buttonRect.right - menuRect.width;
    if (left < 8) left = 8;
    let top = buttonRect.bottom + 6;
    if (top + menuRect.height > window.innerHeight - 8) top = buttonRect.top - menuRect.height - 6;
    taskMenu.style.left = `${Math.max(8, left)}px`;
    taskMenu.style.top = `${Math.max(8, top)}px`;
  }
  function closeTaskMenu() {
    taskMenu.hidden = true;
    menuTaskId = null;
  }
  async function deleteTask(taskId) {
    const task = findTask(taskId);
    if (!task) return;
    closeTaskMenu();
    const confirmed = await askConfirm({
      title: '删除学习任务？',
      message: `删除“${task.title}”后，它将不再出现在每日任务中。已有的学习记录与打卡会保留。`,
      okText: '删除任务',
      danger: true,
    });
    if (!confirmed) return;
    if (activeTimer && activeTimer.taskId === taskId) {
      commitActiveTimer();
    }
    task.deletedAt = Date.now();
    task.updatedAt = task.deletedAt;
    saveState();
    renderToday();
    if (currentView === 'data') renderData();
    toast('任务已删除');
  }

  // =========================================================
  // Check-in
  // =========================================================
  function launchConfetti() {
    confetti.innerHTML = '';
    const colors = ['#D78048', '#E9B17A', '#1D5C4F', '#C7A15C', '#8FAFA0', '#F4D6AF'];
    for (let i = 0; i < 34; i += 1) {
      const piece = document.createElement('i');
      piece.style.left = `${Math.random() * 100}%`;
      piece.style.background = colors[i % colors.length];
      piece.style.animationDelay = `${Math.random() * 0.4}s`;
      piece.style.setProperty('--dx', `${Math.round((Math.random() - 0.5) * 160)}px`);
      piece.style.setProperty('--rot', `${Math.round((Math.random() - 0.5) * 720)}deg`);
      if (i % 3 === 0) { piece.style.width = '9px'; piece.style.height = '9px'; piece.style.borderRadius = '50%'; }
      confetti.appendChild(piece);
    }
  }

  function performCheckin() {
    const today = todayKey();
    const status = canCheckinToday();
    if (status.status !== 'ready') return;
    const tasks = getActiveTasks();
    const seconds = studySecondsForDate(today);
    const minutes = Math.round(seconds / 60);
    state.checkins[today] = {
      at: Date.now(),
      tasks: tasks.length,
      completed: tasks.filter((task) => (getRecord(today, task.id) || {}).completed).length,
      minutes,
    };
    saveState();
    renderToday();
    if (currentView === 'data') renderData();
    const streak = calcCurrentStreak();
    const now = new Date();
    checkinMessage.textContent = `${now.getMonth() + 1}月${now.getDate()}日 · 全部学习任务已完成，给自己一个肯定。`;
    checkinSummary.innerHTML = [
      `<span><strong>${streak}</strong>天连续</span>`,
      `<span><strong>${minutes}</strong>分钟学习</span>`,
      `<span><strong>${tasks.length}</strong>项任务</span>`,
    ].join('');
    checkinQuote.textContent = `“${CHECKIN_QUOTES[(dayOfYear(now) - 1) % CHECKIN_QUOTES.length]}”`;
    launchConfetti();
    openDialog(checkinDialog);
    playChime();
    if (status.status === 'ready') maybeRequestNotifyPermission();
  }

  // =========================================================
  // TTS (notes auto-read)
  // =========================================================
  function refreshVoices() {
    if (!speechSupported) return;
    try { cachedVoices = window.speechSynthesis.getVoices() || []; } catch { cachedVoices = []; }
  }
  function pickChineseVoice() {
    if (!cachedVoices.length) refreshVoices();
    return cachedVoices.find((voice) => /^zh[-_]CN/i.test(voice.lang) && voice.localService)
      || cachedVoices.find((voice) => /^zh[-_]CN/i.test(voice.lang))
      || cachedVoices.find((voice) => /^zh/i.test(voice.lang))
      || null;
  }
  function splitSpeechText(title, content) {
    const joined = [String(title || '').trim(), String(content || '').replace(/\s+/g, ' ').trim()].filter(Boolean).join('。');
    if (!joined) return [];
    const sentences = joined.match(/[^。！？!?\n]+[。！？!?]?/g) || [joined];
    const pieces = [];
    for (const rawSentence of sentences) {
      let sentence = rawSentence.trim();
      while (sentence.length > 80) {
        pieces.push(sentence.slice(0, 80));
        sentence = sentence.slice(80);
      }
      if (sentence) pieces.push(sentence);
    }
    const chunks = [];
    let current = '';
    for (const piece of pieces) {
      if ((current + piece).length <= 100) current += piece;
      else { if (current) chunks.push(current); current = piece; }
    }
    if (current) chunks.push(current);
    return chunks;
  }
  function currentTtsNoteId() {
    if (!tts.playing || !tts.queue.length) return null;
    return tts.queue[tts.index] ? tts.queue[tts.index].noteId : null;
  }
  function syncReadingHighlight(scrollToCurrent = false) {
    const readingId = currentTtsNoteId();
    $$('.note-list-item', notesList).forEach((item) => {
      const isReading = Boolean(readingId) && item.dataset.noteId === readingId;
      item.classList.toggle('is-reading', isReading);
      if (isReading && scrollToCurrent) item.scrollIntoView({ block: 'nearest' });
    });
  }
  function renderTtsUi(scrollToCurrent = false) {
    const active = Boolean(tts.playing) && tts.queue.length > 0;
    ttsPlayer.hidden = !active;
    if (!active) {
      syncReadingHighlight();
      return;
    }
    const entry = tts.queue[tts.index];
    if (!entry) { ttsPlayer.hidden = true; syncReadingHighlight(); return; }
    ttsKicker.textContent = tts.paused ? '已暂停' : '自动朗读中';
    ttsTitle.textContent = entry.title;
    ttsProgress.textContent = `第 ${tts.index + 1} / ${tts.queue.length} 篇`;
    ttsPlayer.classList.toggle('is-paused', tts.paused);
    const playUse = ttsPlay.querySelector('use');
    if (playUse) playUse.setAttribute('href', tts.paused ? '#i-play' : '#i-pause');
    ttsPlay.title = tts.paused ? '继续朗读' : '暂停朗读';
    ttsPlay.setAttribute('aria-label', tts.paused ? '继续朗读' : '暂停朗读');
    ttsPrev.disabled = tts.index <= 0;
    ttsNext.disabled = tts.index >= tts.queue.length - 1;
    ttsRate.value = String(tts.rate);
    syncReadingHighlight(scrollToCurrent);
  }
  function cancelSpeechTimer() {
    if (tts.timer) { window.clearTimeout(tts.timer); tts.timer = null; }
  }
  function cancelSpeech() {
    cancelSpeechTimer();
    tts.session += 1;
    if (speechSupported) {
      try { window.speechSynthesis.cancel(); } catch { /* ignore */ }
    }
  }
  function finishTts(completed = true) {
    tts.session += 1;
    cancelSpeechTimer();
    if (speechSupported) { try { window.speechSynthesis.cancel(); } catch { /* ignore */ } }
    tts.playing = false;
    tts.paused = false;
    tts.queue = [];
    tts.index = 0;
    tts.chunkIndex = 0;
    tts.failures = 0;
    ttsPlayer.hidden = true;
    ttsPlayer.classList.remove('is-paused');
    syncReadingHighlight();
    if (completed) toast('本次笔记已全部读完');
  }
  function stopTts({ silent = true, completed = false } = {}) {
    const wasActive = tts.playing;
    tts.session += 1;
    cancelSpeechTimer();
    if (speechSupported) { try { window.speechSynthesis.cancel(); } catch { /* ignore */ } }
    tts.playing = false;
    tts.paused = false;
    tts.queue = [];
    tts.index = 0;
    tts.chunkIndex = 0;
    tts.failures = 0;
    ttsPlayer.hidden = true;
    ttsPlayer.classList.remove('is-paused');
    syncReadingHighlight();
    if (!silent && completed) toast('本次笔记已全部读完');
    return wasActive;
  }
  function startTts(startNoteId = null, requireSelected = false) {
    if (!speechSupported) {
      toast('当前环境不支持语音朗读，请使用新版 Edge、Chrome 或系统浏览器。', { icon: 'info', duration: 4800 });
      return;
    }
    const sourceNotes = getActiveNotes();
    const entries = sourceNotes.map((note) => ({
      noteId: note.id,
      title: note.title || '未命名笔记',
      chunks: splitSpeechText(note.title, note.content),
    })).filter((entry) => entry.chunks.length > 0);
    if (!entries.length) {
      toast('还没有可以朗读的笔记内容', { icon: 'info' });
      return;
    }
    let startIndex = 0;
    if (startNoteId) {
      const found = entries.findIndex((entry) => entry.noteId === startNoteId);
      if (found >= 0) startIndex = found;
      else if (requireSelected) {
        toast('这篇笔记还没有可以朗读的内容', { icon: 'info' });
        return;
      }
    }
    cancelSpeech();
    tts.queue = entries;
    tts.index = startIndex;
    tts.chunkIndex = 0;
    tts.playing = true;
    tts.paused = false;
    tts.failures = 0;
    tts.startedAny = false;
    tts.hadError = false;
    ttsPlayer.hidden = false;
    renderTtsUi(true);
    const session = tts.session;
    tts.timer = window.setTimeout(() => speakTtsChunk(session), 80);
  }
  function ttsAdvance(session) {
    if (session !== tts.session || !tts.playing) return;
    const entry = tts.queue[tts.index];
    if (!entry) { finishTts(!tts.hadError); return; }
    tts.chunkIndex += 1;
    if (tts.chunkIndex >= entry.chunks.length) {
      if (tts.index + 1 >= tts.queue.length) {
        finishTts(!tts.hadError);
        return;
      }
      tts.index += 1;
      tts.chunkIndex = 0;
      tts.failures = 0;
      renderTtsUi(true);
      tts.timer = window.setTimeout(() => speakTtsChunk(session), 360);
    } else {
      speakTtsChunk(session);
    }
  }
  function speakTtsChunk(session) {
    if (session !== tts.session || !tts.playing || tts.paused) return;
    const entry = tts.queue[tts.index];
    if (!entry) { finishTts(!tts.hadError); return; }
    if (tts.chunkIndex >= entry.chunks.length) { ttsAdvance(session); return; }
    const text = entry.chunks[tts.chunkIndex];
    if (!text) { ttsAdvance(session); return; }
    let utterance;
    try {
      utterance = new window.SpeechSynthesisUtterance(text);
    } catch {
      finishTts(false);
      toast('当前环境无法创建语音朗读。', { icon: 'info' });
      return;
    }
    utterance.lang = 'zh-CN';
    utterance.rate = tts.rate;
    utterance.pitch = 1;
    utterance.volume = 1;
    const voice = pickChineseVoice();
    if (voice) utterance.voice = voice;
    utterance.onstart = () => {
      if (session !== tts.session) return;
      tts.failures = 0;
      tts.startedAny = true;
    };
    utterance.onend = () => {
      if (session !== tts.session || tts.paused) return;
      ttsAdvance(session);
    };
    utterance.onerror = (event) => {
      if (session !== tts.session) return;
      const reason = event && event.error;
      if (reason === 'canceled' || reason === 'interrupted') return;
      tts.failures += 1;
      tts.hadError = true;
      const fatalReasons = ['synthesis-failed', 'language-unavailable', 'voice-unavailable', 'audio-busy', 'audio-hardware', 'network', 'not-allowed'];
      if (!tts.startedAny || tts.failures >= 2 || fatalReasons.includes(reason)) {
        finishTts(false);
        toast('当前设备无法使用语音朗读，请检查系统声音与中文语音包。', { icon: 'info', duration: 5500 });
        return;
      }
      ttsAdvance(session);
    };
    try {
      window.speechSynthesis.speak(utterance);
    } catch {
      finishTts(false);
      toast('朗读启动失败，请检查系统语音设置。', { icon: 'info' });
    }
  }
  function toggleTtsPause() {
    if (!tts.playing || !tts.queue.length) return;
    if (!speechSupported) return;
    tts.session += 1;
    cancelSpeechTimer();
    try { window.speechSynthesis.cancel(); } catch { /* ignore */ }
    if (tts.paused) {
      tts.paused = false;
      const session = tts.session;
      renderTtsUi();
      tts.timer = window.setTimeout(() => speakTtsChunk(session), 90);
    } else {
      tts.paused = true;
      renderTtsUi();
    }
  }
  function ttsSkip(delta) {
    if (!tts.playing || !tts.queue.length) return;
    const target = tts.index + delta;
    if (target < 0 || target >= tts.queue.length) return;
    tts.session += 1;
    cancelSpeechTimer();
    try { window.speechSynthesis.cancel(); } catch { /* ignore */ }
    tts.index = target;
    tts.chunkIndex = 0;
    tts.paused = false;
    tts.failures = 0;
    renderTtsUi(true);
    const session = tts.session;
    tts.timer = window.setTimeout(() => speakTtsChunk(session), 120);
  }
  function stopTtsByUser() {
    stopTts({ silent: true });
  }
  function changeTtsRate() {
    const value = Number(ttsRate.value);
    if (![0.8, 1, 1.2, 1.5].includes(value)) return;
    tts.rate = value;
    saveUi();
    if (tts.playing && !tts.paused && speechSupported) {
      tts.session += 1;
      cancelSpeechTimer();
      try { window.speechSynthesis.cancel(); } catch { /* ignore */ }
      const session = tts.session;
      tts.timer = window.setTimeout(() => speakTtsChunk(session), 100);
    }
  }
  // Keep a small watchdog for browsers (notably mobile WebViews) that report
  // "speaking" but stall after being backgrounded.
  window.setInterval(() => {
    if (!tts.playing || tts.paused || !speechSupported) return;
    try {
      // Some Chromium builds pause long-running synthesis silently. If the
      // engine is paused even though the reader is not, nudge it forward.
      if (window.speechSynthesis.paused) window.speechSynthesis.resume();
    } catch { /* ignore */ }
  }, 4000);

  // =========================================================
  // Rendering: Notes
  // =========================================================
  function visibleNotes() {
    const query = noteQuery.trim().toLowerCase();
    const notes = getActiveNotes();
    if (!query) return notes;
    return notes.filter((note) => `${note.title}\n${note.content}`.toLowerCase().includes(query));
  }
  function ensureNoteSelection() {
    const notes = getActiveNotes();
    if (ui.selectedNoteId && notes.some((note) => note.id === ui.selectedNoteId)) return;
    ui.selectedNoteId = notes.length ? notes[0].id : null;
    saveUi();
  }
  function selectedNote() {
    return ui.selectedNoteId ? findNote(ui.selectedNoteId) : null;
  }
  function charCount(text) {
    return String(text || '').replace(/\s/g, '').length;
  }
  function updateNoteMetrics(note) {
    noteWordCount.textContent = `${charCount(note.content)} 字`;
    noteTimestamp.textContent = `编辑于 ${formatShortDateTime(note.updatedAt)}`;
  }
  function renderNotes() {
    ensureNoteSelection();
    const note = selectedNote();
    noteCount.textContent = String(getActiveNotes().length);
    renderNotesList();
    if (note) {
      noteEmpty.hidden = true;
      noteEditor.hidden = false;
      noteTitleInput.value = note.title;
      noteContentInput.value = note.content;
      updateNoteMetrics(note);
      noteSaved.classList.remove('is-saving');
      noteSaved.innerHTML = `${icon('check')}已自动保存`;
    } else {
      noteEmpty.hidden = false;
      noteEditor.hidden = true;
      noteTitleInput.value = '';
      noteContentInput.value = '';
    }
    renderTtsUi();
  }
  function renderNotesList() {
    const notes = visibleNotes();
    const readingId = currentTtsNoteId();
    if (notes.length) {
      notesList.innerHTML = notes.map((note) => {
        const snippet = note.content.replace(/\s+/g, ' ').trim().slice(0, 82);
        const isReading = readingId === note.id;
        return `<button type="button" class="note-list-item${note.id === ui.selectedNoteId ? ' is-selected' : ''}${isReading ? ' is-reading' : ''}" data-note-id="${note.id}">
          <p class="note-item-title">${isReading ? '<span class="reading-bars" aria-hidden="true"><i></i><i></i><i></i></span>' : ''}<span>${escapeHtml(note.title || '未命名笔记')}</span></p>
          <p class="note-item-snippet">${escapeHtml(snippet || '暂无正文')}</p>
          <div class="note-item-meta"><span>${escapeHtml(formatShortDateTime(note.updatedAt))}</span><span>${charCount(note.content)} 字</span></div>
        </button>`;
      }).join('');
    } else {
      notesList.innerHTML = '';
    }
    notesListEmpty.hidden = notes.length > 0;
    if (notes.length === 0) {
      const hasActive = getActiveNotes().length > 0;
      notesListEmpty.querySelector('h3').textContent = hasActive ? '没有找到匹配的笔记' : '还没有笔记';
      notesListEmpty.querySelector('p').textContent = hasActive ? '换个关键词试试，或者清空搜索。' : '新建一篇笔记，记下今天读到的金句与思考。';
    }
  }
  function markNoteSaving() {
    noteSaved.classList.add('is-saving');
    noteSaved.innerHTML = `${icon('clock')}保存中…`;
  }
  function markNoteSaved() {
    noteSaved.classList.remove('is-saving');
    noteSaved.innerHTML = `${icon('check')}已自动保存`;
  }
  function noteInputChanged() {
    const note = selectedNote();
    if (!note) return;
    note.title = noteTitleInput.value.slice(0, 90);
    note.content = noteContentInput.value.slice(0, 200000);
    note.updatedAt = Date.now();
    updateNoteMetrics(note);
    markNoteSaving();
    renderNotesList();
    if (noteSaveTimeout) window.clearTimeout(noteSaveTimeout);
    noteSaveTimeout = window.setTimeout(() => {
      saveState();
      noteSaveTimeout = null;
      markNoteSaved();
    }, 420);
  }
  function flushNoteSave() {
    if (!noteSaveTimeout) return;
    window.clearTimeout(noteSaveTimeout);
    noteSaveTimeout = null;
    saveState();
    markNoteSaved();
  }
  function selectNote(noteId, { focusTitle = false } = {}) {
    flushNoteSave();
    if (!findNote(noteId)) return;
    ui.selectedNoteId = noteId;
    saveUi();
    if (window.matchMedia('(max-width: 760px)').matches) notesShell.classList.add('reading');
    else notesShell.classList.add('reading');
    renderNotes();
    notesList.querySelector(`[data-note-id="${CSS.escape(noteId)}"]`)?.scrollIntoView({ block: 'nearest' });
    if (focusTitle) {
      window.setTimeout(() => noteTitleInput.focus(), 30);
    }
  }
  function createNote() {
    flushNoteSave();
    const now = Date.now();
    const note = { id: uid('n'), title: '', content: '', createdAt: now, updatedAt: now, deletedAt: null };
    state.notes.push(note);
    ui.selectedNoteId = note.id;
    saveState();
    saveUi();
    noteQuery = '';
    noteSearch.value = '';
    notesShell.classList.add('reading');
    renderNotes();
    noteTitleInput.focus();
  }
  async function deleteSelectedNote() {
    const note = selectedNote();
    if (!note) return;
    const confirmed = await askConfirm({
      title: '删除这篇笔记？',
      message: `“${note.title || '未命名笔记'}”删除后无法在应用内恢复。备份文件里保存的旧副本除外。`,
      okText: '删除笔记',
      danger: true,
    });
    if (!confirmed) return;
    flushNoteSave();
    if (tts.playing) stopTts({ silent: true });
    const now = Date.now();
    note.deletedAt = now;
    note.updatedAt = now;
    note.title = '';
    note.content = '';
    saveState();
    ui.selectedNoteId = null;
    ensureNoteSelection();
    saveUi();
    notesShell.classList.remove('reading');
    renderNotes();
    toast('笔记已删除');
  }
  function noteBackToList() {
    notesShell.classList.remove('reading');
    noteEmpty.hidden = true;
    const note = selectedNote();
    if (note) { noteEditor.hidden = false; } else { noteEditor.hidden = true; noteEmpty.hidden = false; }
    notesList.querySelector('.note-list-item.is-selected')?.scrollIntoView({ block: 'nearest' });
  }

  // =========================================================
  // Layout
  // =========================================================
  function updateLayoutControls() {
    const layout = state.settings.layout;
    $$('#layoutSideSeg [data-side]').forEach((button) => button.classList.toggle('active', button.dataset.side === layout.calendarSide));
    $$('#layoutDensitySeg [data-density]').forEach((button) => button.classList.toggle('active', button.dataset.density === layout.density));
    layoutWidthRange.value = String(layout.calendarWidth);
    layoutWidthValue.textContent = `${layout.calendarWidth} px`;
    sidebarCollapseToggle.checked = Boolean(layout.sidebarCollapsed);
  }
  function applyLayout() {
    const layout = state.settings.layout;
    const width = window.innerWidth;
    app.dataset.density = layout.density;
    todayWorkspace.dataset.calendarSide = layout.calendarSide;
    todayWorkspace.style.setProperty('--calendar-width', `${layout.calendarWidth}px`);
    const autoCollapsed = width > 900 && width <= 1120;
    const collapsed = width > 900 && (autoCollapsed || layout.sidebarCollapsed);
    app.classList.toggle('sidebar-collapsed', collapsed);
    app.classList.toggle('auto-collapsed', autoCollapsed);
    sidebarToggle.title = collapsed ? '展开侧边导航' : '收起侧边导航';
    sidebarToggle.setAttribute('aria-label', sidebarToggle.title);
    const use = sidebarToggle.querySelector('use');
    if (use) use.setAttribute('href', collapsed ? '#i-chevron-right' : '#i-chevron-left');
    updateLayoutControls();
  }
  function toggleSidebar() {
    state.settings.layout.sidebarCollapsed = !state.settings.layout.sidebarCollapsed;
    saveState();
    applyLayout();
  }

  // =========================================================
  // Rendering: Data & settings
  // =========================================================
  function renderData() {
    const now = new Date();
    const totalSeconds = totalStudySeconds();
    const totalMinutes = Math.floor(totalSeconds / 60);
    const totalCheckins = Object.keys(state.checkins).length;
    const currentStreak = calcCurrentStreak();
    const longestStreak = calcLongestStreak();
    const notes = getActiveNotes();
    const active = getActiveTasks();
    const studyValue = totalMinutes >= 60 ? (totalMinutes / 60).toFixed(1) : String(totalMinutes);
    const studyUnit = totalMinutes >= 60 ? '小时' : '分钟';
    const lastNote = notes.length ? notes.reduce((latest, note) => Math.max(latest, note.updatedAt || 0), 0) : null;
    dataStats.innerHTML = [
      `<article class="stat-card"><div class="stat-label">${icon('clock')}累计学习</div><div class="stat-value">${escapeHtml(studyValue)}<small>${studyUnit}</small></div><div class="stat-foot">累计专注 ${escapeHtml(formatMinutes(totalMinutes))}</div></article>`,
      `<article class="stat-card"><div class="stat-label">${icon('check-circle')}累计打卡</div><div class="stat-value">${totalCheckins}<small>次</small></div><div class="stat-foot">本月 ${currentMonthCheckins()} 次</div></article>`,
      `<article class="stat-card"><div class="stat-label">${icon('flame')}连续打卡</div><div class="stat-value">${currentStreak}<small>天</small></div><div class="stat-foot">最长连续 ${longestStreak} 天</div></article>`,
      `<article class="stat-card"><div class="stat-label">${icon('note')}学习笔记</div><div class="stat-value">${notes.length}<small>篇</small></div><div class="stat-foot">${lastNote ? `最近编辑 ${escapeHtml(formatShortDateTime(lastNote))}` : '还没有笔记'}</div></article>`,
    ].join('');

    const chartDays = [];
    for (let i = CHART_DAYS - 1; i >= 0; i -= 1) {
      const date = addDays(now, -i);
      chartDays.push({ date, key: dateKey(date), seconds: studySecondsForDate(dateKey(date)) });
    }
    const maxSeconds = Math.max(1, ...chartDays.map((day) => day.seconds));
    weekChart.innerHTML = chartDays.map((day, index) => {
      const ratio = day.seconds > 0 ? Math.max(0.06, day.seconds / maxSeconds) : 0;
      const minutes = Math.floor(day.seconds / 60);
      const isToday = index === chartDays.length - 1;
      const label = `${day.date.getMonth() + 1}月${day.date.getDate()}日 · ${isToday ? '今天' : `周${WEEKDAYS_SHORT[day.date.getDay()]}`}`;
      const value = formatChartValue(day.seconds);
      return `<div class="chart-col${isToday ? ' is-today' : ''}" title="${label} · ${formatDurationFromSeconds(day.seconds)}">
        <div class="chart-value">${value}</div>
        <div class="chart-bar-track"><div class="chart-bar" style="height:${Math.round(ratio * 100)}%"></div></div>
        <div class="chart-label${isToday ? ' is-today' : ''}"><span>${isToday ? '今天' : `周${WEEKDAYS_SHORT[day.date.getDay()]}`}</span><small>${day.date.getMonth() + 1}/${day.date.getDate()}</small></div>
      </div>`;
    }).join('');
    const weekSeconds = chartDays.reduce((sum, day) => sum + day.seconds, 0);
    chartTotal.textContent = formatMinutes(Math.floor(weekSeconds / 60));
    lastBackupText.textContent = state.settings.lastBackupAt ? `上次备份：${formatFullDateTime(state.settings.lastBackupAt)}` : '尚未备份';

    soundToggle.checked = Boolean(state.settings.sound);
    notifyToggle.checked = Boolean(state.settings.notify);
    autoFsToggle.checked = Boolean(state.settings.autoFullscreen);
    autoFsRow.hidden = isDesktop;
    notifyRow.hidden = !isDesktop && !('Notification' in window);
    if (!isDesktop && !('Notification' in window)) notifyToggle.checked = false;
    layoutEntryBtn.hidden = false;

    installAppBtn.hidden = isDesktop || !deferredInstallPrompt;
    if (isDesktop) {
      installTip.textContent = '桌面版已就绪：窗口默认全屏，学习网页会在应用内浏览器中打开，数据仍保存在本机。';
    } else if (deferredInstallPrompt) {
      installTip.textContent = '可以将研习日历安装到桌面，像原生应用一样全屏打开。';
    } else {
      installTip.textContent = 'Windows 用户可直接运行桌面版；鸿蒙用户可以在浏览器菜单中「添加到桌面」，或打开单文件版。';
    }
    if (active.length === 0) layoutEntryBtn.hidden = false;
  }

  // =========================================================
  // Data import / export
  // =========================================================
  function makeBackupPayload() {
    flushNoteSave();
    return {
      app: 'yanxi-calendar',
      version: 1,
      exportedAt: new Date().toISOString(),
      data: JSON.parse(JSON.stringify({
        schema: state.schema,
        tasks: state.tasks,
        records: state.records,
        checkins: state.checkins,
        notes: state.notes,
        settings: state.settings,
        meta: state.meta,
      })),
    };
  }
  function markBackupDone() {
    state.settings.lastBackupAt = Date.now();
    saveState();
    lastBackupText.textContent = `上次备份：${formatFullDateTime(state.settings.lastBackupAt)}`;
    if (currentView === 'data') {
      // Avoid re-rendering the whole page while a code dialog is open.
      const codeOpen = (exportCodeDialog && exportCodeDialog.open) || (importCodeDialog && importCodeDialog.open);
      // The timestamp label is already updated above; nothing else is needed.
    }
  }
  function downloadFile(filename, content, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  }
  async function exportBackupFile() {
    flushNoteSave();
    const payload = makeBackupPayload();
    const filename = `研习日历备份-${todayKey()}.json`;
    const json = JSON.stringify(payload, null, 2);
    if (isDesktop && desktopBridge.saveBackup) {
      try {
        const result = await desktopBridge.saveBackup(filename, json);
        if (result && result.saved) {
          markBackupDone();
          toast('备份文件已保存');
        } else if (result && result.error) {
          toast(`保存失败：${result.error}`, { icon: 'info', duration: 5000 });
        }
      } catch (error) {
        toast('导出失败，请重试', { icon: 'info' });
      }
      return;
    }
    downloadFile(filename, json, 'application/json');
    markBackupDone();
    toast('备份文件已开始下载');
  }

  function bytesToBase64(bytes) {
    let binary = '';
    const chunk = 0x4000;
    for (let i = 0; i < bytes.length; i += chunk) {
      binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
    }
    return btoa(binary);
  }
  function base64ToBytes(base64) {
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
    return bytes;
  }
  async function encodeBackupCode(payload) {
    const json = JSON.stringify(payload);
    const raw = new TextEncoder().encode(json);
    if (typeof CompressionStream !== 'undefined') {
      const compressedStream = new Blob([raw]).stream().pipeThrough(new CompressionStream('gzip'));
      const compressed = new Uint8Array(await new Response(compressedStream).arrayBuffer());
      return `YX1:${bytesToBase64(compressed)}`;
    }
    return `YX0:${bytesToBase64(raw)}`;
  }
  async function decodeBackupCode(code) {
    const compact = String(code || '').replace(/\s+/g, '');
    if (!compact) throw new Error('备份码为空。');
    let prefix = '';
    let body = compact;
    if (compact.startsWith('YX1:') || compact.startsWith('YX0:')) {
      prefix = compact.slice(0, 4);
      body = compact.slice(4);
    }
    if (!body) throw new Error('备份码不完整。');
    let bytes = base64ToBytes(body);
    if (prefix === 'YX1:') {
      if (typeof DecompressionStream === 'undefined') throw new Error('当前浏览器不支持解压此备份码。');
      const decompressed = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
      bytes = new Uint8Array(await new Response(decompressed).arrayBuffer());
    } else if (prefix && prefix !== 'YX0:') {
      throw new Error('备份码格式无法识别。');
    }
    const json = new TextDecoder().decode(bytes);
    return JSON.parse(json);
  }

  async function copyText(text) {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch { /* fall through to legacy copy */ }
    try {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.setAttribute('readonly', '');
      textarea.style.position = 'fixed';
      textarea.style.left = '-9999px';
      textarea.style.top = '0';
      document.body.appendChild(textarea);
      textarea.focus();
      textarea.select();
      const ok = document.execCommand('copy');
      textarea.remove();
      return ok;
    } catch { return false; }
  }

  async function openExportCodeDialog() {
    flushNoteSave();
    const payload = makeBackupPayload();
    exportCodeBox.value = '正在生成备份码…';
    openDialog(exportCodeDialog);
    try {
      const code = await encodeBackupCode(payload);
      exportCodeBox.value = code;
      markBackupDone();
      const copied = await copyText(code);
      toast(copied ? '备份码已生成并复制，可粘贴到另一台设备' : '备份码已生成，请点击“复制备份码”', { icon: 'copy' });
    } catch (error) {
      exportCodeBox.value = '';
      toast('生成备份码失败，请改用备份文件', { icon: 'info' });
    }
  }

  function normalizeImportPayload(payload) {
    if (!payload || typeof payload !== 'object') throw new Error('备份内容不是有效的 JSON 对象。');
    if (payload.app !== 'yanxi-calendar') throw new Error('这不是研习日历的备份文件。');
    if (!payload.data || typeof payload.data !== 'object') throw new Error('备份文件缺少数据内容。');
    return {
      app: payload.app,
      version: Number(payload.version) || 1,
      exportedAt: payload.exportedAt || null,
      normalized: normalizeState(payload.data),
      source: payload,
    };
  }

  function countActive(items) { return items.filter((item) => !item.deletedAt).length; }

  function openImportDialog(parsed, sourceLabel = '') {
    pendingImport = parsed;
    const data = parsed.normalized;
    importMeta.textContent = `备份创建于 ${formatImportedAt(parsed.exportedAt)}${sourceLabel ? ` · ${sourceLabel}` : ''}`;
    importSummary.innerHTML = [
      `<span>${countActive(data.tasks)} 项任务</span>`,
      `<span>${Object.keys(data.checkins).length} 次打卡</span>`,
      `<span>${countActive(data.notes)} 篇笔记</span>`,
    ].join('');
    openDialog(importDialog);
  }

  function mergeTasks(local, incoming) {
    const map = new Map(local.map((task) => [task.id, task]));
    for (const task of incoming) {
      const current = map.get(task.id);
      if (!current || (task.updatedAt || 0) > (current.updatedAt || 0)) map.set(task.id, task);
    }
    return Array.from(map.values());
  }
  function mergeNotes(local, incoming) {
    const map = new Map(local.map((note) => [note.id, note]));
    for (const note of incoming) {
      const current = map.get(note.id);
      if (!current || (note.updatedAt || 0) > (current.updatedAt || 0)) map.set(note.id, note);
    }
    return Array.from(map.values());
  }
  function mergeStates(local, incoming) {
    const merged = {
      schema: SCHEMA_VERSION,
      tasks: mergeTasks(local.tasks, incoming.tasks),
      notes: mergeNotes(local.notes, incoming.notes),
      records: JSON.parse(JSON.stringify(local.records || {})),
      checkins: JSON.parse(JSON.stringify(local.checkins || {})),
      settings: sanitizeSettings(local.settings),
      meta: {
        createdAt: Math.min(local.meta?.createdAt || Date.now(), incoming.meta?.createdAt || Date.now()),
        updatedAt: Date.now(),
        version: APP_VERSION,
      },
    };
    for (const [date, day] of Object.entries(incoming.records || {})) {
      if (!merged.records[date]) merged.records[date] = {};
      for (const [taskId, record] of Object.entries(day)) {
        const existing = merged.records[date][taskId];
        if (!existing) {
          merged.records[date][taskId] = { ...record };
        } else {
          const newer = (record.updatedAt || 0) > (existing.updatedAt || 0) ? record : existing;
          merged.records[date][taskId] = {
            seconds: Math.max(Number(existing.seconds) || 0, Number(record.seconds) || 0),
            progress: Number(newer.progress) || 0,
            completed: Boolean(newer.completed),
            completedAt: newer.completedAt || null,
            updatedAt: Math.max(existing.updatedAt || 0, record.updatedAt || 0),
          };
        }
      }
    }
    for (const [date, checkin] of Object.entries(incoming.checkins || {})) {
      const existing = merged.checkins[date];
      if (!existing) merged.checkins[date] = { ...checkin };
      else merged.checkins[date] = {
        at: Math.min(existing.at || checkin.at, checkin.at || existing.at),
        tasks: Math.max(existing.tasks || 0, checkin.tasks || 0),
        completed: Math.max(existing.completed || 0, checkin.completed || 0),
        minutes: Math.max(existing.minutes || 0, checkin.minutes || 0),
      };
    }
    return normalizeState(merged);
  }

  async function applyImport(mode) {
    if (!pendingImport) return;
    const parsed = pendingImport;
    const incoming = parsed.normalized;
    pendingImport = null;
    if (mode === 'replace') {
      stopTts({ silent: true });
      state = normalizeState(JSON.parse(JSON.stringify(incoming)));
      activeTimer = null;
      saveTimer();
      calState = { year: new Date().getFullYear(), month: new Date().getMonth(), selectedKey: todayKey() };
      ui.selectedNoteId = null;
      saveUi();
      applyLayout();
      saveState();
      saveUi();
      renderToday();
      renderNotes();
      renderData();
    } else {
      state = mergeStates(state, incoming);
      if (activeTimer) {
        const timerTask = findTask(activeTimer.taskId);
        if (!timerTask || (getRecord(activeTimer.date, activeTimer.taskId) || {}).completed) {
          activeTimer = null;
          saveTimer();
        }
      }
      saveState();
      renderToday();
      renderNotes();
      renderData();
      applyLayout();
    }
    closeDialog(importDialog);
    toast(mode === 'replace' ? '已用备份覆盖本机数据' : '备份已合并导入', { icon: 'check' });
  }
  async function handleImportFile(file) {
    if (!file) return;
    if (file.size > 30 * 1024 * 1024) {
      toast('备份文件过大（超过 30 MB）', { icon: 'info' });
      return;
    }
    try {
      const text = await file.text();
      const raw = JSON.parse(text);
      const parsed = normalizeImportPayload(raw);
      openImportDialog(parsed, `文件：${file.name}`);
    } catch (error) {
      console.warn('导入失败', error);
      toast(error && error.message ? error.message : '无法读取这个备份文件', { icon: 'info', duration: 4500 });
    }
  }
  async function readImportCode() {
    importCodeError.hidden = true;
    importCodeError.textContent = '';
    const code = importCodeBox.value.trim();
    if (!code) {
      importCodeError.textContent = '请先粘贴备份码。';
      importCodeError.hidden = false;
      return;
    }
    try {
      const raw = await decodeBackupCode(code);
      const parsed = normalizeImportPayload(raw);
      closeDialog(importCodeDialog);
      openImportDialog(parsed, '备份码');
    } catch (error) {
      importCodeError.textContent = error && error.message ? error.message : '备份码无法解析，请检查是否复制完整。';
      importCodeError.hidden = false;
    }
  }

  async function resetAllData() {
    const confirmed = await askConfirm({
      title: '清空全部数据？',
      message: '任务、学习记录、打卡、笔记和布局都会恢复为初始状态，且无法撤销。建议先导出备份。',
      okText: '清空并恢复初始状态',
      danger: true,
    });
    if (!confirmed) return;
    stopTts({ silent: true });
    activeTimer = null;
    saveTimer();
    state = createInitialState();
    calState = { year: new Date().getFullYear(), month: new Date().getMonth(), selectedKey: todayKey() };
    ui.selectedNoteId = null;
    saveUi();
    saveState();
    applyLayout();
    renderAll();
    toast('已清空全部数据，恢复为默认任务');
  }

  // =========================================================
  // Dialogs: confirm, completion
  // =========================================================
  function askConfirm({ title, message, okText = '确认', cancelText = '取消', danger = false }) {
    return new Promise((resolve) => {
      if (confirmDialog.open) {
        const oldResolver = confirmResolver;
        confirmResolver = null;
        confirmDialog.close('cancel');
        if (oldResolver) oldResolver(false);
      }
      confirmResolver = resolve;
      confirmTitle.textContent = title;
      confirmMessage.textContent = message;
      confirmOkBtn.textContent = okText;
      confirmOkBtn.classList.toggle('is-danger', Boolean(danger));
      confirmMark.classList.toggle('is-danger', Boolean(danger));
      confirmMark.innerHTML = icon(danger ? 'trash' : 'info');
      confirmDialog.returnValue = '';
      openDialog(confirmDialog);
    });
  }
  confirmOkBtn.addEventListener('click', () => closeDialogWithValue(confirmDialog, 'ok'));
  confirmCancelBtn.addEventListener('click', () => closeDialogWithValue(confirmDialog, 'cancel'));
  function closeDialogWithValue(dialog, value) {
    if (!dialog) return;
    dialog.returnValue = value;
    if (dialog.open) dialog.close(value);
  }
  confirmDialog.addEventListener('close', () => {
    const resolver = confirmResolver;
    confirmResolver = null;
    if (resolver) resolver(confirmDialog.returnValue === 'ok');
  });

  function allTasksDoneToday() {
    const today = todayKey();
    const tasks = getActiveTasks();
    return tasks.length > 0 && tasks.every((task) => (getRecord(today, task.id) || {}).completed);
  }
  function showDoneForResult(result) {
    const task = result.task;
    const record = result.record;
    const today = todayKey();
    const isForToday = result.date === today;
    const checked = Boolean(state.checkins[today]);
    const ready = isForToday && canCheckinToday().status === 'ready';
    titleAlert = true;
    document.title = '✓ 已完成学习 · 研习日历';
    doneMessage.textContent = isForToday
      ? '这一段时间，你专注地完成了学习任务。'
      : `这一轮计时属于 ${formatDateLabel(result.date)}，已为你记入当天的学习记录。`;
    doneTask.innerHTML = `<span class="done-task-icon">${icon('check')}</span><span><strong>${escapeHtml(task.title)}</strong><small>${task.minutes} 分钟 · ${task.mode === 'book' ? '书本学习' : '网址学习'}${task.mode === 'book' && task.book ? ` · ${escapeHtml(task.book)}` : ''}</small></span>`;
    doneHint.hidden = true;
    doneHint.textContent = '';
    if (ready) {
      doneHint.hidden = false;
      doneHint.textContent = '今日全部任务已完成，可以打卡了。';
    } else if (isForToday && checked && allTasksDoneToday()) {
      doneHint.hidden = false;
      doneHint.textContent = '今日已打卡，今天也圆满完成了。';
    } else if (isForToday) {
      const status = canCheckinToday();
      if (status.status === 'pending') {
        doneHint.hidden = false;
        doneHint.textContent = `还需要完成 ${status.remaining} 项任务，才能打卡。`;
      }
    }
    doneCheckinBtn.hidden = !ready;
    doneCheckinBtn.textContent = '去打卡';
    doneKeepBtn.textContent = ready ? '继续加油' : '好的';
    openDialog(doneDialog);
    playChime();
    notifyCompletion(result);
  }
  function closeDoneDialog() {
    if (doneDialog.open) doneDialog.close();
  }
  doneDialog.addEventListener('close', () => {
    titleAlert = false;
    updateDocumentTitle();
  });
  doneKeepBtn.addEventListener('click', closeDoneDialog);
  doneCheckinBtn.addEventListener('click', () => {
    closeDoneDialog();
    if (browserOverlay && !browserOverlay.hidden) closeBrowserOverlay();
    if (currentView !== 'today') navigateTo('today');
    // Ensure the latest state is rendered before attempting to check in.
    renderToday();
    if (canCheckinToday().status === 'ready') performCheckin();
  });

  // =========================================================
  // Notifications & audio
  // =========================================================
  function ensureAudio() {
    try {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) return;
      if (!audioCtx) audioCtx = new AudioContextClass();
      if (audioCtx.state === 'suspended') {
        const resume = audioCtx.resume();
        if (resume && typeof resume.catch === 'function') resume.catch(() => {});
      }
    } catch { /* audio is optional */ }
  }
  function playChime() {
    if (!state.settings.sound || !audioCtx) return;
    try {
      const now = audioCtx.currentTime;
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((frequency, index) => {
        const oscillator = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        oscillator.type = 'sine';
        oscillator.frequency.setValueAtTime(frequency, now + index * 0.14);
        gain.gain.setValueAtTime(0.0001, now + index * 0.14);
        gain.gain.exponentialRampToValueAtTime(0.16, now + index * 0.14 + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + index * 0.14 + 0.8);
        oscillator.connect(gain);
        gain.connect(audioCtx.destination);
        oscillator.start(now + index * 0.14);
        oscillator.stop(now + index * 0.14 + 0.86);
      });
    } catch { /* ignore */ }
  }
  async function maybeRequestNotifyPermission() {
    if (isDesktop || !('Notification' in window)) return;
    if (!state.settings.notify || state.settings.notifyAsked) return;
    state.settings.notifyAsked = true;
    if (Notification.permission === 'granted') { saveState(); return; }
    if (Notification.permission === 'denied') { state.settings.notify = false; saveState(); return; }
    saveState();
    try {
      const permission = await Notification.requestPermission();
      if (permission !== 'granted') {
        state.settings.notify = false;
        saveState();
        if (currentView === 'data') renderData();
        if (permission === 'denied') toast('系统通知未获授权，将在应用内提醒你。', { icon: 'info' });
      } else if (currentView === 'data') {
        renderData();
      }
    } catch { /* ignore */ }
  }
  function notifyCompletion(result) {
    const task = result.task;
    const body = `${task.title} · ${task.minutes} 分钟`;
    if (isDesktop && desktopBridge.notifyCompletion) {
      desktopBridge.notifyCompletion({
        title: '已完成学习',
        body,
        taskTitle: task.title,
        date: result.date,
        allDone: result.date === todayKey() ? allTasksDoneToday() : false,
      });
      return;
    }
    if (state.settings.notify && 'Notification' in window && Notification.permission === 'granted') {
      try {
        const notification = new Notification('已完成学习', {
          body,
          icon: 'icons/icon-192.png',
          tag: `yanxi-complete-${task.id}`,
        });
        notification.onclick = () => { window.focus(); notification.close(); };
      } catch { /* ignore */ }
    }
  }

  // =========================================================
  // Fullscreen
  // =========================================================
  function updateFullscreenIcon(fullscreen = currentFullscreenState) {
    currentFullscreenState = Boolean(fullscreen);
    for (const button of [fullscreenBtn, fullscreenBtnData]) {
      if (!button) continue;
      const use = button.querySelector('use');
      if (use) use.setAttribute('href', fullscreen ? '#i-exit-fullscreen' : '#i-fullscreen');
      button.title = fullscreen ? '退出全屏' : '进入全屏';
      button.setAttribute('aria-label', fullscreen ? '退出全屏' : '进入全屏');
    }
  }
  async function toggleFullscreen() {
    if (isDesktop && desktopBridge.toggleFullscreen) {
      try {
        const value = await desktopBridge.toggleFullscreen();
        updateFullscreenIcon(Boolean(value));
      } catch { /* ignore */ }
      return;
    }
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else if (document.documentElement.requestFullscreen) await document.documentElement.requestFullscreen();
    } catch { /* browsers may reject fullscreen without a user gesture */ }
  }
  function armWebAutoFullscreen() {
    if (isDesktop || !state.settings.autoFullscreen) return;
    if (!document.documentElement.requestFullscreen) return;
    if (document.fullscreenElement) return;
    if (window.matchMedia && window.matchMedia('(display-mode: fullscreen)').matches) return;
    let armed = true;
    let fullscreenButtonEvent = false;
    let hintNode = null;
    const cleanup = () => {
      armed = false;
      if (autoFullscreenTimer) { window.clearTimeout(autoFullscreenTimer); autoFullscreenTimer = null; }
      if (hintNode) {
        const nodeToRemove = hintNode;
        hintNode = null;
        nodeToRemove.classList.add('is-leaving');
        window.setTimeout(() => nodeToRemove.remove(), 260);
      }
      document.removeEventListener('pointerdown', onPointer, true);
      document.removeEventListener('keydown', onKey, true);
      document.removeEventListener('fullscreenchange', onFullscreenChange);
    };
    const onFullscreenChange = () => {
      if (document.fullscreenElement) cleanup();
    };
    const enter = () => {
      cleanup();
      if (document.fullscreenElement) return;
      try {
        const promise = document.documentElement.requestFullscreen();
        if (promise && typeof promise.catch === 'function') promise.catch(() => {});
      } catch { /* ignore */ }
    };
    const onPointer = (event) => {
      fullscreenButtonEvent = Boolean(event.target && event.target.closest && event.target.closest('#fullscreenBtn, #fullscreenBtnData'));
      if (fullscreenButtonEvent) return;
      enter();
    };
    const onKey = (event) => {
      if (event.key === 'F11' || event.key === 'Escape') return;
      enter();
    };
    document.addEventListener('pointerdown', onPointer, true);
    document.addEventListener('keydown', onKey, true);
    document.addEventListener('fullscreenchange', onFullscreenChange);
    // Inform the user without blocking the app. The browser needs the first
    // gesture to grant fullscreen, so this subtle hint makes that explicit.
    autoFullscreenTimer = window.setTimeout(() => {
      if (!armed) return;
      if (document.fullscreenElement) return;
      hintNode = toast('轻点任意位置，进入全屏学习模式', { icon: 'fullscreen', duration: 4200 });
    }, 1000);
  }

  // =========================================================
  // Navigation
  // =========================================================
  const VIEW_TITLES = {
    today: '研习日历 · 今日学习',
    notes: '研习日历 · 学习笔记',
    data: '研习日历 · 数据与设置',
  };
  function updateDocumentTitle() {
    if (!titleAlert) document.title = VIEW_TITLES[currentView] || VIEW_TITLES.today;
  }
  function parseViewFromHash() {
    const hash = (location.hash || '').replace(/^#\/?/, '').split('?')[0];
    return VIEW_TITLES[hash] ? hash : 'today';
  }
  function navigateTo(view) {
    if (!VIEW_TITLES[view]) view = 'today';
    const target = `#/${view}`;
    if (location.hash === target) setActiveView(view);
    else location.hash = target;
  }
  function setActiveView(view) {
    if (!VIEW_TITLES[view]) view = 'today';
    if (currentView === 'notes' && view !== 'notes') {
      flushNoteSave();
      if (tts.playing) stopTts({ silent: true });
      notesShell.classList.remove('reading');
    }
    currentView = view;
    $$('.view').forEach((section) => section.classList.toggle('active', section.id === `view-${view}`));
    $$('[data-nav]').forEach((button) => button.classList.toggle('active', button.dataset.nav === view));
    const activeView = $(`#view-${view}`);
    if (activeView) activeView.scrollTop = 0;
    titleAlert = false;
    updateDocumentTitle();
    if (view === 'today') {
      renderToday();
    } else if (view === 'notes') {
      notesShell.classList.remove('reading');
      renderNotes();
    } else if (view === 'data') {
      renderData();
    }
  }

  // =========================================================
  // Entire UI
  // =========================================================
  function renderAll() {
    renderToday();
    renderNotes();
    renderData();
    applyLayout();
    updateFullscreenIcon(currentFullscreenState);
  }

  // =========================================================
  // Init
  // =========================================================
  function init() {
    // Reconcile persisted timer state.
    if (activeTimer) {
      const timerTask = findTask(activeTimer.taskId);
      if (!timerTask) { activeTimer = null; saveTimer(); }
      else if ((getRecord(activeTimer.date, activeTimer.taskId) || {}).completed) { activeTimer = null; saveTimer(); }
    }
    if (!ui.selectedNoteId) ensureNoteSelection();
    if (ui.selectedNoteId && !findNote(ui.selectedNoteId)) {
      ui.selectedNoteId = null;
      ensureNoteSelection();
      saveUi();
    }
    ttsRate.value = String(tts.rate);

    // Initial route (no history entry for the bootstrap redirect).
    const initial = parseViewFromHash();
    if (!location.hash) history.replaceState(null, '', `#/${initial}`);
    setActiveView(initial);

    // Fullscreen wiring.
    if (isDesktop) {
      autoFsRow.hidden = true;
      if (desktopBridge.onFullscreenChange) desktopBridge.onFullscreenChange((value) => updateFullscreenIcon(Boolean(value)));
      if (desktopBridge.isFullscreen) desktopBridge.isFullscreen().then((value) => updateFullscreenIcon(Boolean(value))).catch(() => {});
      updateFullscreenIcon(true);
    } else {
      if (!document.documentElement.requestFullscreen) {
        [fullscreenBtn, fullscreenBtnData].forEach((button) => { if (button) button.hidden = true; });
      }
      document.addEventListener('fullscreenchange', () => updateFullscreenIcon(Boolean(document.fullscreenElement)));
      updateFullscreenIcon(false);
      armWebAutoFullscreen();
    }

    // TTS voices.
    if (speechSupported) {
      refreshVoices();
      if (typeof window.speechSynthesis.addEventListener === 'function') {
        window.speechSynthesis.addEventListener('voiceschanged', refreshVoices);
      } else {
        window.speechSynthesis.onvoiceschanged = refreshVoices;
      }
    }

    // PWA install prompt.
    window.addEventListener('beforeinstallprompt', (event) => {
      event.preventDefault();
      deferredInstallPrompt = event;
      if (currentView === 'data') renderData();
    });
    window.addEventListener('appinstalled', () => {
      deferredInstallPrompt = null;
      if (currentView === 'data') renderData();
      toast('研习日历已安装到桌面');
    });

    // Service worker for the hosted PWA / single-source web build.
    if (!window.__YANXI_SINGLE_FILE__ && 'serviceWorker' in navigator && location.protocol.startsWith('http')) {
      window.addEventListener('load', () => {
        navigator.serviceWorker.register('./sw.js').catch((error) => console.warn('Service worker registration failed', error));
      });
    }

    // Persisted layout & initial save.
    applyLayout();
    saveState();
    saveUi();
    updateFocusBar();
    if (currentView === 'notes' && window.matchMedia('(max-width: 760px)').matches) notesShell.classList.remove('reading');
    tickTimer();
    window.setInterval(tickTimer, 250);

    // Day rollover: make sure the today view and calendar reflect the new day.
    window.setInterval(() => {
      if (todayKey() === currentDayKey) return;
      currentDayKey = todayKey();
      const now = new Date();
      calState = { year: now.getFullYear(), month: now.getMonth(), selectedKey: todayKey() };
      if (currentView === 'today') renderToday();
      else if (currentView === 'data') renderData();
      else if (currentView === 'notes') renderNotes();
    }, 20000);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) return;
      if (todayKey() !== currentDayKey) {
        currentDayKey = todayKey();
        if (currentView === 'today') renderToday();
      }
      // Resume audio context after a tab was in the background.
      if (audioCtx && audioCtx.state === 'suspended') {
        const resume = audioCtx.resume();
        if (resume && typeof resume.catch === 'function') resume.catch(() => {});
      }
      if (tts.playing && !tts.paused && speechSupported && tts.queue.length) {
        try {
          if (!window.speechSynthesis.speaking && !window.speechSynthesis.pending) {
            tts.session += 1;
            cancelSpeechTimer();
            const session = tts.session;
            tts.timer = window.setTimeout(() => speakTtsChunk(session), 300);
          }
        } catch { /* ignore */ }
      }
    });

    // Resize: fold the sidebar automatically on medium screens.
    let resizeFrame = 0;
    window.addEventListener('resize', () => {
      if (resizeFrame) cancelAnimationFrame(resizeFrame);
      resizeFrame = requestAnimationFrame(() => {
        resizeFrame = 0;
        applyLayout();
      });
    });
    window.addEventListener('pagehide', () => {
      // Closing or reloading the page should not keep counting wall-clock time
      // while the learner is away. The running session is paused (not lost);
      // reopening the app shows it as "已暂停" and it can be resumed.
      if (activeTimer && activeTimer.runningSince) {
        pauseActiveTimer();
      }
      if (noteSaveTimeout) {
        window.clearTimeout(noteSaveTimeout);
        noteSaveTimeout = null;
        saveState();
      }
    });

    // ---- Event wiring ----
    $$('[data-nav]').forEach((button) => {
      button.addEventListener('click', () => navigateTo(button.dataset.nav));
    });
    window.addEventListener('hashchange', () => setActiveView(parseViewFromHash()));

    taskList.addEventListener('click', (event) => {
      const actionButton = event.target.closest('[data-action]');
      if (!actionButton) return;
      const card = actionButton.closest('[data-task-id]');
      if (!card) return;
      const taskId = card.dataset.taskId;
      const action = actionButton.dataset.action;
      if (action === 'toggle-complete') toggleTaskComplete(taskId);
      else if (action === 'toggle-timer') toggleTimerForTask(taskId);
      else if (action === 'start-timer') toggleTimerForTask(taskId);
      else if (action === 'task-menu') {
        event.stopPropagation();
        if (!taskMenu.hidden && menuTaskId === taskId) closeTaskMenu();
        else openTaskMenu(taskId, actionButton);
      }
    });
    taskMenu.addEventListener('click', (event) => {
      const action = event.target.closest('[data-menu-action]');
      if (!action) return;
      const taskId = menuTaskId;
      closeTaskMenu();
      if (!taskId) return;
      if (action.dataset.menuAction === 'edit') openTaskDialog(taskId);
      else if (action.dataset.menuAction === 'delete') deleteTask(taskId);
    });
    document.addEventListener('click', (event) => {
      if (!taskMenu.hidden && !event.target.closest('#taskMenu')) closeTaskMenu();
    });

    newTaskBtn.addEventListener('click', () => openTaskDialog(null));
    emptyNewTaskBtn.addEventListener('click', () => openTaskDialog(null));
    taskModeSeg.addEventListener('click', (event) => {
      const button = event.target.closest('[data-mode]');
      if (button) setTaskMode(button.dataset.mode);
    });
    durationChips.addEventListener('click', (event) => {
      const button = event.target.closest('[data-minutes]');
      if (!button) return;
      taskMinutesInput.value = button.dataset.minutes;
      syncDurationChips();
      clearFormError();
    });
    taskMinutesInput.addEventListener('input', () => { syncDurationChips(); clearFormError(); });
    taskForm.addEventListener('submit', submitTaskForm);
    [taskTitleInput, taskLinkInput, taskBookInput].forEach((input) => input.addEventListener('input', clearFormError));

    calPrev.addEventListener('click', () => changeCalendarMonth(-1));
    calNext.addEventListener('click', () => changeCalendarMonth(1));
    calToday.addEventListener('click', () => {
      const now = new Date();
      calState = { year: now.getFullYear(), month: now.getMonth(), selectedKey: todayKey() };
      renderCalendar();
    });
    calGrid.addEventListener('click', (event) => {
      const button = event.target.closest('.cal-day');
      if (!button) return;
      const key = button.dataset.date;
      if (!isDateKey(key)) return;
      const date = parseDateKey(key);
      calState.selectedKey = key;
      calState.year = date.getFullYear();
      calState.month = date.getMonth();
      renderCalendar();
    });
    checkinBtn.addEventListener('click', performCheckin);
    focusToggle.addEventListener('click', () => {
      if (!activeTimer) return;
      if (activeTimer.runningSince) pauseActiveTimer();
      else { resumeActiveTimer(); ensureAudio(); maybeRequestNotifyPermission(); }
      updateFocusBar();
      renderToday();
    });
    focusStop.addEventListener('click', () => commitAndStopActive({ showDone: true }));
    sidebarToggle.addEventListener('click', toggleSidebar);
    if (layoutBtn) layoutBtn.addEventListener('click', () => { updateLayoutControls(); openDialog(layoutDialog); });
    if (layoutBtnData) layoutBtnData.addEventListener('click', () => { updateLayoutControls(); openDialog(layoutDialog); });
    if (layoutEntryBtn) layoutEntryBtn.addEventListener('click', () => { updateLayoutControls(); openDialog(layoutDialog); });
    if (fullscreenBtn) fullscreenBtn.addEventListener('click', toggleFullscreen);
    if (fullscreenBtnData) fullscreenBtnData.addEventListener('click', toggleFullscreen);

    // Layout drawer live updates.
    layoutSideSeg.addEventListener('click', (event) => {
      const button = event.target.closest('[data-side]');
      if (!button) return;
      state.settings.layout.calendarSide = button.dataset.side === 'left' ? 'left' : 'right';
      saveState();
      applyLayout();
    });
    layoutWidthRange.addEventListener('input', () => {
      state.settings.layout.calendarWidth = clampInt(layoutWidthRange.value, 300, 460, 360);
      layoutWidthValue.textContent = `${state.settings.layout.calendarWidth} px`;
      todayWorkspace.style.setProperty('--calendar-width', `${state.settings.layout.calendarWidth}px`);
      saveState();
    });
    layoutDensitySeg.addEventListener('click', (event) => {
      const button = event.target.closest('[data-density]');
      if (!button) return;
      state.settings.layout.density = ['comfortable', 'standard', 'compact'].includes(button.dataset.density) ? button.dataset.density : 'standard';
      saveState();
      applyLayout();
    });
    sidebarCollapseToggle.addEventListener('change', () => {
      state.settings.layout.sidebarCollapsed = sidebarCollapseToggle.checked;
      saveState();
      applyLayout();
    });
    resetLayoutBtn.addEventListener('click', () => {
      state.settings.layout = { ...DEFAULT_LAYOUT };
      saveState();
      applyLayout();
      toast('已恢复默认布局');
    });

    // Notes interactions.
    notesList.addEventListener('click', (event) => {
      const item = event.target.closest('[data-note-id]');
      if (item) selectNote(item.dataset.noteId);
    });
    noteSearch.addEventListener('input', () => {
      noteQuery = noteSearch.value;
      renderNotesList();
    });
    newNoteBtn.addEventListener('click', createNote);
    emptyNewNoteBtn.addEventListener('click', createNote);
    noteBackBtn.addEventListener('click', noteBackToList);
    noteTitleInput.addEventListener('input', noteInputChanged);
    noteContentInput.addEventListener('input', noteInputChanged);
    noteTitleInput.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') {
        event.preventDefault();
        noteContentInput.focus();
      }
    });
    deleteNoteBtn.addEventListener('click', deleteSelectedNote);
    readFromHereBtn.addEventListener('click', () => {
      if (!ui.selectedNoteId) return;
      startTts(ui.selectedNoteId, true);
    });
    autoReadAllBtn.addEventListener('click', () => startTts(null, false));
    ttsPlay.addEventListener('click', toggleTtsPause);
    ttsStop.addEventListener('click', stopTtsByUser);
    ttsPrev.addEventListener('click', () => ttsSkip(-1));
    ttsNext.addEventListener('click', () => ttsSkip(1));
    ttsRate.addEventListener('change', changeTtsRate);

    // Data / settings interactions.
    exportBackupBtn.addEventListener('click', exportBackupFile);
    importBackupBtn.addEventListener('click', () => importFile.click());
    importFile.addEventListener('change', async () => {
      const file = importFile.files && importFile.files[0];
      importFile.value = '';
      await handleImportFile(file);
    });
    exportCodeBtn.addEventListener('click', openExportCodeDialog);
    importCodeBtn.addEventListener('click', () => {
      importCodeBox.value = '';
      importCodeError.hidden = true;
      openDialog(importCodeDialog);
    });
    copyCodeBtn.addEventListener('click', async () => {
      if (!exportCodeBox.value) return;
      const copied = await copyText(exportCodeBox.value);
      toast(copied ? '备份码已复制' : '复制失败，请手动全选复制', { icon: copied ? 'copy' : 'info' });
    });
    readCodeBtn.addEventListener('click', readImportCode);
    soundToggle.addEventListener('change', () => {
      state.settings.sound = soundToggle.checked;
      saveState();
      if (state.settings.sound) { ensureAudio(); playChime(); }
    });
    notifyToggle.addEventListener('change', async () => {
      if (notifyToggle.checked) {
        if (!isDesktop && !('Notification' in window)) {
          notifyToggle.checked = false;
          toast('当前浏览器不支持系统通知', { icon: 'info' });
          return;
        }
        if (!isDesktop && Notification.permission !== 'granted') {
          let permission = Notification.permission;
          if (permission === 'default') {
            try { permission = await Notification.requestPermission(); } catch { permission = 'denied'; }
          }
          if (permission !== 'granted') {
            notifyToggle.checked = false;
            state.settings.notify = false;
            state.settings.notifyAsked = true;
            saveState();
            toast('系统通知未获授权，仍会显示应用内提醒');
            return;
          }
        }
        state.settings.notify = true;
        state.settings.notifyAsked = true;
        saveState();
      } else {
        state.settings.notify = false;
        saveState();
      }
    });
    autoFsToggle.addEventListener('change', () => {
      state.settings.autoFullscreen = autoFsToggle.checked;
      saveState();
    });
    resetDataBtn.addEventListener('click', resetAllData);
    installAppBtn.addEventListener('click', async () => {
      if (!deferredInstallPrompt) return;
      const prompt = deferredInstallPrompt;
      deferredInstallPrompt = null;
      installAppBtn.hidden = true;
      try {
        prompt.prompt();
        await prompt.userChoice;
      } catch { /* ignore */ }
    });

    // Browser overlay fallback.
    browserClose.addEventListener('click', closeBrowserOverlay);
    browserExternal.addEventListener('click', openBrowserExternally);
    browserFallbackOpen.addEventListener('click', openBrowserExternally);
    if (browserFallbackOpenBtn) browserFallbackOpenBtn.addEventListener('click', openBrowserExternally);
    browserRetryBtn.addEventListener('click', retryBrowserOverlay);
    browserFrame.addEventListener('load', () => {
      if (browserOverlay.hidden || browserFrame.src === 'about:blank') return;
      browserInfo.loaded = true;
      window.clearTimeout(browserInfo.fallbackTimer);
      browserLoading.hidden = true;
      browserFallback.hidden = true;
    });

    // Dialog close buttons and backdrop clicks.
    $$('[data-close-dialog]').forEach((button) => {
      button.addEventListener('click', () => {
        const dialog = button.closest('dialog');
        if (dialog) closeDialog(dialog);
      });
    });
    $$('dialog.modal').forEach((dialog) => {
      dialog.addEventListener('click', (event) => {
        if (event.target === dialog) closeDialog(dialog);
      });
    });
    taskDialog.addEventListener('close', () => {
      editingTaskId = null;
      clearFormError();
    });
    importDialog.addEventListener('click', (event) => {
      const option = event.target.closest('[data-import-mode]');
      if (!option) return;
      applyImport(option.dataset.importMode);
    });
    importDialog.addEventListener('close', () => { pendingImport = null; });
    importCodeBox.addEventListener('input', () => { importCodeError.hidden = true; });

    // Confetti pieces are generated per check-in; no persistent listeners.

    // Global keyboard shortcuts for overlays.
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') {
        if (!taskMenu.hidden) { closeTaskMenu(); return; }
        if (!browserOverlay.hidden && !$('dialog[open]')) closeBrowserOverlay();
      }
    });

    // Make the dock/keyboard state reflect startup immediately.
    tickTimer();
    updateFocusBar();
  }

  init();
})();
