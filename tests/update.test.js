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
  assert.ok(data.latestVersion > data.currentVersion, 'une version cible plus récente attendue');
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
