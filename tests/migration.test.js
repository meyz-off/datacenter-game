'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const DCG = require('./helpers');

const year = new Date().getFullYear();

test('une ancienne sauvegarde minimale reçoit tous les champs par défaut', () => {
  const game = DCG.state.normalizeGame({ company: 'Vieille SA', money: 100 });
  assert.equal(game.company, 'Vieille SA');
  assert.equal(game.money, 100);
  assert.equal(game.reputation, 48);
  assert.equal(game.month, 0);
  assert.deepEqual(game.cables, []);
  assert.deepEqual(game.clients, []);
  assert.equal(game.technician, false);
  assert.equal(game.version, 4);
  assert.equal(game.advent.year, year);
});

test('les tableaux invalides sont remplacés, les champs inconnus conservés', () => {
  const game = DCG.state.normalizeGame({
    items: null, cables: 'oops', offers: {}, upgrades: 4, clients: false, history: null,
    futurChamp: { valeur: 42 }
  });
  for (const key of ['items', 'cables', 'offers', 'upgrades', 'clients', 'history']) {
    assert.ok(Array.isArray(game[key]), key + ' doit être un tableau');
  }
  assert.deepEqual(game.futurChamp, { valeur: 42 });
});

test('la durabilité des machines est normalisée sans perdre les autres champs', () => {
  const game = DCG.state.normalizeGame({ items: [
    { id: 'a', durability: -10, custom: 'garde' },
    { id: 'b', durability: 500 },
    { id: 'c' }
  ] });
  assert.equal(game.items[0].durability, 0);
  assert.equal(game.items[0].custom, 'garde');
  assert.equal(game.items[1].durability, 100);
  assert.equal(game.items[2].durability, 100);
});

test('le calendrier de l’avent est réinitialisé quand l’année change', () => {
  const game = DCG.state.normalizeGame({ advent: { year: year - 1, claimed: { 1: true } } });
  assert.equal(game.advent.year, year);
  assert.deepEqual(game.advent.claimed, {});
});

test('les réclamations de l’année courante sont conservées', () => {
  const game = DCG.state.normalizeGame({ advent: { year, claimed: { 1: true, 2: true } } });
  assert.deepEqual(game.advent.claimed, { 1: true, 2: true });
});

test('migrateSave accepte la réponse complète de l’API', () => {
  const payload = { user: { username: 'test' }, game: { money: 12, items: [{ id: 'a', durability: 'abc' }] } };
  const migrated = DCG.state.migrateSave(payload);
  assert.equal(migrated.user.username, 'test');
  assert.equal(migrated.game.money, 12);
  assert.equal(migrated.game.items[0].durability, 100);
  assert.equal(migrated.game.version, 4);
});

test('normalizeGame ne modifie pas l’objet source', () => {
  const source = { money: 5, items: [{ id: 'a', durability: 200 }] };
  const result = DCG.state.normalizeGame(source);
  assert.notEqual(result, source);
  assert.equal(source.items[0].durability, 200);
  assert.equal(result.items[0].durability, 100);
});
