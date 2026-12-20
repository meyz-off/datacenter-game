import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SAVE_VERSION, createInitialState, serializeSave, normalizeState, parseSave,
  nextId, acceptOffer, placeEquipment, CATALOG_BY_ID
} from '../src/game/index.js';
import { findEq, addEmptyRoom } from './helpers.js';

test('sauvegarde : sérialisation JSON enveloppée et aller-retour fidèle', () => {
  const state = createInitialState();
  const offer = state.clients.find((c) => c.status === 'offer');
  acceptOffer(state, offer.id);
  const text = serializeSave(state);
  assert.equal(typeof text, 'string');
  const raw = JSON.parse(text);
  assert.equal(raw.version, SAVE_VERSION);
  assert.equal(raw.app, 'datacenter-simulator-3d');
  assert.ok(typeof raw.savedAt === 'string' && !Number.isNaN(Date.parse(raw.savedAt)));
  assert.equal(raw.state.lastSavedAt, raw.savedAt);
  assert.equal(raw.state.money, state.money);

  const restored = parseSave(text);
  assert.equal(restored.version, SAVE_VERSION);
  assert.equal(restored.money, state.money);
  assert.equal(restored.rooms.length, state.rooms.length);
  assert.equal(restored.equipment.length, state.equipment.length);
  assert.equal(restored.cables.length, state.cables.length);
  assert.equal(restored.clients.length, state.clients.length);
  assert.equal(restored.clients.find((c) => c.status === 'active').id, offer.id);
  assert.equal(restored.xp, state.xp);
  assert.equal(restored.totalHours, state.totalHours);
  assert.deepEqual(restored.settings, state.settings);
  // Les références de câbles restent intactes.
  assert.deepEqual(restored.cables, state.cables);
});

test('normalisation : accepte l’enveloppe comme l’état brut et complète les champs manquants', () => {
  const minimal = {
    money: 1234.5, xp: 80, reputation: 12, totalHours: 50,
    rooms: [{ id: 'room_9', name: 'Local', type: 'server', x: 0, z: 0, w: 8, d: 7 }],
    equipment: [
      { id: 'eq_14', catalogId: 'rack_42', roomId: 'room_9', x: 4, z: 4, rot: 90 },
      // Enfant monté avec des coordonnées obsolètes : doit être recalé sur sa baie.
      { id: 'eq_20', catalogId: 'srv_1u', roomId: 'room_9', x: 99, z: 99, rot: 0, rackId: 'eq_14', slotU: 3 }
    ],
    cables: [], clients: [], staff: []
  };
  // Forme brute (sans enveloppe).
  const a = normalizeState(minimal);
  assert.equal(a.version, SAVE_VERSION);
  assert.equal(a.money, 1234.5);
  assert.equal(a.settings.quality, 'high');
  assert.equal(a.outage.active, false);
  assert.ok(a.dayAccum && a.dayAccum.revenue === 0);
  assert.ok(Array.isArray(a.history) && a.history.length === 0);
  assert.equal(a.equipment[0].durability, 100);
  assert.equal(a.equipment[0].status, 'online');
  assert.equal(a.equipment[1].on, true);
  assert.equal(a.equipment[1].durability, 100);
  // Enfant recalé sur la baie (x, z, rot, roomId).
  assert.equal(a.equipment[1].x, 4);
  assert.equal(a.equipment[1].z, 4);
  assert.equal(a.equipment[1].rot, 90);
  assert.equal(a.equipment[1].roomId, 'room_9');
  // Compteurs d'ID relevés au-delà des IDs existants (aucune collision future).
  assert.ok(a.nextIds.room >= 9);
  assert.ok(a.nextIds.eq >= 20);
  const newRoomId = nextId(a, 'room');
  const newEqId = nextId(a, 'eq');
  assert.notEqual(newRoomId, 'room_9');
  assert.ok(Number(newRoomId.split('_')[1]) > 9);
  assert.ok(Number(newEqId.split('_')[1]) > 20);

  // Forme enveloppée avec champs partiels : les valeurs fournies sont conservées.
  const b = normalizeState({
    version: 0, app: 'datacenter-simulator-3d', savedAt: '2026-01-01T00:00:00.000Z',
    state: {
      ...minimal,
      settings: { quality: 'low' },
      outage: { active: true, remainingHours: 2 },
      stats: { repairs: 4 }
    }
  });
  assert.equal(b.settings.quality, 'low');
  assert.equal(b.settings.labels, true, 'les réglages non fournis gardent leur valeur par défaut');
  assert.equal(b.outage.active, true);
  assert.equal(b.outage.remainingHours, 2);
  assert.equal(b.stats.repairs, 4);
  assert.equal(b.stats.capex, 0);
});

test('normalisation : sauvegardes invalides rejetées proprement', () => {
  assert.throws(() => normalizeState(null), /invalide/);
  assert.throws(() => normalizeState({}), /invalide/);
  assert.throws(() => normalizeState({ state: { rooms: [] } }), /invalide/);
  assert.throws(() => normalizeState({ state: { rooms: 'non' } }), /invalide/);
  assert.throws(() => parseSave('{ ceci n’est pas du JSON'), SyntaxError);
  assert.throws(() => parseSave('{}'), /invalide/);
});

test('normalisation : un état sauvegardé réel reste jouable après rechargement', () => {
  const state = createInitialState();
  state.money = 80000;
  const room = addEmptyRoom(state, 'server', 8, 7);
  const rack = findEq(state, 'rack_42');
  const added = placeEquipment(state, { catalogId: 'srv_2u', rackId: rack.id });
  assert.equal(added.ok, true);
  const restored = parseSave(serializeSave(state));
  const restoredRack = findEq(restored, 'rack_42');
  const child = restored.equipment.find((e) => e.id === added.equipment.id);
  assert.ok(restoredRack && child);
  assert.equal(child.rackId, restoredRack.id);
  assert.equal(CATALOG_BY_ID[child.catalogId].u, 2);
  assert.deepEqual(restored.rooms.map((r) => r.id), state.rooms.map((r) => r.id));
  assert.equal(restored.rooms.find((r) => r.id === room.id).w, 8);
});
