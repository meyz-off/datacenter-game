'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const loadCore = require(path.join(ROOT, 'js', 'update-core.js'));

test('update.json contient la version courante, la version cible et le lien de release', () => {
  const data = JSON.parse(fs.readFileSync(path.join(ROOT, 'update.json'), 'utf8'));
  assert.equal(typeof data.currentVersion, 'string');
  assert.equal(typeof data.latestVersion, 'string');
  assert.equal(typeof data.releaseUrl, 'string');
  assert.ok(loadCore.isNewer(data.latestVersion, data.currentVersion), 'une version cible plus récente attendue');
});

test('index.html charge update-core.js, update.js et contient la bannière de mise à jour', () => {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  assert.ok(html.includes('js/update-core.js'), 'script update-core.js chargé');
  assert.ok(html.includes('js/update.js'), 'script update.js chargé');
  for (const id of ['updateBanner', 'updateVersion', 'updateNowBtn']) {
    assert.ok(html.includes('id="' + id + '"'), id + ' présent');
  }
});

test('js/update.js affiche la bannière quand une version plus récente existe', () => {
  const src = fs.readFileSync(path.join(ROOT, 'js', 'update.js'), 'utf8');
  assert.ok(src.includes("fetch('update.json')"), 'fetch update.json');
  assert.ok(src.includes("classList.remove('hidden')"), 'affichage de la bannière');
  assert.ok(src.includes('releaseUrl'), 'lien release');
});

test('update-core compare les versions sémantiquement', () => {
  assert.equal(loadCore.compare('1.5.4', '1.5.5'), -1);
  assert.equal(loadCore.compare('1.5.5', '1.5.5'), 0);
  assert.equal(loadCore.compare('1.5.6', '1.5.5'), 1);
  assert.equal(loadCore.compare('1.5.10', '1.5.9'), 1);
  assert.ok(loadCore.isNewer('1.5.5', '1.5.4'));
  assert.ok(!loadCore.isNewer('1.5.4', '1.5.5'));
  assert.equal(loadCore.assetFor({ assets: { android: 'https://example/android.apk' } }, 'android'), 'https://example/android.apk');
  assert.equal(loadCore.assetFor({ assets: { android: 'https://example/android.apk' } }, 'windows'), null);
});

test('js/update.js expose window.dcgOnUpdateInfo et utilise le pont natif', () => {
  const src = fs.readFileSync(path.join(ROOT, 'js', 'update.js'), 'utf8');
  assert.ok(src.includes('window.dcgOnUpdateInfo'), 'callback natif Android');
  assert.ok(src.includes('window.dcgUpdater'), 'pont natif Electron/Android');
  assert.ok(src.includes('dcgUpdater.install'), 'install via le pont');
});

test('js/update.js gère une promesse asynchrone pour dcgUpdater.version() (Electron)', async () => {
  const vm = require('vm');
  const coreSrc = fs.readFileSync(path.join(ROOT, 'js', 'update-core.js'), 'utf8');
  const updateSrc = fs.readFileSync(path.join(ROOT, 'js', 'update.js'), 'utf8');
  const bannerClasses = new Set(['hidden']);
  const versionEl = { textContent: '' };
  const btn = { onclick: null };
  const elements = { updateBanner: { classList: { add: (c) => bannerClasses.add(c), remove: (c) => bannerClasses.delete(c) } }, updateVersion: versionEl, updateNowBtn: btn };
  const sandbox = {
    console,
    Promise,
    navigator: { userAgent: 'Mozilla/5.0 (Windows NT 10.0)' },
    document: { getElementById: (id) => elements[id] || null },
    dcgUpdater: {
      version: () => Promise.resolve('1.6.0'),
      check: () => Promise.resolve({ currentVersion: '1.6.0', latestVersion: '1.6.0', available: false, releaseUrl: 'https://example/r' }),
      install: () => Promise.resolve({ ok: true })
    }
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(coreSrc, sandbox);
  vm.runInContext(updateSrc, sandbox);
  await new Promise((r) => setTimeout(r, 20));
  assert.ok(bannerClasses.has('hidden'), 'la bannière reste masquée quand la version Electron correspond');

  // Vérifie aussi quand available n'est pas fourni mais version() retourne une promesse égale à latestVersion
  sandbox.dcgOnUpdateInfo({ latestVersion: '1.6.0', releaseUrl: 'https://example/r' });
  await new Promise((r) => setTimeout(r, 20));
  assert.ok(bannerClasses.has('hidden'), 'la bannière reste masquée via Promise.resolve(version())');
});

test('les manifestes suivent la version desktop et les assets de la release', () => {
  const version = JSON.parse(fs.readFileSync(path.join(ROOT, 'desktop', 'package.json'), 'utf8')).version;
  for (const file of ['update.json', path.join('desktop', 'public', 'update.json')]) {
    const data = JSON.parse(fs.readFileSync(path.join(ROOT, file), 'utf8'));
    assert.equal(data.latestVersion, version, file);
    assert.equal(data.releaseUrl, `https://github.com/meyz-off/datacenter-game/releases/tag/v${version}`, file);
    for (const platform of ['android', 'windows', 'linux', 'web']) {
      assert.ok(data.assets[platform].includes(`/v${version}/`), `${file} · ${platform}`);
    }
  }
});
