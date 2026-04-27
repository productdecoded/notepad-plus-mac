const { contextBridge, ipcRenderer } = require('electron');
const path = require('path');

contextBridge.exposeInMainWorld('electronAPI', {
  newFile: () => ipcRenderer.invoke('file:new'),
  openFile: () => ipcRenderer.invoke('file:open'),
  openFilePath: (filePath) => ipcRenderer.invoke('file:openPath', filePath),
  saveFile: (filePath, content, encoding) => ipcRenderer.invoke('file:save', filePath, content, encoding),
  saveFileAs: (content, encoding) => ipcRenderer.invoke('file:saveAs', content, encoding),
  readFile: (filePath) => ipcRenderer.invoke('file:read', filePath),

  getRecentFiles: () => ipcRenderer.invoke('recent:get'),
  clearRecentFiles: () => ipcRenderer.invoke('recent:clear'),

  getSession: () => ipcRenderer.invoke('session:get'),
  saveSession: (session) => ipcRenderer.invoke('session:save', session),

  getPreferences: () => ipcRenderer.invoke('prefs:get'),
  savePreferences: (prefs) => ipcRenderer.invoke('prefs:save', prefs),

  onMenuAction: (callback) => {
    ipcRenderer.on('menu:action', (_event, action, ...args) => callback(action, ...args));
  },

  onFileOpened: (callback) => {
    ipcRenderer.on('file:opened', (_event, data) => callback(data));
  },

  onExternalChange: (callback) => {
    ipcRenderer.on('file:externalChange', (_event, filePath) => callback(filePath));
  },

  setWindowTitle: (title) => ipcRenderer.send('window:setTitle', title),
  showConfirmDialog: (message) => ipcRenderer.invoke('dialog:confirm', message),

  watchFile: (filePath) => ipcRenderer.send('file:watch', filePath),
  unwatchFile: (filePath) => ipcRenderer.send('file:unwatch', filePath),

  quit: () => ipcRenderer.invoke('app:quit'),

  platform: process.platform,

  pathBasename: (filePath) => path.basename(filePath),
  pathExtname: (filePath) => path.extname(filePath),
  pathJoin: (...args) => path.join(...args),

  getMonacoPath: () => {
    return path.join(__dirname, '..', 'node_modules', 'monaco-editor', 'min');
  },
});
