// Utilitaires partagés par les tests de simulation (Node pur, sans DOM).
import {
  createInitialState, buildRoom, placeEquipment, CATALOG_BY_ID, xpForLevel
} from '../src/game/index.js';

export function freshState(opts = {}) {
  const state = createInitialState();
  if (opts.money != null) state.money = opts.money;
  if (opts.level != null) state.xp = xpForLevel(opts.level) + 1;
  if (opts.noOffers) state.clients = [];
  return state;
}

export function findEq(state, catalogId, predicate = null) {
  const list = state.equipment.filter((e) => e.catalogId === catalogId);
  return predicate ? list.find(predicate) || null : list[0] || null;
}

/** Construit une salle vide assez grande et renvoie la salle créée. */
export function addEmptyRoom(state, type = 'power', w = 8, d = 7) {
  const res = buildRoom(state, { type, w, d });
  if (!res.ok) throw new Error(`buildRoom a échoué : ${res.reason}`);
  return res.room;
}

/** Place un équipement au centre d'une salle vide (ou dans une nouvelle salle). */
export function placeInNewRoom(state, catalogId, roomType = 'server', w = 8, d = 7) {
  const room = addEmptyRoom(state, roomType, w, d);
  const res = placeEquipment(state, { catalogId, roomId: room.id, x: room.x, z: room.z, rot: 0 });
  if (!res.ok) throw new Error(`placeEquipment(${catalogId}) a échoué : ${res.reason}`);
  return { room, equipment: res.equipment };
}

/** RNG déterministe (mulberry32) pour les tests probabilistes. */
export function seededRng(seed = 123456789) {
  let a = seed >>> 0;
  return function rng() {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function catalogOf(eq) {
  return CATALOG_BY_ID[eq.catalogId];
}
