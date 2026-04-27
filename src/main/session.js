const { ipcMain, app } = require('electron');
const fs = require('fs');
const path = require('path');

let sessionPath, prefsPath;

function getSessionPath() {
  if (!sessionPath) sessionPath = path.join(app.getPath('userData'), 'session.json');
  return sessionPath;
}

function getPrefsPath() {
  if (!prefsPath) prefsPath = path.join(app.getPath('userData'), 'preferences.json');
  return prefsPath;
}

const defaultPreferences = {
  theme: 'dark',
  fontSize: 14,
  tabSize: 4,
  wordWrap: false,
  minimap: true,
  lineNumbers: true,
  whitespace: false,
  autoSave: false,
  restoreSession: true,
};

function registerSessionHandlers() {
  ipcMain.handle('session:get', () => {
    try {
      const p = getSessionPath();
      if (fs.existsSync(p)) {
        return JSON.parse(fs.readFileSync(p, 'utf-8'));
      }
    } catch {}
    return null;
  });

  ipcMain.handle('session:save', (_event, session) => {
    try {
      fs.writeFileSync(getSessionPath(), JSON.stringify(session, null, 2));
      return true;
    } catch {
      return false;
    }
  });

  ipcMain.handle('prefs:get', () => {
    try {
      const p = getPrefsPath();
      if (fs.existsSync(p)) {
        const saved = JSON.parse(fs.readFileSync(p, 'utf-8'));
        return { ...defaultPreferences, ...saved };
      }
    } catch {}
    return { ...defaultPreferences };
  });

  ipcMain.handle('prefs:save', (_event, prefs) => {
    try {
      fs.writeFileSync(getPrefsPath(), JSON.stringify(prefs, null, 2));
      return true;
    } catch {
      return false;
    }
  });
}

module.exports = { registerSessionHandlers };
