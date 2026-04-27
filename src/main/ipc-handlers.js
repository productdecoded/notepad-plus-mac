const { ipcMain } = require('electron');

function registerIpcHandlers(mainWindow) {
  ipcMain.on('renderer:ready', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('menu:action', 'app:init');
    }
  });
}

module.exports = { registerIpcHandlers };
