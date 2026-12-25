/* =========================================================
   研习日历 · Electron main process
   Windows 11 desktop shell
   ========================================================= */
'use strict';

const { app, BrowserWindow, Menu, Notification, dialog, ipcMain, session, shell } = require('electron');
const path = require('node:path');
const fs = require('node:fs/promises');

const APP_NAME = '研习日历';
const APP_ID = 'com.yanxi.calendar';
const BROWSER_PARTITION = 'persist:study-web';
const browserPartitionSetup = new Set();

// Keep the local data directory stable and ASCII-friendly across builds.
app.setName(APP_NAME);
try {
  app.setPath(
    'userData',
    process.env.YANXI_USER_DATA_DIR
      ? path.resolve(process.env.YANXI_USER_DATA_DIR)
      : path.join(app.getPath('appData'), 'YanxiCalendar')
  );
} catch { /* sandboxed environments may resolve paths later */ }

let mainWindow = null;
let browserWindow = null;
let lastFullscreenNotice = false;
let browserNotice = null;
let isQuitting = false;

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (!mainWindow) return;
    if (browserWindow && !browserWindow.isDestroyed()) {
      browserWindow.close();
    }
    mainWindow.show();
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
  });

  app.whenReady().then(() => {
    app.setAppUserModelId(APP_ID);
    Menu.setApplicationMenu(null);
    configureRemoteSession();
    createMainWindow();

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createMainWindow();
      else if (mainWindow) { mainWindow.show(); mainWindow.focus(); }
    });
  });

  app.on('before-quit', () => { isQuitting = true; });
  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
  });
}

function configureRemoteSession() {
  const remoteSession = session.fromPartition(BROWSER_PARTITION);
  remoteSession.setPermissionRequestHandler((webContents, permission, callback) => {
    const allowed = new Set(['fullscreen', 'clipboard-sanitized-write']);
    callback(allowed.has(permission));
  });
  remoteSession.setPermissionCheckHandler((webContents, permission) => {
    return permission === 'fullscreen' || permission === 'clipboard-sanitized-write';
  });
  try {
    remoteSession.setUserAgent(
      `Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${process.versions.chrome} Safari/537.36 Edg/${process.versions.chrome}`
    );
  } catch { /* ignore */ }
}

function normalizeHttpUrl(value) {
  try {
    const url = new URL(String(value || ''));
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
    if (!url.hostname) return null;
    return url.toString();
  } catch { return null; }
}

function createMainWindow() {
  const startWindowed = process.argv.includes('--windowed') || process.env.STUDY_CALENDAR_WINDOWED === '1';
  const window = new BrowserWindow({
    width: 1440,
    height: 920,
    minWidth: 980,
    minHeight: 640,
    fullscreen: !startWindowed,
    show: false,
    backgroundColor: '#173f36',
    title: APP_NAME,
    icon: path.join(__dirname, 'app', 'icons', 'icon-512.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
      backgroundThrottling: false,
    },
  });
  mainWindow = window;
  window.setMenuBarVisibility(false);
  window.loadFile(path.join(__dirname, 'app', 'index.html'));

  window.once('ready-to-show', () => {
    if (window.isDestroyed()) return;
    window.show();
    if (!startWindowed) window.setFullScreen(true);
    window.focus();
  });

  window.on('enter-full-screen', () => {
    if (window.isDestroyed()) return;
    lastFullscreenNotice = true;
    window.webContents.send('window:fullscreen-changed', true);
  });
  window.on('leave-full-screen', () => {
    if (window.isDestroyed()) return;
    lastFullscreenNotice = false;
    window.webContents.send('window:fullscreen-changed', false);
  });
  window.on('closed', () => {
    if (mainWindow === window) mainWindow = null;
    if (browserWindow && !browserWindow.isDestroyed()) browserWindow.close();
    if (!isQuitting && process.platform !== 'darwin') app.quit();
  });

  window.webContents.on('before-input-event', (event, input) => {
    if (input.type === 'keyDown' && input.key === 'F11') {
      event.preventDefault();
      window.setFullScreen(!window.isFullScreen());
    }
  });

  window.webContents.setWindowOpenHandler(({ url }) => {
    const safe = normalizeHttpUrl(url);
    if (safe) shell.openExternal(safe);
    return { action: 'deny' };
  });

  window.webContents.on('will-navigate', (event, url) => {
    // The app shell itself is local; block accidental top-level navigation away
    // from it, but allow the initial file URL load.
    if (!url.startsWith('file:')) {
      event.preventDefault();
      const safe = normalizeHttpUrl(url);
      if (safe) shell.openExternal(safe);
    }
  });
}

