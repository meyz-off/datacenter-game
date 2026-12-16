const { app, BrowserWindow, Menu, shell } = require('electron');
const path = require('path');

// Seuls ces sites peuvent être ouverts depuis l'application. Tout le reste
// (liens injectés, redirections, fenêtres surgissantes) est bloqué.
const ALLOWED_EXTERNAL = [
  'https://github.com/meyz-off/datacenter-game',
  'https://datacenter-game.falix.org'
];
function isAllowedExternal(raw) {
  try {
    const url = new URL(raw);
    if (url.protocol !== 'https:') return false;
    const href = url.href.replace(/\/$/, '');
    return ALLOWED_EXTERNAL.some((base) => href === base || href.startsWith(base + '/'));
  } catch (_) { return false; }
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 900,
    minHeight: 600,
    title: 'DataCenter Game',
    icon: path.join(__dirname, 'public', 'app-icon.png'),
    webPreferences: {
      // Sécurité : pas de désactivation de webSecurity, pas de Node dans le rendu.
      webSecurity: true,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false
    }
  });

  win.webContents.on('will-navigate', (event, url) => {
    if (isAllowedExternal(url)) {
      event.preventDefault();
      shell.openExternal(url);
    } else if (!url.startsWith('file:')) {
      event.preventDefault();
    }
  });
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (isAllowedExternal(url)) shell.openExternal(url);
    return { action: 'deny' };
  });

  win.loadFile(path.join(__dirname, 'public', 'index.html'));
  Menu.setApplicationMenu(null);
}

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow();
});
