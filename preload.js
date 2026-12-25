'use strict';

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('studyCalendar', {
  isDesktop: true,
  platform: process.platform,
  openBrowser: (url, title) => ipcRenderer.invoke('browser:open', { url, title }),
  notifyCompletion: (payload) => ipcRenderer.send('timer:notify', payload),
  toggleFullscreen: () => ipcRenderer.invoke('window:toggle-fullscreen'),
  isFullscreen: () => ipcRenderer.invoke('window:is-fullscreen'),
  onFullscreenChange: (callback) => {
    const listener = (_event, value) => callback(Boolean(value));
    ipcRenderer.on('window:fullscreen-changed', listener);
    return () => ipcRenderer.removeListener('window:fullscreen-changed', listener);
  },
  saveBackup: (filename, content) => ipcRenderer.invoke('backup:save', { filename, content }),
  openExternal: (url) => ipcRenderer.invoke('shell:open-external', url),
});
