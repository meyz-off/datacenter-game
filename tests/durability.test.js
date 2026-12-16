'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const DCG = require('./helpers');

test('durabilité bornée entre 0 et 100', () => {
  assert.equal(DCG.state.durability({ durability: -20 }), 0);
  assert.equal(DCG.state.durability({ durability: 150 }), 100);
  assert.equal(DCG.state.durability({ durability: '42' }), 42);
  assert.equal(DCG.state.durability({}), 100);
  assert.equal(DCG.state.durability(null), 100);
});

test('états et opérationnalité', () => {
  assert.equal(DCG.state.isOperational({ durability: 0 }), false);
  assert.equal(DCG.state.isOperational({ durability: 1 }), true);
  assert.equal(DCG.state.machineStatus({ durability: 0 }), 'En panne');
  assert.equal(DCG.state.machineStatus({ durability: 35 }), 'Endommagé');
  assert.equal(DCG.state.machineStatus({ durability: 36 }), 'Usé');
  assert.equal(DCG.state.machineStatus({ durability: 70 }), 'Usé');
  assert.equal(DCG.state.machineStatus({ durability: 71 }), 'Opérationnel');
});

test('une machine usée mais connectée garde son état d’usure', () => {
  const game = { items: [
    { id: 's', kind: 'server', durability: 60 },
    { id: 'w', kind: 'switch', durability: 100 },
    { id: 'r', kind: 'router', durability: 100 }
  ], cables: [{ id: 'c1', a: 's', b: 'w' }, { id: 'c2', a: 'w', b: 'r' }] };
  assert.equal(DCG.network.displayStatus(game, game.items[0]), 'Usé');
});

test('NAS hors switch affiché hors ligne', () => {
  const game = { items: [{ id: 'n', kind: 'nas', durability: 100 }], cables: [] };
  assert.equal(DCG.network.displayStatus(game, game.items[0]), 'Hors ligne');
});

test('codes d’équipement stables', () => {
  assert.equal(DCG.engine.equipCode({ kind: 'server', slot: 0 }), 'SRV-001');
  assert.equal(DCG.engine.equipCode({ kind: 'gpu', catalogId: 'gpu', slot: 3 }), 'GPU-004');
  assert.equal(DCG.engine.equipCode({ kind: 'server', slot: 11 }), 'SRV-012');
});
