/* =========================================================
   研习日历 · In-app browser (Electron webview)
   ========================================================= */
(() => {
  'use strict';

  const $ = (selector) => document.querySelector(selector);
  const bridge = window.browserApp || null;

  const view = $('#view');
  const stage = $('#stage');
  const loading = $('#loading');
  const loadingUrl = $('#loadingUrl');
  const loadLine = $('#loadLine');
  const errorPanel = $('#errorPanel');
  const errorText = $('#errorText');
  const pageTitle = $('#pageTitle');
  const pageUrl = $('#pageUrl');
  const address = $('.address');
  const footStatus = $('#footStatus');
  const backBtn = $('#backBtn');
  const forwardBtn = $('#forwardBtn');
  const reloadBtn = $('#reloadBtn');
  const externalBtn = $('#externalBtn');
  const fullscreenBtn = $('#fullscreenBtn');
  const closeBtn = $('#closeBtn');
  const retryBtn = $('#retryBtn');
  const errorExternalBtn = $('#errorExternalBtn');
  const notice = $('#notice');
  const noticeTitle = $('#noticeTitle');
  const noticeBody = $('#noticeBody');
  const noticeGoBtn = $('#noticeGoBtn');
  const noticeDismissBtn = $('#noticeDismissBtn');
  const noticeCloseBtn = $('#noticeCloseBtn');

  const params = new URLSearchParams(window.location.search);
  let currentUrl = params.get('url') || '';
  let taskTitle = params.get('title') || '应用内阅读';
  let pageTitleText = taskTitle;
  let hasLoadedOnce = false;
  let lastNotice = null;

  function displayHost(url) {
    try {
      const parsed = new URL(url);
      const host = parsed.hostname.replace(/^www\./, '');
      const path = `${parsed.pathname || ''}${parsed.search || ''}${parsed.hash || ''}`;
      return `${host}${path === '/' ? '' : path}`;
    } catch { return url; }
  }

  function updateAddress() {
    let display = currentUrl;
    try {
      const fromView = view.getURL && view.getURL();
      if (fromView && /^https?:\/\//i.test(fromView)) display = fromView;
    } catch { /* webview may not be ready */ }
    if (display) currentUrl = display;
    pageTitle.textContent = pageTitleText || '应用内阅读';
    pageUrl.textContent = currentUrl ? displayHost(currentUrl) : '';
    address.title = currentUrl;
    document.title = `${pageTitleText || '应用内阅读'} · 研习日历`;
  }

  function updateNavButtons() {
    let canBack = false;
    let canForward = false;
    try {
      canBack = Boolean(view.canGoBack && view.canGoBack());
      canForward = Boolean(view.canGoForward && view.canGoForward());
    } catch { /* ignore */ }
    backBtn.disabled = !canBack;
    forwardBtn.disabled = !canForward;
  }

  function showLoading(url) {
    stage.classList.remove('is-error');
    stage.classList.add('is-loading');
    errorPanel.hidden = true;
    loading.hidden = false;
    loadingUrl.textContent = url ? displayHost(url) : '';
    loadLine.classList.add('is-loading');
    footStatus.textContent = '正在加载';
  }

  function hideLoading() {
    stage.classList.remove('is-loading');
    loading.hidden = true;
    loadLine.classList.remove('is-loading');
  }

  function showError(message) {
    stage.classList.remove('is-loading');
    stage.classList.add('is-error');
    loading.hidden = true;
    loadLine.classList.remove('is-loading');
    errorPanel.hidden = false;
    errorText.textContent = message || '可能是网络连接不稳定，或网站暂时无法访问。';
    footStatus.textContent = '加载失败';
  }

  async function retry() {
    if (!currentUrl) return;
    hasLoadedOnce = false;
    errorPanel.hidden = true;
    stage.classList.remove('is-error');
    showLoading(currentUrl);
    try {
      if (view.getURL && view.getURL()) view.reload();
      else view.src = currentUrl;
    } catch {
      try { view.src = currentUrl; } catch { /* ignore */ }
    }
  }

  function openExternal() {
    let target = currentUrl;
    try {
      const fromView = view.getURL && view.getURL();
      if (fromView && /^https?:\/\//i.test(fromView)) target = fromView;
    } catch { /* ignore */ }
    if (target && bridge) bridge.openExternal(target);
  }

  function showNotice(payload) {
    if (!payload) return;
    lastNotice = payload;
    noticeTitle.textContent = payload.title || '已完成学习';
    noticeBody.textContent = payload.body || payload.taskTitle || '';
    notice.hidden = false;
    // Let the main window know this notice has been displayed; it is cleared
    // only when the learner dismisses it or closes the browser.
    footStatus.textContent = '计时完成';
  }

  function dismissNotice() {
    notice.hidden = true;
    lastNotice = null;
    if (bridge && bridge.clearNotice) bridge.clearNotice();
    footStatus.textContent = hasLoadedOnce ? '已加载' : '正在加载';
  }

  async function syncFullscreenButton() {
    if (!bridge) return;
    try {
      const isFull = await bridge.isFullscreen();
      const use = fullscreenBtn.querySelector('use');
      if (use) use.setAttribute('href', isFull ? '#b-exit-fullscreen' : '#b-fullscreen');
      fullscreenBtn.title = isFull ? '退出全屏' : '进入全屏';
      fullscreenBtn.setAttribute('aria-label', isFull ? '退出全屏' : '进入全屏');
    } catch { /* ignore */ }
  }

  function loadUrlInView(url) {
    if (!url) return;
    if (hasLoadedOnce) {
      try {
        view.loadURL(url);
        return;
      } catch { /* fall through to src */ }
    }
    view.src = url;
  }

  // ---- Webview events ----
  view.addEventListener('did-start-loading', () => {
    loadLine.classList.add('is-loading');
    errorPanel.hidden = true;
    stage.classList.remove('is-error');
    if (!hasLoadedOnce) {
      showLoading(currentUrl);
    } else {
      footStatus.textContent = '正在加载';
    }
  });

  view.addEventListener('did-stop-loading', () => {
    loadLine.classList.remove('is-loading');
    if (!hasLoadedOnce) {
      currentUrl = view.getURL && view.getURL() ? view.getURL() : currentUrl;
      hasLoadedOnce = true;
      hideLoading();
    }
    if (!stage.classList.contains('is-error')) footStatus.textContent = '已加载';
    updateAddress();
    updateNavButtons();
  });

  view.addEventListener('dom-ready', () => {
    hasLoadedOnce = true;
    stage.classList.remove('is-loading', 'is-error');
    loading.hidden = true;
    errorPanel.hidden = true;
    loadLine.classList.remove('is-loading');
    try {
      const url = view.getURL();
      if (url && url !== 'about:blank') currentUrl = url;
    } catch { /* ignore */ }
    updateAddress();
    updateNavButtons();
    footStatus.textContent = '已加载';
  });

  view.addEventListener('did-finish-load', () => {
    hasLoadedOnce = true;
    hideLoading();
    if (!stage.classList.contains('is-error')) footStatus.textContent = '已加载';
    updateAddress();
    updateNavButtons();
  });

  view.addEventListener('did-fail-load', (event) => {
    if (event.isMainFrame === false) return;
    // -3 means the navigation was intentionally aborted (for example by a
    // redirect or a newer navigation); do not show an error for that.
    if (event.errorCode === -3) return;
    hasLoadedOnce = false;
    showError(event.errorDescription || '可能是网络连接不稳定，或网站暂时无法访问。');
  });

  view.addEventListener('did-navigate', (event) => {
    if (event.url) currentUrl = event.url;
    updateAddress();
    updateNavButtons();
  });

  view.addEventListener('did-navigate-in-page', (event) => {
    if (event.isMainFrame !== false && event.url) currentUrl = event.url;
    updateAddress();
    updateNavButtons();
  });

  view.addEventListener('page-title-updated', (event) => {
    if (event.title) {
      pageTitleText = event.title;
      updateAddress();
    }
  });

  // ---- Toolbar controls ----
  backBtn.addEventListener('click', () => {
    try { if (view.canGoBack()) view.goBack(); } catch { /* ignore */ }
  });
  forwardBtn.addEventListener('click', () => {
    try { if (view.canGoForward()) view.goForward(); } catch { /* ignore */ }
  });
  reloadBtn.addEventListener('click', () => {
    if (stage.classList.contains('is-error')) { retry(); return; }
    try { view.reload(); } catch { /* ignore */ }
  });
  retryBtn.addEventListener('click', retry);
  externalBtn.addEventListener('click', openExternal);
  errorExternalBtn.addEventListener('click', openExternal);
  closeBtn.addEventListener('click', () => { if (bridge) bridge.backToApp(); else window.close(); });
  fullscreenBtn.addEventListener('click', async () => {
    if (!bridge) return;
    try {
      await bridge.toggleFullscreen();
      window.setTimeout(syncFullscreenButton, 120);
    } catch { /* ignore */ }
  });
  window.addEventListener('resize', () => { window.setTimeout(syncFullscreenButton, 80); });
  window.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !notice.hidden) dismissNotice();
  });

  // ---- Completion notices ----
  if (bridge) {
    bridge.onNotice((payload) => showNotice(payload));
    bridge.onClearNotice(() => {
      notice.hidden = true;
      lastNotice = null;
    });
    bridge.onNavigate((payload) => {
      if (!payload || !payload.url) return;
      currentUrl = payload.url;
      taskTitle = payload.title || '应用内阅读';
      pageTitleText = taskTitle;
      hasLoadedOnce = false;
      stage.classList.remove('is-error');
      errorPanel.hidden = true;
      showLoading(currentUrl);
      updateAddress();
      loadUrlInView(currentUrl);
    });
  }

  noticeDismissBtn.addEventListener('click', dismissNotice);
  noticeCloseBtn.addEventListener('click', dismissNotice);
  noticeGoBtn.addEventListener('click', () => {
    if (bridge) bridge.backToApp();
  });

  // ---- Boot ----
  updateAddress();
  updateNavButtons();
  if (bridge) {
    syncFullscreenButton();
    if (bridge.getNotice) {
      bridge.getNotice().then((payload) => { if (payload) showNotice(payload); }).catch(() => {});
    }
  }
  if (currentUrl) {
    showLoading(currentUrl);
    loadUrlInView(currentUrl);
  } else {
    showError('没有可打开的学习链接。');
  }
})();
