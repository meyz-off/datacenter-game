'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const DCG = require('./helpers');

const machine = (id, water, durability = 100) => ({ id, kind: 'cooling', water, durability });

test('waterUse additionne puis arrondit les consommations', () => {
  const game = { items: [machine('a', 18), machine('b', 95)] };
  assert.equal(DCG.economy.waterUse(game), 113);
});

test('waterUse exclut les machines en panne', () => {
  const game = { items: [machine('a', 18), machine('b', 95, 0)] };
  assert.equal(DCG.economy.waterUse(game), 18);
});

test('le refroidissement optimisé réduit l’eau de 25 %', () => {
  const game = { items: [machine('a', 100)], upgrades: ['green'] };
  assert.equal(DCG.economy.waterUse(game), 75);
});

test('eau nulle si aucune machine', () => {
  assert.equal(DCG.economy.waterUse({ items: [] }), 0);
  assert.equal(DCG.economy.waterUse({}), 0);
});
