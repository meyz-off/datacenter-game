// API exposée au rendu : aucune Node.js, seulement trois actions IPC.
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('dcgUpdater', {
  version: () => ipcRenderer.invoke('update:version'),
  check: () => ipcRenderer.invoke('update:check'),
  install: () => ipcRenderer.invoke('update:install')
});
