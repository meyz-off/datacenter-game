// État du jeu, construction, câblage, clients, personnel et sauvegarde.
// Module pur : aucune dépendance au DOM ni à Three.js (testable avec Node).
import {
  CATALOG, CATALOG_BY_ID, GRID, RATES, ROOM_TYPES, SERVICES,
  CLIENT_TIERS, TIER_BY_ID, STAFF_ROLES, TECH_NAMES,
  getCatalogItem, levelFromXp, xpForLevel, repairCostFor
} from './catalog.js';

export const SAVE_VERSION = 1;
export const STARTING_MONEY = 28000;
export const BASE_GRID_KW = 14;
export const RACK_BASE_CIRCUIT_KW = 3.2;
export const REVENUE_SCALE = 0.35;

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function rng() {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
export const round2 = (v) => Math.round((Number(v) || 0) * 100) / 100;
export function normRot(rot) {
  const r = Math.round((Number(rot) || 0) / 90) * 90;
  return ((r % 360) + 360) % 360;
}
export function rotatedFootprint(w, d, rot) {
  return normRot(rot) % 180 === 0 ? { w, d } : { w: d, d: w };
}
export function getEquipment(state, id) { return state.equipment.find((e) => e.id === id) || null; }
export function getRoom(state, id) { return state.rooms.find((r) => r.id === id) || null; }
export function getCatalogForEquipment(eq) { return getCatalogItem(eq.catalogId); }
export function equipmentPorts(eq) { const c = getCatalogItem(eq.catalogId); return c?.ports || []; }
export function currentDay(state) { return Math.floor((Number(state.totalHours) || 0) / 24) + 1; }
export function timeOfDay(state) {
  const h = ((Number(state.totalHours) || 0) % 24 + 24) % 24;
  const hh = Math.floor(h);
  const mm = Math.floor((h - hh) * 60);
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

// ------------------------------------------------------------------ Identifiants
export function nextId(state, prefix) {
  if (!state.nextIds) state.nextIds = {};
  const n = (Number(state.nextIds[prefix]) || 0) + 1;
  state.nextIds[prefix] = n;
  return `${prefix}_${n}`;
}

// --------------------------------------------------------- Offres / clients
export function generateOffer(state, rng = Math.random) {
  const level = levelFromXp(state.xp);
  const eligible = CLIENT_TIERS.filter((t) => t.reputation <= state.reputation && t.level <= level);
  const tiers = eligible.length ? eligible : [CLIENT_TIERS[0]];
  const totalWeight = tiers.reduce((s, t) => s + t.weight, 0);
  let roll = rng() * totalWeight;
  let tier = tiers[tiers.length - 1];
  for (const t of tiers) { roll -= t.weight; if (roll <= 0) { tier = t; break; } }
  const services = Object.values(SERVICES);
  const service = services[Math.floor(rng() * services.length) % services.length];
  const rInt = (min, max) => Math.floor(min + rng() * (max - min + 1));
  const cap = rInt(tier.capRange[0], tier.capRange[1]);
  const bandwidth = Math.round(rInt(tier.bandwidthRange[0], tier.bandwidthRange[1]) / 10) * 10;
  const pricePerCap = rInt(tier.pricePerCap[0], tier.pricePerCap[1]);
  const duration = rInt(tier.duration[0], tier.duration[1]);
  const dailyRate = round2(cap * pricePerCap * REVENUE_SCALE);
  const usedNames = new Set((state.clients || []).map((c) => c.name));
  let name = tier.names[Math.floor(rng() * tier.names.length) % tier.names.length];
  if (usedNames.has(name)) name = `${name} ${String.fromCharCode(65 + Math.floor(rng() * 26))}.`;
  const offer = {
    id: nextId(state, 'cli'), status: 'offer', name, tierId: tier.id, tierName: tier.name,
    tierIcon: tier.icon, serviceId: service.id, serviceName: service.name, serviceIcon: service.icon,
    cap, bandwidthMbps: bandwidth, pricePerCap, dailyRate, durationDays: duration,
    sla: tier.uptime / 100, satisfaction: 85,
    offeredDay: currentDay(state), startDay: 0, endDay: 0, offeredAtHours: state.totalHours || 0
  };
  state.clients.push(offer);
  return offer;
}

export function acceptOffer(state, clientId) {
  const c = state.clients.find((x) => x.id === clientId);
  if (!c) return { ok: false, reason: 'Offre introuvable' };
  if (c.status !== 'offer') return { ok: false, reason: 'Offre déjà traitée' };
  const tier = TIER_BY_ID[c.tierId];
  if (tier && (tier.reputation > state.reputation || tier.level > levelFromXp(state.xp))) {
    return { ok: false, reason: 'Niveau ou réputation insuffisants' };
  }
  c.status = 'active';
  c.startDay = currentDay(state);
  c.endDay = c.startDay + c.durationDays;
  c.satisfaction = 88;
  c.acceptedAtHours = state.totalHours;
  state.xp += 25;
  return { ok: true, client: c };
}

export function declineOffer(state, clientId) {
  const i = state.clients.findIndex((x) => x.id === clientId && x.status === 'offer');
  if (i < 0) return { ok: false, reason: 'Offre introuvable' };
  state.clients.splice(i, 1);
  return { ok: true };
}

// ---------------------------------------------------------------- Personnel
export function hireTechnician(state, name) {
  if (state.money < RATES.hireCost) return { ok: false, reason: 'Fonds insuffisants pour le recrutement' };
  const role = STAFF_ROLES.technician;
  const used = new Set(state.staff.map((s) => s.name));
  let chosen = name && String(name).trim();
  if (!chosen) chosen = TECH_NAMES.find((n) => !used.has(n)) || `Technicien ${state.staff.length + 1}`;
  state.money -= RATES.hireCost;
  state.stats.capex = round2((state.stats.capex || 0) + RATES.hireCost);
  if (state.dayAccum) state.dayAccum.capex = round2((state.dayAccum.capex || 0) + RATES.hireCost);
  const member = {
    id: nextId(state, 'staff'), name: chosen, role: role.id, salary: role.salary,
    hiredDay: currentDay(state), targetId: null, progress: 0
  };
  state.staff.push(member);
  return { ok: true, staff: member };
}

export function fireStaff(state, staffId) {
  const i = state.staff.findIndex((s) => s.id === staffId);
  if (i < 0) return { ok: false, reason: 'Employé introuvable' };
  state.staff.splice(i, 1);
  return { ok: true };
}

export function refillGenerator(state) {
  const gens = state.equipment.filter((e) => CATALOG_BY_ID[e.catalogId]?.kind === 'generator');
  if (!gens.length) return { ok: false, reason: 'Aucun groupe électrogène installé' };
  const fuel = Number(state.fuelHours) || 0;
  const missing = Math.max(0, RATES.generatorFuelHours - fuel);
  if (missing <= 0.01) return { ok: false, reason: 'Réservoir déjà plein' };
  const cost = round2(RATES.generatorRefillCost * (missing / RATES.generatorFuelHours));
  if (state.money < cost) return { ok: false, reason: 'Fonds insuffisants pour le carburant' };
  state.money -= cost;
  state.fuelHours = RATES.generatorFuelHours;
  state.stats.opex = round2((state.stats.opex || 0) + cost);
  if (state.dayAccum) state.dayAccum.opex = round2((state.dayAccum.opex || 0) + cost);
  return { ok: true, cost };
}

export function triggerOutage(state, hours = 4) {
  if (state.outage?.active) return { ok: false, reason: 'Une coupure est déjà en cours' };
  state.outage = { active: true, remainingHours: hours, totalHours: hours };
  return { ok: true };
}

export function repairEquipment(state, eqId) {
  const eq = getEquipment(state, eqId);
  if (!eq) return { ok: false, reason: 'Équipement introuvable' };
  const c = CATALOG_BY_ID[eq.catalogId];
  if (!c) return { ok: false, reason: 'Équipement invalide' };
  if (eq.status !== 'failed' && (eq.durability ?? 100) >= 99.5) return { ok: false, reason: 'Équipement déjà en bon état' };
  const cost = repairCostFor(eq);
  if (state.money < cost) return { ok: false, reason: 'Fonds insuffisants pour la réparation' };
  state.money -= cost;
  eq.durability = 100;
  eq.status = 'online';
  state.stats.repairs = (state.stats.repairs || 0) + 1;
  state.stats.opex = round2((state.stats.opex || 0) + cost);
  if (state.dayAccum) state.dayAccum.opex = round2((state.dayAccum.opex || 0) + cost);
  state.xp += 4;
  for (const s of state.staff) if (s.targetId === eqId) { s.targetId = null; s.progress = 0; }
  return { ok: true, cost };
}

// ---------------------------------------------------------------- Salles
export function roomCost(type, w, d) {
  const rt = ROOM_TYPES[type];
  if (!rt) return Infinity;
  return Math.round(rt.costPerM2 * w * d);
}

function roomsOverlap(a, b) {
  const eps = 0.01;
  return Math.abs(a.x - b.x) < (a.w + b.w) / 2 - eps && Math.abs(a.z - b.z) < (a.d + b.d) / 2 - eps;
}
function roomsTouching(a, b) {
  const eps = 0.03;
  const ox = (a.w + b.w) / 2 - Math.abs(a.x - b.x);
  const oz = (a.d + b.d) / 2 - Math.abs(a.z - b.z);
  const touchX = Math.abs(ox) <= eps && oz > 0.5;
  const touchZ = Math.abs(oz) <= eps && ox > 0.5;
  return touchX || touchZ;
}

export function findRoomSpot(rooms, w, d) {
  // On colle la nouvelle salle contre chaque façade de chaque salle existante,
  // avec un décalage de 1 m le long de la façade pour combler les angles.
  const seen = new Set();
  const candidates = [];
  const tryCandidate = (x, z) => {
    const key = `${x.toFixed(2)}:${z.toFixed(2)}`;
    if (seen.has(key)) return;
    seen.add(key);
    if (Math.abs(x) + w / 2 > 120 || Math.abs(z) + d / 2 > 120) return;
    const cand = { x, z, w, d };
    if (rooms.some((r) => roomsOverlap(cand, r))) return;
    if (!rooms.some((r) => roomsTouching(cand, r))) return;
    candidates.push(cand);
  };
  for (const r of rooms) {
    for (let k = -14; k <= 14; k++) {
      tryCandidate(r.x + r.w / 2 + w / 2, r.z + k);
      tryCandidate(r.x - r.w / 2 - w / 2, r.z + k);
      tryCandidate(r.x + k, r.z + r.d / 2 + d / 2);
      tryCandidate(r.x + k, r.z - r.d / 2 - d / 2);
    }
  }
  if (!candidates.length) return null;
  candidates.sort((a, b) => (a.x * a.x + a.z * a.z) - (b.x * b.x + b.z * b.z));
  return candidates[0];
}

export function buildRoom(state, options) {
  const type = options.type || 'server';
  const rt = ROOM_TYPES[type];
  if (!rt) return { ok: false, reason: 'Type de salle inconnu' };
  const w = Math.round(Number(options.w) || rt.defaultW);
  const d = Math.round(Number(options.d) || rt.defaultD);
  if (w < GRID.minRoom || d < GRID.minRoom || w > GRID.maxRoom || d > GRID.maxRoom) {
    return { ok: false, reason: `Dimensions entre ${GRID.minRoom} et ${GRID.maxRoom} m` };
  }
  const cost = roomCost(type, w, d);
  if (state.money < cost) return { ok: false, reason: `Fonds insuffisants (${cost} € nécessaires)` };
  const spot = findRoomSpot(state.rooms, w, d);
  if (!spot) return { ok: false, reason: 'Aucun emplacement libre adjacent au bâtiment' };
  const sameType = state.rooms.filter((r) => r.type === type).length + 1;
  const room = {
    id: nextId(state, 'room'), name: options.name?.trim() || `${rt.name} ${sameType}`,
    type, x: spot.x, z: spot.z, w, d, tempC: 22, builtDay: currentDay(state)
  };
  state.rooms.push(room);
  state.money -= cost;
  state.stats.capex = round2((state.stats.capex || 0) + cost);
  if (state.dayAccum) state.dayAccum.capex = round2((state.dayAccum.capex || 0) + cost);
  state.xp += Math.round(cost * 0.03);
  return { ok: true, room, cost };
}

export function resizeRoom(state, roomId, w, d) {
  const room = getRoom(state, roomId);
  if (!room) return { ok: false, reason: 'Salle introuvable' };
  const nw = Math.round(Number(w) || room.w);
  const nd = Math.round(Number(d) || room.d);
  if (nw === room.w && nd === room.d) return { ok: false, reason: 'Dimensions inchangées' };
  if (nw < GRID.minRoom || nd < GRID.minRoom || nw > GRID.maxRoom || nd > GRID.maxRoom) {
    return { ok: false, reason: `Dimensions entre ${GRID.minRoom} et ${GRID.maxRoom} m` };
  }
  const candidate = { ...room, w: nw, d: nd };
  if (state.rooms.some((r) => r.id !== roomId && roomsOverlap(candidate, r))) {
    return { ok: false, reason: 'La salle empiéterait sur une autre salle' };
  }
  // Tous les équipements au sol doivent rester à l'intérieur.
  for (const eq of state.equipment) {
    if (eq.roomId !== roomId) continue;
    const c = CATALOG_BY_ID[eq.catalogId];
    if (!c) continue;
    const fp = rotatedFootprint(c.w, c.d, eq.rot);
    if (Math.abs(eq.x - room.x) + fp.w / 2 > nw / 2 - 0.1 || Math.abs(eq.z - room.z) + fp.d / 2 > nd / 2 - 0.1) {
      return { ok: false, reason: 'Des équipements gêneraient la modification. Déplacez-les ou retirez-les d’abord.' };
    }
  }
  const delta = roomCost(room.type, nw, nd) - roomCost(room.type, room.w, room.d);
  if (delta > 0 && state.money < delta) return { ok: false, reason: `Fonds insuffisants (${delta} € nécessaires)` };
  const applied = delta > 0 ? delta : Math.round(delta * RATES.sellRefund);
  if (applied > 0) {
    state.money -= applied;
    state.stats.capex = round2((state.stats.capex || 0) + applied);
    if (state.dayAccum) state.dayAccum.capex = round2((state.dayAccum.capex || 0) + applied);
  } else if (applied < 0) {
    state.money += -applied;
    state.stats.capex = round2((state.stats.capex || 0) + applied);
  }
  room.w = nw; room.d = nd;
  return { ok: true, room, cost: applied };
}

export function removeRoom(state, roomId) {
  if (state.rooms.length <= 1) return { ok: false, reason: 'Impossible de supprimer la dernière salle' };
  const room = getRoom(state, roomId);
  if (!room) return { ok: false, reason: 'Salle introuvable' };
  if (state.equipment.some((e) => e.roomId === roomId)) {
    return { ok: false, reason: 'Videz la salle de ses équipements avant de la démolir' };
  }
  const refund = Math.round(roomCost(room.type, room.w, room.d) * RATES.sellRefund);
  state.rooms = state.rooms.filter((r) => r.id !== roomId);
  state.money += refund;
  return { ok: true, refund };
}

// ----------------------------------------------------------- Équipements
export function occupancyOfRack(state, rackId, ignoreEqId = null) {
  const map = new Map();
  for (const eq of state.equipment) {
    if (eq.id === ignoreEqId || eq.rackId !== rackId || !eq.slotU) continue;
    const c = CATALOG_BY_ID[eq.catalogId];
    const u = Math.max(1, c?.u || 1);
    for (let k = 0; k < u; k++) map.set(eq.slotU + k, eq.id);
  }
  return map;
}

export function findFreeSlot(state, rack, heightU, ignoreEqId = null) {
  const cap = CATALOG_BY_ID[rack?.catalogId]?.capacityU || 0;
  const occ = occupancyOfRack(state, rack.id, ignoreEqId);
  for (let start = 1; start + heightU - 1 <= cap; start++) {
    let free = true;
    for (let k = 0; k < heightU; k++) if (occ.has(start + k)) { free = false; break; }
    if (free) return start;
  }
  return null;
}

export function isEqOperational(eq) {
  return eq && eq.on !== false && eq.status !== 'failed' && (eq.durability ?? 100) > 0;
}

export function footprintInRoom(room, x, z, w, d, rot, margin = 0.12) {
  const fp = rotatedFootprint(w, d, rot);
  return Math.abs(x - room.x) + fp.w / 2 <= room.w / 2 - margin + 1e-6 &&
         Math.abs(z - room.z) + fp.d / 2 <= room.d / 2 - margin + 1e-6;
}

export function canPlaceEquipment(state, req) {
  const c = getCatalogItem(req.catalogId);
  if (!c) return { ok: false, reason: 'Équipement inconnu' };
  if (c.level > levelFromXp(state.xp)) return { ok: false, reason: `Niveau ${c.level} requis (${xpForLevel(c.level)} XP)` };
  const rot = normRot(req.rot);
  if (c.mount === 'rack') {
    if (!req.rackId) return { ok: false, reason: 'Sélectionnez une baie compatible' };
    const rack = getEquipment(state, req.rackId);
    if (!rack || CATALOG_BY_ID[rack.catalogId]?.kind !== 'rack') return { ok: false, reason: 'Baie introuvable' };
    const slotU = findFreeSlot(state, rack, Math.max(1, c.u || 1));
    if (slotU == null) return { ok: false, reason: 'Baie pleine ou aucun emplacement U contigu libre' };
    if (state.money < c.price) return { ok: false, reason: 'Fonds insuffisants' };
    return {
      ok: true, catalogId: c.id, roomId: rack.roomId, x: rack.x, z: rack.z, rot: rack.rot,
      rackId: rack.id, slotU, slotHeightU: Math.max(1, c.u || 1)
    };
  }
  const room = getRoom(state, req.roomId);
  if (!room) return { ok: false, reason: 'Choisissez une salle' };
  const x = Math.round((Number(req.x) || 0) / GRID.cell) * GRID.cell;
  const z = Math.round((Number(req.z) || 0) / GRID.cell) * GRID.cell;
  if (!footprintInRoom(room, x, z, c.w, c.d, rot)) return { ok: false, reason: 'Hors des limites de la salle' };
  const fp = rotatedFootprint(c.w, c.d, rot);
  for (const other of state.equipment) {
    if (other.rackId) continue; // équipement monté en baie
    const oc = CATALOG_BY_ID[other.catalogId];
    if (!oc || other.roomId !== room.id) continue;
    const ofp = rotatedFootprint(oc.w, oc.d, other.rot);
    const gap = 0.03;
    if (Math.abs(x - other.x) < (fp.w + ofp.w) / 2 + gap && Math.abs(z - other.z) < (fp.d + ofp.d) / 2 + gap) {
      return { ok: false, reason: 'Emplacement occupé' };
    }
  }
  if (state.money < c.price) return { ok: false, reason: 'Fonds insuffisants' };
  return { ok: true, catalogId: c.id, roomId: room.id, x, z, rot, rackId: null, slotU: null };
}

export function placeEquipment(state, req) {
  const check = canPlaceEquipment(state, req);
  if (!check.ok) return check;
  const c = getCatalogItem(req.catalogId);
  const id = nextId(state, 'eq');
  const room = getRoom(state, check.roomId);
  const eq = {
    id, catalogId: c.id, roomId: check.roomId, x: check.x, z: check.z, rot: check.rot || 0,
    rackId: check.rackId || null, slotU: check.slotU || null,
    durability: 100, status: 'online', on: true, installedDay: currentDay(state),
    tempC: room?.tempC ?? 22
  };
  state.equipment.push(eq);
  state.money -= c.price;
  state.stats.capex = round2((state.stats.capex || 0) + c.price);
  if (state.dayAccum) state.dayAccum.capex = round2((state.dayAccum.capex || 0) + c.price);
  state.xp += Math.round(c.price * 0.05);
  return { ok: true, equipment: eq, cost: c.price };
}

export function moveEquipment(state, eqId, x, z) {
  const eq = getEquipment(state, eqId);
  if (!eq) return { ok: false, reason: 'Équipement introuvable' };
  const c = CATALOG_BY_ID[eq.catalogId];
  if (!c || eq.rackId) return { ok: false, reason: 'Un équipement monté en baie se déplace avec sa baie' };
  const req = { catalogId: eq.catalogId, roomId: eq.roomId, x, z, rot: eq.rot, rackId: null };
  const check = canPlaceEquipmentForMove(state, eq, req);
  if (!check.ok) return check;
  eq.x = check.x; eq.z = check.z;
  return { ok: true, equipment: eq };
}

function canPlaceEquipmentForMove(state, eq, req) {
  const room = getRoom(state, req.roomId);
  const c = CATALOG_BY_ID[eq.catalogId];
  if (!room || !c) return { ok: false, reason: 'Salle introuvable' };
  const x = Math.round(req.x / GRID.cell) * GRID.cell;
  const z = Math.round(req.z / GRID.cell) * GRID.cell;
  const rot = normRot(req.rot);
  if (!footprintInRoom(room, x, z, c.w, c.d, rot)) return { ok: false, reason: 'Hors des limites de la salle' };
  const fp = rotatedFootprint(c.w, c.d, rot);
  for (const other of state.equipment) {
    if (other.id === eq.id || other.rackId) continue;
    const oc = CATALOG_BY_ID[other.catalogId];
    if (!oc || other.roomId !== room.id) continue;
    const ofp = rotatedFootprint(oc.w, oc.d, other.rot);
    if (Math.abs(x - other.x) < (fp.w + ofp.w) / 2 + 0.03 && Math.abs(z - other.z) < (fp.d + ofp.d) / 2 + 0.03) {
      return { ok: false, reason: 'Emplacement occupé' };
    }
  }
  return { ok: true, x, z, rot };
}

export function rotateEquipment(state, eqId, direction = 1) {
  const eq = getEquipment(state, eqId);
  if (!eq) return { ok: false, reason: 'Équipement introuvable' };
  const c = CATALOG_BY_ID[eq.catalogId];
  if (!c) return { ok: false, reason: 'Équipement invalide' };
  const newRot = normRot(eq.rot + 90 * direction);
  if (eq.rackId) {
    // Fait pivoter toute la baie et son contenu.
    const rack = getEquipment(state, eq.rackId);
    return rack ? rotateEquipment(state, rack.id, direction) : { ok: false, reason: 'Baie introuvable' };
  }
  const room = getRoom(state, eq.roomId);
  if (!room || !footprintInRoom(room, eq.x, eq.z, c.w, c.d, newRot)) return { ok: false, reason: 'Pas assez de place pour pivoter ici' };
  const fp = rotatedFootprint(c.w, c.d, newRot);
  for (const other of state.equipment) {
    if (other.id === eq.id || other.rackId || other.roomId !== room.id) continue;
    const oc = CATALOG_BY_ID[other.catalogId];
    const ofp = rotatedFootprint(oc.w, oc.d, other.rot);
    if (Math.abs(eq.x - other.x) < (fp.w + ofp.w) / 2 + 0.03 && Math.abs(eq.z - other.z) < (fp.d + ofp.d) / 2 + 0.03) {
      return { ok: false, reason: 'Rotation impossible : un équipement gêne' };
    }
  }
  eq.rot = newRot;
  for (const child of state.equipment) if (child.rackId === eq.id) child.rot = newRot;
  return { ok: true, equipment: eq };
}

function removeCablesOfEquipment(state, eqId, set = new Set()) {
  let removed = 0;
  for (const cab of state.cables) {
    if (cab.a.equipmentId === eqId || cab.b.equipmentId === eqId) set.add(cab.id);
  }
  return removed;
}

export function removeEquipment(state, eqId, refund = true) {
  const eq = getEquipment(state, eqId);
  if (!eq) return { ok: false, reason: 'Équipement introuvable' };
  const c = CATALOG_BY_ID[eq.catalogId];
  if (!c) return { ok: false, reason: 'Équipement invalide' };
  const ids = new Set([eqId]);
  if (c.kind === 'rack') {
    for (const other of state.equipment) if (other.rackId === eqId) ids.add(other.id);
  }
  let totalRefund = 0;
  for (const id of ids) {
    const item = getEquipment(state, id);
    if (!item) continue;
    const ic = CATALOG_BY_ID[item.catalogId];
    if (refund && ic) totalRefund += Math.round(ic.price * RATES.sellRefund);
  }
  const deadCables = new Set();
  for (const id of ids) removeCablesOfEquipment(state, id, deadCables);
  state.cables = state.cables.filter((cab) => !deadCables.has(cab.id));
  state.equipment = state.equipment.filter((item) => !ids.has(item.id));
  for (const s of state.staff) if (ids.has(s.targetId)) { s.targetId = null; s.progress = 0; }
  totalRefund = round2(totalRefund);
  state.money += totalRefund;
  if (state.dayAccum) state.dayAccum.capex = round2((state.dayAccum.capex || 0) - totalRefund);
  return { ok: true, refund: totalRefund, removedIds: [...ids], removedCables: deadCables.size };
}

export function toggleEquipmentPower(state, eqId) {
  const eq = getEquipment(state, eqId);
  if (!eq) return { ok: false, reason: 'Équipement introuvable' };
  if (eq.status === 'failed') return { ok: false, reason: 'Équipement en panne : réparez-le d’abord' };
  eq.on = !eq.on;
  return { ok: true, equipment: eq };
}

// ---------------------------------------------------------------- Câblage
export function cableTypeForPorts(typeA, typeB) {
  if (typeA !== typeB) return null;
  if (typeA === 'wan') return 'wan';
  if (typeA === 'sfp') return 'fiber';
  if (typeA === 'rj45') return 'ethernet';
  return null;
}

export function findPort(state, ref) {
  const eq = getEquipment(state, ref?.equipmentId);
  if (!eq) return null;
  const c = CATALOG_BY_ID[eq.catalogId];
  const port = c?.ports?.find((p) => p.id === ref.portId);
  if (!port) return null;
  return { eq, catalog: c, port };
}

export function portIsUsed(state, equipmentId, portId, ignoreCableId = null) {
  return state.cables.some((cab) => cab.id !== ignoreCableId &&
    ((cab.a.equipmentId === equipmentId && cab.a.portId === portId) ||
     (cab.b.equipmentId === equipmentId && cab.b.portId === portId)));
}

export function canConnectCable(state, a, b, ignoreCableId = null) {
  const pa = findPort(state, a);
  const pb = findPort(state, b);
  if (!pa || !pb) return { ok: false, reason: 'Port introuvable' };
  if (a.equipmentId === b.equipmentId) return { ok: false, reason: 'Impossible de relier un équipement à lui-même' };
  const type = cableTypeForPorts(pa.port.type, pb.port.type);
  if (!type) return { ok: false, reason: `Ports incompatibles (${pa.port.type} ↔ ${pb.port.type})` };
  const ka = pa.catalog.kind, kb = pb.catalog.kind;
  if (pa.port.type === 'wan') {
    const ends = [ka, kb];
    const uplinks = ends.filter((k) => k === 'wan').length;
    if (uplinks > 1) return { ok: false, reason: 'Deux arrivées opérateur ne se relient pas entre elles' };
    const other = ka === 'wan' ? kb : ka;
    if (!['router', 'firewall'].includes(other)) return { ok: false, reason: 'Le port WAN se relie à un routeur ou un pare-feu' };
  }
  if (portIsUsed(state, a.equipmentId, a.portId, ignoreCableId)) return { ok: false, reason: 'Port A déjà utilisé' };
  if (portIsUsed(state, b.equipmentId, b.portId, ignoreCableId)) return { ok: false, reason: 'Port B déjà utilisé' };
  const dup = state.cables.some((cab) => cab.id !== ignoreCableId &&
    ((cab.a.equipmentId === a.equipmentId && cab.a.portId === a.portId && cab.b.equipmentId === b.equipmentId && cab.b.portId === b.portId) ||
     (cab.a.equipmentId === b.equipmentId && cab.a.portId === b.portId && cab.b.equipmentId === a.equipmentId && cab.b.portId === a.portId)));
  if (dup) return { ok: false, reason: 'Câble déjà présent' };
  return { ok: true, type };
}

export function addCable(state, a, b) {
  const check = canConnectCable(state, a, b);
  if (!check.ok) return check;
  // Les références doivent être stockées proprement (sans champs parasites).
  const cab = {
    id: nextId(state, 'cab'), type: check.type,
    a: { equipmentId: a.equipmentId, portId: a.portId },
    b: { equipmentId: b.equipmentId, portId: b.portId },
    installedDay: currentDay(state)
  };
  state.cables.push(cab);
  state.xp += 2;
  return { ok: true, cable: cab };
}

export function removeCable(state, cableId) {
  const i = state.cables.findIndex((c) => c.id === cableId);
  if (i < 0) return { ok: false, reason: 'Câble introuvable' };
  state.cables.splice(i, 1);
  return { ok: true };
}

// ---------------------------------------------------------------- État initial
export function makeInitialDayAccum() {
  return { revenue: 0, opex: 0, energyCost: 0, capex: 0, repairs: 0 };
}

export function createInitialState() {
  const state = {
    version: SAVE_VERSION,
    company: 'NovaHost Datacenter',
    money: STARTING_MONEY,
    xp: 30,
    reputation: 8,
    totalHours: 8,
    day: 1,
    speed: 1,
    rooms: [], equipment: [], cables: [], clients: [], staff: [],
    batteryKwh: 1.2,
    fuelHours: RATES.generatorFuelHours,
    outage: { active: false, remainingHours: 0, totalHours: 0 },
    settings: { quality: 'high', labels: true, grid: true },
    stats: {
      totalRevenue: 0, totalOpex: 0, totalEnergyKwh: 0, capex: 0,
      repairs: 0, clientsServed: 0, clientsLost: 0, outages: 0, playSeconds: 0
    },
    dayAccum: makeInitialDayAccum(),
    history: [],
    nextIds: {},
    createdAt: new Date().toISOString(),
    lastSavedAt: null
  };

  // Salle de départ : petit local serveurs de 9 × 7 m centré sur l'origine.
  state.rooms.push({
    id: nextId(state, 'room'), name: 'Salle serveurs 1', type: 'server',
    x: 0, z: 0, w: 9, d: 7, tempC: 22, builtDay: 1
  });

  // Équipements de base : une baie 42U, deux serveurs 1U, brassage, switch, routeur, PDU.
  // L'emplacement des équipements montés est calculé à partir de la baie.
  function addRaw(catalogId, opts = {}) {
    const c = CATALOG_BY_ID[catalogId];
    const eq = {
      id: nextId(state, 'eq'), catalogId, roomId: opts.roomId || 'room_1',
      x: opts.x ?? 0, z: opts.z ?? 0, rot: opts.rot || 0,
      rackId: opts.rackId || null, slotU: opts.slotU || null,
      durability: 100, status: 'online', on: true, installedDay: 1, tempC: 22
    };
    state.equipment.push(eq);
    return eq;
  }
  const rack = addRaw('rack_42', { x: -2, z: -0.8, rot: 0 });
  const srv1 = addRaw('srv_1u', { rackId: rack.id, slotU: 1, roomId: rack.roomId });
  const patch = addRaw('patch_24', { rackId: rack.id, slotU: 3, roomId: rack.roomId });
  const sw = addRaw('sw_8', { rackId: rack.id, slotU: 5, roomId: rack.roomId });
  const rt = addRaw('rt_soho', { rackId: rack.id, slotU: 7, roomId: rack.roomId });
  const pdu = addRaw('pdu_1u', { rackId: rack.id, slotU: 9, roomId: rack.roomId });
  const srv2 = addRaw('srv_1u', { rackId: rack.id, slotU: 11, roomId: rack.roomId });
  addRaw('crac_8', { x: -3.5, z: 2.65, rot: 0 });
  addRaw('ups', { x: 3.45, z: -2.45, rot: 0 });
  const wan = addRaw('wan_uplink', { x: 3.45, z: 2.75, rot: 0 });
  addRaw('sensor_temp', { x: 3.8, z: 0.9, rot: 0 });
  for (const eq of state.equipment) if (eq.rackId) {
    eq.x = rack.x; eq.z = rack.z; eq.rot = rack.rot;
  }

  // Câblage de départ, entièrement fonctionnel :
  // serveur 1 → brassage (P1↔P2) → switch ; serveur 2 → brassage (P3↔P4) → switch ;
  // switch → routeur (LAN) ; routeur (WAN) → arrivée opérateur.
  const link = (aEq, aPort, bEq, bPort) => {
    const res = addCable(state, { equipmentId: aEq.id, portId: aPort }, { equipmentId: bEq.id, portId: bPort });
    if (!res.ok) console.warn('Câble initial refusé', res.reason);
  };
  link(srv1, 'rj45-1', patch, 'rj45-1');
  link(patch, 'rj45-2', sw, 'rj45-1');
  link(srv2, 'rj45-1', patch, 'rj45-3');
  link(patch, 'rj45-4', sw, 'rj45-2');
  link(sw, 'rj45-3', rt, 'rj45-1');
  link(rt, 'wan-1', wan, 'wan-1');
  state.xp = 30; // les câbles initiaux ne rapportent pas d'XP
  // Nettoyage des compteurs d'ID pour que les prochains ID restent cohérents.
  void pdu;

  // Premières offres de contrats (aucun client actif au départ).
  const rng = mulberry32(20261220);
  for (let i = 0; i < 3; i++) {
    const offer = generateOffer(state, rng);
    // Offres de départ équilibrées pour un nouvel hébergeur.
    if (i === 0) { offer.cap = 4; offer.bandwidthMbps = 80; offer.dailyRate = round2(offer.cap * offer.pricePerCap * REVENUE_SCALE); }
  }
  appendLedger(state, 'info', 'Bienvenue à la tête de NovaHost Datacenter. Développez votre infrastructure !');
  return state;
}

export function appendLedger(state, type, message) {
  if (!Array.isArray(state.ledger)) state.ledger = [];
  state.ledger.unshift({ id: `${Date.now()}_${Math.floor(Math.random() * 1e6)}`, day: currentDay(state), time: timeOfDay(state), type, message });
  if (state.ledger.length > 80) state.ledger.length = 80;
}

// --------------------------------------------------------------- Sauvegarde
export function serializeSave(state) {
  state.lastSavedAt = new Date().toISOString();
  return JSON.stringify({ version: SAVE_VERSION, app: 'datacenter-simulator-3d', savedAt: state.lastSavedAt, state });
}

export function normalizeState(raw) {
  const state = raw && raw.state ? raw.state : raw;
  if (!state || typeof state !== 'object' || !Array.isArray(state.rooms) || !state.rooms.length) {
    throw new Error('Sauvegarde invalide');
  }
  const base = {
    version: SAVE_VERSION, company: 'NovaHost Datacenter', money: 0, xp: 0, reputation: 0,
    totalHours: 8, day: 1, speed: 1, rooms: [], equipment: [], cables: [], clients: [], staff: [],
    batteryKwh: 0, fuelHours: RATES.generatorFuelHours,
    outage: { active: false, remainingHours: 0, totalHours: 0 },
    settings: { quality: 'high', labels: true, grid: true },
    stats: {
      totalRevenue: 0, totalOpex: 0, totalEnergyKwh: 0, capex: 0, repairs: 0,
      clientsServed: 0, clientsLost: 0, outages: 0, playSeconds: 0
    },
    dayAccum: { ...makeInitialDayAccum(), sfSum: 0, sfHours: 0 },
    history: [], ledger: [], nextIds: {}
  };
  const merged = { ...base, ...state };
  merged.settings = { ...base.settings, ...(state.settings || {}) };
  merged.outage = { ...base.outage, ...(state.outage || {}) };
  merged.stats = { ...base.stats, ...(state.stats || {}) };
  merged.dayAccum = { ...base.dayAccum, ...(state.dayAccum || {}) };
  merged.equipment = merged.equipment.map((eq) => ({
    durability: 100, status: 'online', on: true, rot: 0, rackId: null, slotU: null, tempC: 22, ...eq
  }));
  merged.clients = merged.clients.map((c) => ({ satisfaction: 85, ...c }));
  for (const eq of merged.equipment) {
    const c = CATALOG_BY_ID[eq.catalogId];
    if (!c) continue;
    if (eq.rackId) {
      const rack = merged.equipment.find((r) => r.id === eq.rackId);
      if (rack) { eq.x = rack.x; eq.z = rack.z; eq.rot = rack.rot; eq.roomId = rack.roomId; }
    }
  }
  // Garantit que les compteurs d'ID ne réutilisent pas un ID existant.
  const ensureCounter = (prefix, arr) => {
    let max = Number(merged.nextIds[prefix]) || 0;
    for (const item of arr) {
      const m = new RegExp(`^${prefix}_(\\d+)$`).exec(item.id || '');
      if (m) max = Math.max(max, Number(m[1]));
    }
    merged.nextIds[prefix] = max;
  };
  ensureCounter('room', merged.rooms); ensureCounter('eq', merged.equipment);
  ensureCounter('cab', merged.cables); ensureCounter('cli', merged.clients);
  ensureCounter('staff', merged.staff);
  merged.version = SAVE_VERSION;
  return merged;
}

export function parseSave(text) {
  const parsed = JSON.parse(text);
  return normalizeState(parsed);
}