function configureWebview(webContents) {
  webContents.setWindowOpenHandler(({ url }) => {
    const safe = normalizeHttpUrl(url);
    if (safe) webContents.loadURL(safe).catch(() => {});
    return { action: 'deny' };
  });
  webContents.on('will-navigate', (event, url) => {
    if (!/^https?:\/\//i.test(url)) {
      event.preventDefault();
    }
  });
}

function openBrowserWindow(url, title) {
  const safeUrl = normalizeHttpUrl(url);
  if (!safeUrl) return;
  const targetTitle = String(title || '应用内阅读').slice(0, 160);
  browserNotice = null;
  if (browserWindow && !browserWindow.isDestroyed()) {
    browserWindow.webContents.send('browser:clear-notice');
    if (browserWindow.isMinimized()) browserWindow.restore();
    browserWindow.show();
    browserWindow.focus();
    browserWindow.webContents.send('browser:navigate', { url: safeUrl, title: targetTitle });
    return;
  }
  const wasFullscreen = Boolean(mainWindow && !mainWindow.isDestroyed() && mainWindow.isFullScreen());
  if (mainWindow && !mainWindow.isDestroyed() && mainWindow.isVisible()) mainWindow.hide();
  const win = new BrowserWindow({
    width: 1320,
    height: 880,
    minWidth: 900,
    minHeight: 600,
    fullscreen: wasFullscreen,
    frame: false,
    show: false,
    backgroundColor: '#f2eee4',
    title: `${APP_NAME} · 应用内阅读`,
    icon: path.join(__dirname, 'app', 'icons', 'icon-512.png'),
    webPreferences: {
      preload: path.join(__dirname, 'browser-preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webviewTag: true,
      backgroundThrottling: false,
    },
  });
  browserWindow = win;
  win.setMenuBarVisibility(false);
  win.loadFile(path.join(__dirname, 'app', 'browser.html'), {
    query: { url: safeUrl, title: targetTitle },
  });

  win.once('ready-to-show', () => {
    if (win.isDestroyed()) return;
    win.show();
    win.focus();
    if (browserNotice) win.webContents.send('browser:notice', browserNotice);
  });

  win.webContents.on('before-input-event', (event, input) => {
    if (input.type !== 'keyDown') return;
    if (input.key === 'F11') {
      event.preventDefault();
      win.setFullScreen(!win.isFullScreen());
    } else if (input.key === 'Escape' && win.isFullScreen()) {
      event.preventDefault();
      win.setFullScreen(false);
    }
  });
  win.on('closed', () => {
    if (browserWindow === win) browserWindow = null;
    browserNotice = null;
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.show();
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });
}

function closeBrowserWindow() {
  if (browserWindow && !browserWindow.isDestroyed()) browserWindow.close();
}

function createNotification(payload) {
  if (!Notification.isSupported()) return;
  const title = String(payload && payload.title ? payload.title : '已完成学习').slice(0, 80);
  const body = String(payload && payload.body ? payload.body : '这一段时间的学习已经完成。').slice(0, 200);
  const notification = new Notification({
    title,
    body,
    icon: path.join(__dirname, 'app', 'icons', 'icon-512.png'),
    silent: true,
  });
  notification.on('click', () => {
    // Returning to the study desk also closes the in-app browser so the
    // completion dialog is immediately visible.
    closeBrowserWindow();
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.show();
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });
  notification.show();
}

function safeFileName(name) {
  const base = path.basename(String(name || '研习日历备份.json'));
  return base.replace(/[\\/:*?"<>|]/g, '_') || '研习日历备份.json';
}

ipcMain.handle('browser:open', (_event, payload) => {
  const url = normalizeHttpUrl(payload && payload.url);
  if (!url) return { opened: false, error: 'invalid-url' };
  openBrowserWindow(url, payload && payload.title);
  return { opened: true };
});

ipcMain.handle('browser:close', () => {
  closeBrowserWindow();
  return true;
});

ipcMain.handle('browser:get-notice', () => browserNotice);

ipcMain.handle('browser:clear-notice', () => {
  browserNotice = null;
  return true;
});

ipcMain.handle('browser:open-external', (_event, url) => {
  const safe = normalizeHttpUrl(url);
  if (safe) shell.openExternal(safe);
  return Boolean(safe);
});

ipcMain.handle('browser:toggle-fullscreen', (event) => {
  const win = BrowserWindow.fromWebContents(event.sender);
  if (!win) return false;
  win.setFullScreen(!win.isFullScreen());
  return win.isFullScreen();
});

ipcMain.handle('browser:is-fullscreen', (event) => {
  const win = BrowserWindow.fromWebContents(event.sender);
  return Boolean(win && win.isFullScreen());
});

ipcMain.on('timer:notify', (_event, payload) => {
  browserNotice = {
    title: String((payload && payload.title) || '已完成学习').slice(0, 80),
    body: String((payload && payload.body) || '').slice(0, 200),
    taskTitle: String((payload && payload.taskTitle) || '').slice(0, 120),
  };
  createNotification(payload);
  if (browserWindow && !browserWindow.isDestroyed()) {
    browserWindow.webContents.send('browser:notice', browserNotice);
  }
});

ipcMain.on('browser:back-to-app', () => {
  closeBrowserWindow();
});

ipcMain.handle('window:toggle-fullscreen', (event) => {
  const win = BrowserWindow.fromWebContents(event.sender);
  if (!win || win !== mainWindow) return false;
  win.setFullScreen(!win.isFullScreen());
  return win.isFullScreen();
});

ipcMain.handle('window:is-fullscreen', (event) => {
  const win = BrowserWindow.fromWebContents(event.sender);
  return Boolean(win && win.isFullScreen());
});

ipcMain.handle('shell:open-external', (_event, url) => {
  const safe = normalizeHttpUrl(url);
  if (safe) shell.openExternal(safe);
  return Boolean(safe);
});

ipcMain.handle('backup:save', async (event, payload) => {
  const owner = BrowserWindow.fromWebContents(event.sender);
  const content = String(payload && payload.content ? payload.content : '');
  if (!content || content.length > 60 * 1024 * 1024) {
    return { saved: false, error: '备份内容为空或过大' };
  }
  const filename = safeFileName(payload && payload.filename);
  try {
    const result = await dialog.showSaveDialog(owner || mainWindow, {
      title: '导出研习日历备份',
      defaultPath: path.join(app.getPath('documents'), filename),
      filters: [{ name: '研习日历备份 (JSON)', extensions: ['json'] }],
    });
    if (result.canceled || !result.filePath) return { saved: false, canceled: true };
    await fs.writeFile(result.filePath, content, 'utf8');
    return { saved: true, filePath: result.filePath };
  } catch (error) {
    return { saved: false, error: error && error.message ? error.message : '写入失败' };
  }
});

// Allow explicit test/user override: open the in-app browser from the command
// line for quick checks.
app.on('web-contents-created', (event, contents) => {
  if (contents.getType() === 'webview') {
    configureWebview(contents);
  }
});
