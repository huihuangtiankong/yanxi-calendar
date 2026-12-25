'use strict';

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('browserApp', {
  onNavigate: (callback) => {
    ipcRenderer.on('browser:navigate', (_event, payload) => callback(payload));
  },
  onNotice: (callback) => {
    ipcRenderer.on('browser:notice', (_event, payload) => callback(payload));
  },
  onClearNotice: (callback) => {
    ipcRenderer.on('browser:clear-notice', () => callback());
  },
  getNotice: () => ipcRenderer.invoke('browser:get-notice'),
  clearNotice: () => ipcRenderer.invoke('browser:clear-notice'),
  openExternal: (url) => ipcRenderer.invoke('browser:open-external', url),
  backToApp: () => ipcRenderer.send('browser:back-to-app'),
  toggleFullscreen: () => ipcRenderer.invoke('browser:toggle-fullscreen'),
  isFullscreen: () => ipcRenderer.invoke('browser:is-fullscreen'),
});
