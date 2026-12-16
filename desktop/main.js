const { app, BrowserWindow, Menu, dialog, ipcMain, shell } = require('electron');
const fs = require('fs/promises');
const path = require('path');

function isNewer(latest, current) {
  const num = (v) => String(v == null ? '' : v).replace(/^v/i, '').split(/[.+-]/)
    .slice(0, 3).map((n) => parseInt(n, 10) || 0);
  const a = num(latest);
  const b = num(current);
  while (a.length < 3) a.push(0);
  while (b.length < 3) b.push(0);
  for (let i = 0; i < 3; i++) {
    if (a[i] > b[i]) return true;
    if (a[i] < b[i]) return false;
  }
  return false;
}

// Seuls ces sites peuvent être ouverts depuis l'application. Tout le reste
// (liens injectés, redirections, fenêtres surgissantes) est bloqué.
const ALLOWED_EXTERNAL = [
  'https://github.com/meyz-off/datacenter-game',
  'https://datacenter-game.falix.org'
];
const UPDATE_URL = 'https://datacenter-game.falix.org/update.json';

function isAllowedExternal(raw) {
  try {
    const url = new URL(raw);
    if (url.protocol !== 'https:') return false;
    const href = url.href.replace(/\/$/, '');
    return ALLOWED_EXTERNAL.some((base) => href === base || href.startsWith(base + '/'));
  } catch (_) { return false; }
}

let cachedManifest = null;
let cachedAt = 0;

async function fetchManifest() {
  if (cachedManifest && Date.now() - cachedAt < 5 * 60 * 1000) return cachedManifest;
  const res = await fetch(UPDATE_URL, { cache: 'no-store' });
  if (!res.ok) throw new Error('HTTP ' + res.status);
  const data = await res.json();
  if (!data || typeof data.latestVersion !== 'string') throw new Error('manifeste invalide');
  cachedManifest = data;
  cachedAt = Date.now();
  return data;
}

async function checkUpdate() {
  try {
    const manifest = await fetchManifest();
    const current = app.getVersion();
    return {
      currentVersion: current,
      latestVersion: manifest.latestVersion,
      releaseUrl: manifest.releaseUrl,
      available: isNewer(manifest.latestVersion, current),
      assets: manifest.assets
    };
  } catch (err) {
    return { available: false, error: String(err && err.message ? err.message : err) };
  }
}

function assetFor(manifest) {
  const key = process.platform === 'win32' ? 'windows'
    : process.platform === 'linux' ? 'linux' : null;
  const url = key && manifest.assets ? manifest.assets[key] : null;
  if (!url || !isAllowedExternal(url)) throw new Error('aucun paquet de mise à jour pour cette plateforme');
  return url;
}

async function downloadAsset(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error('téléchargement HTTP ' + res.status);
  const name = path.basename(new URL(url).pathname).replace(/[^a-zA-Z0-9._-]/g, '_');
  const dest = path.join(app.getPath('downloads'), name);
  await fs.writeFile(dest, Buffer.from(await res.arrayBuffer()));
  return dest;
}

ipcMain.handle('update:version', () => app.getVersion());
ipcMain.handle('update:check', checkUpdate);
ipcMain.handle('update:install', async () => {
  let info;
  try {
    info = await checkUpdate();
    if (!info.available) return { ok: false, reason: 'none' };
    const manifest = await fetchManifest();
    const url = assetFor(manifest);
    const answer = await dialog.showMessageBox({
      type: 'question',
      buttons: ['Mettre à jour', 'Plus tard'],
      defaultId: 0,
      cancelId: 1,
      title: 'Mise à jour disponible',
      message: 'Installer DataCenter Game v' + info.latestVersion + ' ?',
      detail: 'Le paquet sera téléchargé depuis GitHub puis l’installateur s’ouvrira. L’application se fermera.'
    });
    if (answer.response !== 0) return { ok: false, reason: 'cancelled' };
    const file = await downloadAsset(url);
    if (process.platform === 'linux') await fs.chmod(file, 0o755);
    await shell.openPath(file);
    setTimeout(() => app.quit(), 500);
    return { ok: true, file: file };
  } catch (err) {
    await dialog.showMessageBox({
      type: 'error',
      title: 'Mise à jour impossible',
      message: 'La mise à jour n’a pas pu être lancée.',
      detail: String(err && err.message ? err.message : err)
    });
    return { ok: false, error: String(err && err.message ? err.message : err) };
  }
});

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
      preload: path.join(__dirname, 'preload.js'),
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
