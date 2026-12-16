'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');

test('index.html contient l’onglet et la section Tutoriel', () => {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  assert.ok(html.includes('data-tab="tutorial"'), 'onglet tutoriel présent');
  assert.ok(html.includes('<section id="tutorial"'), 'section tutorial présente');
  assert.ok(html.includes('id="tutorialPanel"'), 'panneau tutoriel présent');
});

test('js/ui.js définit et expose renderTutorial', () => {
  const ui = fs.readFileSync(path.join(ROOT, 'js/ui.js'), 'utf8');
  assert.ok(ui.includes('function renderTutorial(){'), 'fonction renderTutorial définie');
  assert.ok(/return \{[^}]*renderTutorial/.test(ui), 'renderTutorial exposé dans l’objet ui');
});

test('game.js délègue renderTutorial au module ui', () => {
  const g = fs.readFileSync(path.join(ROOT, 'game.js'), 'utf8');
  assert.ok(g.includes('function renderTutorial(){syncUI();return ui.renderTutorial()}'), 'wrapper renderTutorial présent');
  assert.ok(g.includes("else if(b.dataset.tab==='tutorial')renderTutorial();"), 'onglet tutorial géré');
});
