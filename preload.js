const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('desktop', {
  loadData: () => ipcRenderer.invoke('data:load'),
  saveData: (data) => ipcRenderer.invoke('data:save', data),
  copyText: (text) => ipcRenderer.invoke('clipboard:copy', text),
  windowControl: (action) => ipcRenderer.invoke('window:control', action),
  exportData: (content) => ipcRenderer.invoke('dialog:export', content),
  importData: () => ipcRenderer.invoke('dialog:import'),
  appInfo: () => ipcRenderer.invoke('app:info'),
  openUrl: (url) => ipcRenderer.invoke('shell:open-url', url),
  onShortcut: (callback) => {
    const events = [
      'shortcut:search',
      'shortcut:new-command',
      'shortcut:new-category',
      'shortcut:export',
      'shortcut:import'
    ];
    events.forEach((evt) => ipcRenderer.on(evt, () => callback(evt)));
  },
  onMaximized: (callback) => {
    ipcRenderer.on('window:maximized', (_event, value) => callback(value));
  }
});
