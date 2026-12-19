'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const DCG = require('./helpers');

const ROOT = path.resolve(__dirname, '..');

test('esc échappe le HTML et les guillemets', () => {
  assert.equal(
    DCG.utils.esc(`<img src=x onerror="alert('x')">&`),
    '&lt;img src=x onerror=&quot;alert(&#39;x&#39;)&quot;&gt;&amp;'
  );
});

test('les actions dynamiques n’utilisent plus de handlers inline', () => {
  const ui = fs.readFileSync(path.join(ROOT, 'js', 'ui.js'), 'utf8');
  for (const handler of ['onclick="removeItem(', 'onclick="removeCable(', 'onclick="enableOffer(', 'onclick="buyUpgrade(']) {
    assert.ok(!ui.includes(handler), handler);
  }
  assert.ok(ui.includes('data-action="remove-item"'));
  assert.ok(ui.includes('data-action="remove-cable"'));
});

test('le classement échappe les identifiants et noms d’entreprise', () => {
  const game = fs.readFileSync(path.join(ROOT, 'game.js'), 'utf8');
  assert.ok(game.includes('${esc(r.company'));
  assert.ok(game.includes('${esc(r.username)}'));
  assert.ok(game.includes('${esc(stats.version'));
});
