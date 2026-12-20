// DataCenter Game — application desktop (Electron).
// Simple coque autour du jeu en ligne : https://datacenter-game.falix.org/
const path = require('node:path');
const { app, BrowserWindow, Menu, shell } = require('electron');

const GAME_URL = 'https://datacenter-game.falix.org/';
const GAME_ORIGIN = new URL(GAME_URL).origin;

let mainWindow = null;

function openExternal(url) {
  if (/^https?:/i.test(url)) shell.openExternal(url);
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 900,
    minHeight: 600,
    show: false,
    backgroundColor: '#101827',
    title: 'DataCenter Game',
    autoHideMenuBar: true,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false
    }
  });

  mainWindow.once('ready-to-show', () => mainWindow.show());
  mainWindow.on('closed', () => { mainWindow = null; });

  // Les liens externes s'ouvrent dans le navigateur, pas dans la fenêtre du jeu.
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    openExternal(url);
    return { action: 'deny' };
  });
  mainWindow.webContents.on('will-navigate', (event, url) => {
    try {
      const { protocol, origin } = new URL(url);
      if (protocol === 'file:' || origin === GAME_ORIGIN) return;
    } catch { /* URL invalide : on bloque */ }
    event.preventDefault();
    openExternal(url);
  });

  // Page de secours si le serveur est injoignable (-3 = navigation annulée).
  mainWindow.webContents.on('did-fail-load', (_e, code, _desc, _url, isMainFrame) => {
    if (isMainFrame && code !== -3) {
      mainWindow.loadFile(path.join(__dirname, 'offline.html'));
    }
  });

  mainWindow.loadURL(GAME_URL);
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.whenReady().then(() => {
    // Sur macOS on garde le menu par défaut (copier/coller, quitter...).
    if (process.platform !== 'darwin') Menu.setApplicationMenu(null);
    createWindow();
    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
  });
}
