'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const DCG = require('./helpers');

const srv = (id, slot, capacity = 12, durability = 100) =>
  ({ id, kind: 'server', slot, capacity, durability, power: 1, water: 0 });
const sw = { id: 'sw', kind: 'switch', slot: 9, durability: 100, power: 0, water: 0 };
const rtr = { id: 'rtr', kind: 'router', slot: 10, durability: 100, power: 0, water: 0 };
const cable = (a, b) => ({ id: `${a}-${b}`, a, b });

test('onlineCapacity compte seulement les serveurs connectés', () => {
  const game = {
    items: [srv('s1', 0, 12), srv('s2', 1, 30), sw, rtr],
    cables: [cable('s1', 'sw'), cable('sw', 'rtr')]
  };
  assert.equal(DCG.network.onlineCapacity(game), 12);
});

test('onlineCapacity prend en compte les serveurs lames et GPU', () => {
  const game = {
    items: [
      srv('s1', 0, 12), { ...srv('s2', 1, 30), catalogId: 'blade' },
      { ...srv('s3', 2, 22), catalogId: 'gpu' }, sw, rtr
    ],
    cables: [cable('s1', 'sw'), cable('s2', 'sw'), cable('s3', 'sw'), cable('sw', 'rtr')]
  };
  assert.equal(DCG.network.onlineCapacity(game), 64);
});

test('powerCap ajoute groupes électrogènes et bonus PDU', () => {
  const game = { items: [
    { id: 'p', kind: 'pdu', durability: 100, powerBonus: 5 },
    { id: 'g1', kind: 'generator', durability: 100 },
    { id: 'g2', kind: 'generator', durability: 0 },
    { id: 'g3', kind: 'generator', durability: 100 }
  ] };
  assert.equal(DCG.economy.powerCap(game), 12 + 5 + 14);
});

test('storageCapacity et maxSlots suivent les équipements opérationnels', () => {
  const game = { items: [
    { id: 'n1', kind: 'nas', durability: 100, storage: 20 },
    { id: 'n2', kind: 'nas', durability: 0, storage: 100 },
    { id: 'r1', kind: 'rack', durability: 100 },
    { id: 'r2', kind: 'rack', durability: 100 },
    { id: 'r3', kind: 'rack', durability: 0 }
  ] };
  assert.equal(DCG.economy.storageCapacity(game), 20);
  assert.equal(DCG.economy.maxSlots(game), 24 + 12);
});

test('clientRevenue additionne les prix et ignore les valeurs invalides', () => {
  assert.equal(DCG.economy.clientRevenue({ clients: [{ price: 18 }, { price: 39 }, {}] }), 57);
});
