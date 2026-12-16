'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const DCG = require('./helpers');

const item = (id, power, durability = 100, extra = {}) =>
  ({ id, kind: 'server', power, durability, ...extra });

test('usedPower additionne les équipements opérationnels', () => {
  const game = { items: [item('a', 2.4), item('b', 0.35), item('c', 7.2, 0)] };
  assert.equal(DCG.economy.usedPower(game), 2.75);
});

test('usedPower ignore les puissances invalides et les listes absentes', () => {
  assert.equal(DCG.economy.usedPower({}), 0);
  assert.equal(DCG.economy.usedPower({ items: [item('a', undefined), item('b', '1.5')] }), 1.5);
});

test('le contrat électrique réduit la facture de 15 %', () => {
  const game = { items: [item('a', 10)], clients: [], upgrades: ['power'] };
  const withContract = DCG.economy.expenses(game, { electricity: 1, water: 0, maintenance: 0 });
  const without = DCG.economy.expenses({ ...game, upgrades: [] }, { electricity: 1, water: 0, maintenance: 0 });
  assert.equal(without.electricity, 10);
  assert.equal(withContract.electricity, 8.5);
});

test('le upgrade vert ne change pas la consommation électrique', () => {
  const game = { items: [item('a', 3)], upgrades: ['green'] };
  assert.equal(DCG.economy.usedPower(game), 3);
});
