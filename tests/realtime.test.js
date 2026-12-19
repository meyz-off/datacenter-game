'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const DCG = require('./helpers');

const ROOT = path.resolve(__dirname, '..');
const HOUR = DCG.realtime.HOUR_MS;

function makeConnectedGame() {
  const srv = { id: 's1', kind: 'server', durability: 100, power: 1, water: 100, capacity: 10 };
  const sw = { id: 'w1', kind: 'switch', durability: 100, power: 0.5, water: 0 };
  const rtr = { id: 'r1', kind: 'router', durability: 100, power: 0.5, water: 0 };
  return DCG.state.normalizeGame({
    money: 1000,
    reputation: 50,
    items: [srv, sw, rtr],
    cables: [
      { id: 'c1', a: 's1', b: 'w1' },
      { id: 'c2', a: 'w1', b: 'r1' }
    ],
    offers: ['web'],
    clients: [{ id: 'cl1', name: 'Client 1', offer: 'web', price: 744, since: 0 }]
  });
}

test('calendrier IRL : heures exactes selon le mois réel', () => {
  assert.equal(DCG.realtime.hoursInCalendarMonth(Date.UTC(2026, 11, 16, 12)), 31 * 24);
  assert.equal(DCG.realtime.hoursInCalendarMonth(Date.UTC(2026, 1, 10, 12)), 28 * 24);
  assert.equal(DCG.realtime.hoursInCalendarMonth(Date.UTC(2024, 1, 10, 12)), 29 * 24);
  assert.equal(DCG.realtime.hoursInCalendarMonth(Date.UTC(2026, 3, 10, 12)), 30 * 24);
  assert.equal(DCG.realtime.calendarMonthKey(Date.UTC(2026, 11, 16, 12)), '2026-12');
});

test('paye horaire : 100 % actif vs 50 % hors-ligne sur mois de 31 jours (744 h)', () => {
  const t0 = Date.UTC(2026, 11, 16, 10, 0, 0);
  const gActive = makeConnectedGame();
  const gOffline = makeConnectedGame();
  const noEvent = () => ({ money: 0, reputation: 0, text: 'Stable' });

  // Initialisation à t0
  DCG.realtime.advanceRealtime(gActive, { now: t0, visible: true, random: () => 0.99, eventFn: noEvent });
  DCG.realtime.advanceRealtime(gOffline, { now: t0, visible: false, random: () => 0.99, eventFn: noEvent });

  // 1 heure écoulée
  const rActive = DCG.realtime.advanceRealtime(gActive, { now: t0 + HOUR, visible: true, random: () => 0.99, eventFn: noEvent });
  const rOffline = DCG.realtime.advanceRealtime(gOffline, { now: t0 + HOUR, visible: false, random: () => 0.99, eventFn: noEvent });

  const hr = DCG.realtime.hourlyRates(makeConnectedGame(), DCG.economy.DEFAULT_RATES, t0 + HOUR);
  assert.equal(rActive.settledHours, 1);
  assert.equal(rOffline.settledHours, 1);
  assert.ok(Math.abs(rActive.revenue - hr.revenue) < 1e-3, 'revenu actif à 100 %');
  assert.ok(Math.abs(rOffline.revenue - hr.revenue * 0.5) < 1e-3, 'revenu hors-ligne réduit de 50 %');
  assert.ok(Math.abs(rActive.costs - rOffline.costs) < 1e-3, 'charges identiques');
  assert.ok(gActive.money > gOffline.money, 'trésorerie active supérieure à hors-ligne');
});

test('heure mixte (30 min actif + 30 min hors-ligne) applique un facteur 75 %', () => {
  const t0 = Date.UTC(2026, 11, 16, 10, 0, 0);
  const game = makeConnectedGame();
  const noEvent = () => ({ money: 0, reputation: 0, text: 'Stable' });

  DCG.realtime.advanceRealtime(game, { now: t0, visible: true, random: () => 0.99, eventFn: noEvent });
  DCG.realtime.advanceRealtime(game, { now: t0 + HOUR / 2, visible: true, random: () => 0.99, eventFn: noEvent });
  const res = DCG.realtime.advanceRealtime(game, { now: t0 + HOUR, visible: false, random: () => 0.99, eventFn: noEvent });

  const hr = DCG.realtime.hourlyRates(makeConnectedGame(), DCG.economy.DEFAULT_RATES, t0 + HOUR);
  assert.equal(res.settledHours, 1);
  assert.ok(Math.abs(res.revenue - hr.revenue * 0.75) < 1e-3);
});

