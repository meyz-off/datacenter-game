'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');

test('update.json contient la version courante, la version cible et le lien de release', () => {
  const data = JSON.parse(fs.readFileSync(path.join(ROOT, 'update.json'), 'utf8'));
  assert.equal(typeof data.currentVersion, 'string');
  assert.equal(typeof data.latestVersion, 'string');
  assert.equal(typeof data.releaseUrl, 'string');
  assert.ok(data.latestVersion > data.currentVersion, 'une version cible plus récente attendue');
});

test('index.html charge update.js et contient la bannière de mise à jour', () => {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  assert.ok(html.includes('js/update.js'), 'script update.js chargé');
  for (const id of ['updateBanner', 'updateVersion', 'updateNowBtn']) {
    assert.ok(html.includes('id="' + id + '"'), id + ' présent');
  }
});

test('js/update.js affiche la bannière quand une version plus récente existe', () => {
  const src = fs.readFileSync(path.join(ROOT, 'js/update.js'), 'utf8');
  assert.ok(src.includes("fetch('update.json')"), 'fetch update.json');
  assert.ok(src.includes("classList.remove('hidden')"), 'affichage de la bannière');
  assert.ok(src.includes('releaseUrl'), 'lien release');
});
