'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const DCG = require('./helpers');

const srv = (id, durability = 100) => ({ id, kind: 'server', durability, capacity: 12 });
const sw = (id, durability = 100, ports) => ({ id, kind: 'switch', durability, ports });
const rtr = (id) => ({ id, kind: 'router', durability: 100 });
const fw = (id) => ({ id, kind: 'firewall', durability: 100 });
const lb = (id) => ({ id, kind: 'loadbalancer', durability: 100 });
const cable = (a, b) => ({ id: `${a}-${b}`, a, b });

test('chemin serveur → switch → routeur', () => {
  const game = { items: [srv('s'), sw('w'), rtr('r')], cables: [cable('s', 'w'), cable('w', 'r')] };
  assert.equal(DCG.network.isConnected(game, game.items[0]), true);
});

test('chemin avec pare-feu et répartiteur', () => {
  const game = { items: [srv('s'), sw('w'), fw('f'), lb('l'), rtr('r')],
    cables: [cable('s', 'w'), cable('w', 'l'), cable('l', 'f'), cable('f', 'r')] };
  assert.equal(DCG.network.isConnected(game, game.items[0]), true);
});

test('pas de connexion sans routeur, avec un switch en panne ou sans câble', () => {
  const base = [srv('s'), sw('w'), rtr('r')];
  const withCables = [cable('s', 'w'), cable('w', 'r')];
  assert.equal(DCG.network.isConnected({ items: base, cables: [] }, base[0]), false);
  assert.equal(DCG.network.isConnected({ items: base.slice(0, 2), cables: withCables }, base[0]), false);
  const broken = [{ ...base[1], durability: 0 }, base[0], base[2]];
  assert.equal(DCG.network.isConnected({ items: broken, cables: withCables }, broken[1]), false);
});

test('le graphe ne traverse pas un autre serveur', () => {
  const game = { items: [srv('s1'), srv('s2'), sw('w'), rtr('r')],
    cables: [cable('s1', 's2'), cable('s2', 'w'), cable('w', 'r')] };
  assert.equal(DCG.network.isConnected(game, game.items[0]), false);
  assert.equal(DCG.network.isConnected(game, game.items[1]), true);
});

test('limites de ports et compteur de liaisons', () => {
  assert.equal(DCG.network.portLimit({ kind: 'switch' }), 24);
  assert.equal(DCG.network.portLimit({ kind: 'router' }), 4);
  assert.equal(DCG.network.portLimit({ kind: 'server' }), 2);
  assert.equal(DCG.network.portLimit({ kind: 'firewall' }), 4);
  assert.equal(DCG.network.portLimit({ kind: 'patch', ports: 24 }), 24);
  const game = { cables: [cable('a', 'b'), cable('b', 'c'), cable('d', 'e')] };
  assert.equal(DCG.network.portUsed(game, 'b'), 2);
  assert.equal(DCG.network.portUsed(game, 'z'), 0);
  assert.equal(DCG.network.linked(game, 'a', 'b'), true);
  assert.equal(DCG.network.linked(game, 'b', 'a'), true);
  assert.equal(DCG.network.linked(game, 'a', 'c'), false);
});

test('displayStatus distingue panne, usure et hors ligne', () => {
  const game = { items: [srv('s'), sw('w'), rtr('r')], cables: [cable('s', 'w'), cable('w', 'r')] };
  assert.equal(DCG.network.displayStatus(game, game.items[0]), 'Opérationnel');
  assert.equal(DCG.network.displayStatus(game, { ...game.items[0], durability: 50 }), 'Usé');
  assert.equal(DCG.network.displayStatus(game, { ...game.items[0], durability: 0 }), 'En panne');
  const isolated = { items: game.items, cables: [] };
  assert.equal(DCG.network.displayStatus(isolated, isolated.items[0]), 'Hors ligne');
});