test('plafond hors-ligne à 24 h maximum même après 72 h d’absence', () => {
  const t0 = Date.UTC(2026, 11, 10, 10, 0, 0);
  const game = makeConnectedGame();
  const noEvent = () => ({ money: 0, reputation: 0, text: 'Stable' });

  DCG.realtime.advanceRealtime(game, { now: t0, visible: true, random: () => 0.99, eventFn: noEvent });
  const res = DCG.realtime.advanceRealtime(game, { now: t0 + 72 * HOUR, visible: false, random: () => 0.99, eventFn: noEvent });

  assert.equal(res.settledHours, 24);
  assert.equal(res.cappedOffline, true);
  assert.equal(game.realtime.offlineMs, 0);
});

test('plafond hors-ligne : 24 h max sur plusieurs ticks en arrière-plan', () => {
  const t0 = Date.UTC(2026, 11, 10, 10, 0, 0);
  const game = makeConnectedGame();
  const noEvent = () => ({ money: 0, reputation: 0, text: 'Stable' });

  DCG.realtime.advanceRealtime(game, { now: t0, visible: true, random: () => 0.99, eventFn: noEvent });
  let settledHours = 0;
  let cappedOffline = false;
  for (let h = 1; h <= 48; h++) {
    const res = DCG.realtime.advanceRealtime(game, { now: t0 + h * HOUR, visible: false, random: () => 0.99, eventFn: noEvent });
    settledHours += res.settledHours;
    cappedOffline = cappedOffline || res.cappedOffline;
  }

  assert.equal(settledHours, 24);
  assert.equal(cappedOffline, true);
  assert.equal(game.realtime.offlineMs, 0);
  assert.equal(game.realtime.offlineEpisodeMs, DCG.realtime.MAX_OFFLINE_MS);
});

test('anti-farming : recul d’horloge ignoré et un seul événement par mois IRL', () => {
  const t0 = Date.UTC(2026, 11, 16, 10, 0, 0);
  const game = makeConnectedGame();
  let eventCount = 0;
  const countEvent = () => { eventCount++; return { money: 100, reputation: 1, text: 'Bonus test' }; };

  DCG.realtime.advanceRealtime(game, { now: t0, visible: true, random: () => 0.99, eventFn: countEvent });
  const rewound = DCG.realtime.advanceRealtime(game, { now: t0 - 5 * HOUR, visible: true, random: () => 0.99, eventFn: countEvent });
  assert.equal(rewound.clockRewound, true);
  assert.equal(rewound.settledHours, 0);

  // Avance de 5 heures dans le même mois IRL : un seul événement déclenché
  for (let h = 1; h <= 5; h++) {
    DCG.realtime.advanceRealtime(game, { now: t0 - 5 * HOUR + h * HOUR, visible: true, random: () => 0.99, eventFn: countEvent });
  }
  assert.equal(eventCount, 1);
});

test('changement de mois IRL archive l’historique et répare si technicien recruté', () => {
  const t0 = new Date(2026, 11, 31, 21, 0, 0).getTime(); // 31 déc. 21:00 heure locale
  const game = makeConnectedGame();
  game.technician = true;
  game.items[0].durability = 40;
  const noEvent = () => ({ money: 0, reputation: 0, text: 'Stable' });

  DCG.realtime.advanceRealtime(game, { now: t0, visible: true, random: () => 0.99, eventFn: noEvent });
  // +4h -> 21h->23h (2h en déc.) puis 00h et 01h le 1er janvier 2027
  const res = DCG.realtime.advanceRealtime(game, { now: t0 + 4 * HOUR, visible: true, random: () => 0.99, eventFn: noEvent });

  assert.equal(res.monthChanged, true);
  assert.equal(game.month, 1);
  assert.equal(game.history.length, 1);
  assert.equal(game.history[0].monthKey, '2026-12');
  assert.equal(game.realtime.currentMonthKey, '2027-01');
  assert.equal(game.items[0].durability, 100);
});

test('interface : bouton Clôturer le mois supprimé et horloge IRL présente', () => {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  assert.ok(!html.includes('id="nextCycle"'), 'bouton nextCycle supprimé');
  assert.ok(html.includes('id="irlClockStatus"'), 'indicateur IRL présent');
  assert.ok(html.includes('js/realtime.js'), 'script realtime.js chargé');
});
