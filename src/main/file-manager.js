const { ipcMain, dialog, app } = require('electron');
const fs = require('fs');
const path = require('path');
const iconv = require('iconv-lite');
const chokidar = require('chokidar');

let recentFilesPath;
const watchers = new Map();

function getRecentFilesPath() {
  if (!recentFilesPath) {
    recentFilesPath = path.join(app.getPath('userData'), 'recent-files.json');
  }
  return recentFilesPath;
}

function detectEncoding(buffer) {
  if (buffer.length >= 3 && buffer[0] === 0xEF && buffer[1] === 0xBB && buffer[2] === 0xBF) {
    return 'utf-8-bom';
  }
  if (buffer.length >= 2 && buffer[0] === 0xFF && buffer[1] === 0xFE) {
    return 'utf-16le';
  }
  if (buffer.length >= 2 && buffer[0] === 0xFE && buffer[1] === 0xFF) {
    return 'utf-16be';
  }
  for (let i = 0; i < Math.min(buffer.length, 8192); i++) {
    if (buffer[i] === 0) return 'utf-16le';
  }
  return 'utf-8';
}

function detectEOL(content) {
  const crlfCount = (content.match(/\r\n/g) || []).length;
  const lfCount = (content.match(/(?<!\r)\n/g) || []).length;
  const crCount = (content.match(/\r(?!\n)/g) || []).length;
  if (crlfCount >= lfCount && crlfCount >= crCount) return crlfCount > 0 ? 'CRLF' : 'LF';
  if (crCount > lfCount) return 'CR';
  return 'LF';
}

function decodeBuffer(buffer, encoding) {
  if (encoding === 'utf-8-bom') {
    return buffer.slice(3).toString('utf-8');
  }
  if (encoding === 'utf-16le' || encoding === 'utf-16be') {
    return iconv.decode(buffer, encoding);
  }
  return iconv.decode(buffer, encoding);
}

function encodeContent(content, encoding) {
  if (encoding === 'utf-8-bom') {
    const bom = Buffer.from([0xEF, 0xBB, 0xBF]);
    return Buffer.concat([bom, Buffer.from(content, 'utf-8')]);
  }
  return iconv.encode(content, encoding === 'utf-8-bom' ? 'utf-8' : encoding);
}

function getRecentFiles() {
  try {
    const p = getRecentFilesPath();
    if (fs.existsSync(p)) {
      return JSON.parse(fs.readFileSync(p, 'utf-8'));
    }
  } catch {}
  return [];
}

function addRecentFile(filePath) {
  let recent = getRecentFiles();
  recent = recent.filter((f) => f !== filePath);
  recent.unshift(filePath);
  if (recent.length > 20) recent = recent.slice(0, 20);
  fs.writeFileSync(getRecentFilesPath(), JSON.stringify(recent, null, 2));
}

function registerFileHandlers(mainWindow) {
  ipcMain.handle('file:new', () => {
    return { content: '', filePath: null, encoding: 'utf-8', eol: 'LF' };
  });

  ipcMain.handle('file:open', async () => {
    const result = await dialog.showOpenDialog(mainWindow, {
      properties: ['openFile', 'multiSelections'],
      filters: [
        { name: 'All Files', extensions: ['*'] },
        { name: 'Text Files', extensions: ['txt', 'md', 'log', 'csv'] },
        { name: 'Source Code', extensions: ['js', 'ts', 'py', 'java', 'c', 'cpp', 'h', 'hpp', 'cs', 'go', 'rs', 'rb', 'php', 'swift', 'kt'] },
        { name: 'Web Files', extensions: ['html', 'css', 'scss', 'less', 'json', 'xml', 'yaml', 'yml'] },
        { name: 'Script Files', extensions: ['sh', 'bash', 'zsh', 'bat', 'ps1'] },
      ],
    });

    if (result.canceled) return null;

    const files = [];
    for (const filePath of result.filePaths) {
      const data = readFileFromDisk(filePath);
      if (data) {
        addRecentFile(filePath);
        files.push(data);
      }
    }
    return files;
  });

  ipcMain.handle('file:openPath', (_event, filePath) => {
    const data = readFileFromDisk(filePath);
    if (data) addRecentFile(filePath);
    return data;
  });

  ipcMain.handle('file:read', (_event, filePath) => {
    return readFileFromDisk(filePath);
  });

  ipcMain.handle('file:save', (_event, filePath, content, encoding) => {
    try {
      const buffer = encodeContent(content, encoding || 'utf-8');
      fs.writeFileSync(filePath, buffer);
      return { success: true, filePath };
    } catch (err) {
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('file:saveAs', async (_event, content, encoding) => {
    const result = await dialog.showSaveDialog(mainWindow, {
      filters: [
        { name: 'All Files', extensions: ['*'] },
        { name: 'Text Files', extensions: ['txt'] },
      ],
    });

    if (result.canceled) return null;

    try {
      const buffer = encodeContent(content, encoding || 'utf-8');
      fs.writeFileSync(result.filePath, buffer);
      addRecentFile(result.filePath);
      return { success: true, filePath: result.filePath };
    } catch (err) {
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('recent:get', () => getRecentFiles());

  ipcMain.handle('recent:clear', () => {
    fs.writeFileSync(getRecentFilesPath(), '[]');
    return [];
  });

  ipcMain.on('file:watch', (_event, filePath) => {
    if (watchers.has(filePath)) return;
    try {
      const watcher = chokidar.watch(filePath, {
        persistent: true,
        ignoreInitial: true,
        awaitWriteFinish: { stabilityThreshold: 500 },
      });
      watcher.on('change', () => {
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.webContents.send('file:externalChange', filePath);
        }
      });
      watchers.set(filePath, watcher);
    } catch {}
  });

  ipcMain.on('file:unwatch', (_event, filePath) => {
    const watcher = watchers.get(filePath);
    if (watcher) {
      watcher.close();
      watchers.delete(filePath);
    }
  });
}

function readFileFromDisk(filePath) {
  try {
    const buffer = fs.readFileSync(filePath);
    const encoding = detectEncoding(buffer);
    const content = decodeBuffer(buffer, encoding);
    const eol = detectEOL(content);
    const stats = fs.statSync(filePath);
    return {
      content,
      filePath,
      encoding,
      eol,
      size: stats.size,
      lastModified: stats.mtimeMs,
    };
  } catch (err) {
    return null;
  }
}

module.exports = { registerFileHandlers };
