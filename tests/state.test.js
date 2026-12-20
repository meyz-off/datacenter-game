import test from 'node:test';
import assert from 'node:assert/strict';
import {
  STARTING_MONEY, SAVE_VERSION, RATES, CATALOG_BY_ID,
  createInitialState, currentDay, generateOffer, acceptOffer, declineOffer,
  buildRoom, resizeRoom, removeRoom, roomCost,
  canPlaceEquipment, placeEquipment, rotateEquipment, moveEquipment, removeEquipment,
  toggleEquipmentPower, occupancyOfRack, findFreeSlot,
  addCable, removeCable, canConnectCable, portIsUsed, findPort,
  computeMetrics, appendLedger
} from '../src/game/index.js';
import { freshState, findEq, addEmptyRoom, seededRng } from './helpers.js';

test('état initial : salle, parc câblé et offres de départ cohérents', () => {
  const state = createInitialState();
  assert.equal(state.version, SAVE_VERSION);
  assert.equal(state.money, STARTING_MONEY);
  assert.equal(state.rooms.length, 1);
  assert.equal(state.rooms[0].w, 9);
  assert.equal(state.rooms[0].d, 7);
  assert.equal(state.equipment.length, 11);
  const ids = new Set(state.equipment.map((e) => e.id));
  assert.equal(ids.size, state.equipment.length, 'identifiants d’équipement uniques');
  const rack = findEq(state, 'rack_42');
  assert.ok(rack);
  const children = state.equipment.filter((e) => e.rackId === rack.id);
  assert.equal(children.length, 6);
  assert.equal(occupancyOfRack(state, rack.id).size, 6);
  for (const child of children) {
    assert.equal(child.roomId, rack.roomId);
    assert.ok(child.slotU >= 1 && child.slotU <= 42 - (CATALOG_BY_ID[child.catalogId].u || 1) + 1);
  }
  // Aucun chevauchement de ports entre les 6 câbles initiaux.
  assert.equal(state.cables.length, 6);
  const used = new Set();
  for (const cab of state.cables) {
    for (const ref of [cab.a, cab.b]) {
      const p = findPort(state, ref);
      assert.ok(p, `port introuvable pour ${cab.id}`);
      const key = `${ref.equipmentId}:${ref.portId}`;
      assert.ok(!used.has(key), `port utilisé deux fois : ${key}`);
      used.add(key);
    }
  }
  const offers = state.clients.filter((c) => c.status === 'offer');
  assert.equal(offers.length, 3);
  assert.equal(state.staff.length, 0);
  assert.ok(state.ledger.length >= 1);
  // Les métriques de départ sont saines.
  const m = computeMetrics(state);
  assert.equal(m.network.connectedServers, 2);
  assert.ok(m.network.onlineCapacityUnits > 23.9 && m.network.onlineCapacityUnits <= 24);
  assert.equal(m.network.usableBandwidthMbps, 1000);
  assert.equal(m.power.powerFactor, 1);
  assert.ok(m.power.demandKw > 0.5 && m.power.demandKw < 4);
  assert.equal(m.network.serviceFactor, 1);
});

test('clients : acceptation, refus et génération d’offres', () => {
  const state = freshState();
  const offer = state.clients.find((c) => c.status === 'offer');
  const xpBefore = state.xp;
  const res = acceptOffer(state, offer.id);
  assert.equal(res.ok, true);
  assert.equal(offer.status, 'active');
  assert.equal(offer.startDay, currentDay(state));
  assert.equal(offer.endDay, offer.startDay + offer.durationDays);
  assert.equal(state.xp, xpBefore + 25);
  assert.equal(acceptOffer(state, offer.id).ok, false, 'on ne peut pas accepter deux fois');
  assert.equal(acceptOffer(state, 'cli_inconnu').ok, false);
  const other = state.clients.find((c) => c.status === 'offer');
  const count = state.clients.length;
  assert.equal(declineOffer(state, other.id).ok, true);
  assert.equal(state.clients.length, count - 1);
  assert.equal(declineOffer(state, other.id).ok, false);
  const before = state.clients.length;
  const gen = generateOffer(state, seededRng(7));
  assert.ok(gen.id && gen.status === 'offer' && gen.dailyRate > 0);
  assert.equal(state.clients.length, before + 1);
});

test('salles : construction, redimensionnement, démolition', () => {
  const state = freshState({ money: 5000 });
  const tooBig = buildRoom(state, { type: 'server', w: 20, d: 5 });
  assert.equal(tooBig.ok, false);
  const poor = buildRoom(state, { type: 'server', w: 6, d: 5 });
  assert.equal(poor.ok, false, 'fonds insuffisants pour 6×5 à 430 €/m²');
  assert.match(poor.reason, /Fonds insuffisants/);
  assert.equal(roomCost('server', 6, 5), 430 * 30);

  state.money = 60000;
  const built = buildRoom(state, { type: 'power', w: 6, d: 5, name: 'Local HT' });
  assert.equal(built.ok, true);
  assert.equal(built.cost, 360 * 30);
  assert.equal(state.rooms.length, 2);
  assert.equal(built.room.name, 'Local HT');
  assert.equal(state.money, 60000 - 10800);
  assert.ok(state.stats.capex >= 10800);
  const [a, b] = state.rooms;
  const overlap = Math.abs(a.x - b.x) < (a.w + b.w) / 2 - 0.01 && Math.abs(a.z - b.z) < (a.d + b.d) / 2 - 0.01;
  assert.equal(overlap, false, 'les salles ne se chevauchent pas');

  const beforeShrink = state.money;
  const shrunk = resizeRoom(state, built.room.id, 4, 4);
  assert.equal(shrunk.ok, true);
  assert.equal(built.room.w, 4);
  assert.equal(built.room.d, 4);
  const costDelta = roomCost('power', 4, 4) - roomCost('power', 6, 5);
  assert.ok(costDelta < 0);
  assert.ok(state.money > beforeShrink, 'la réduction rembourse une partie');
  assert.equal(shrunk.cost, Math.round(costDelta * RATES.sellRefund));
  assert.equal(resizeRoom(state, built.room.id, 4, 4).ok, false);
  assert.equal(resizeRoom(state, state.rooms[0].id, 3, 5).ok, false);
  const blocked = resizeRoom(state, state.rooms[0].id, 5, 5);
  assert.equal(blocked.ok, false, 'les équipements du local d’origine bloquent la réduction');
  assert.match(blocked.reason, /équipements/);

  assert.equal(removeRoom(state, state.rooms[0].id).ok, false, 'salle occupée');
  const moneyBeforeRemove = state.money;
  const removed = removeRoom(state, built.room.id);
  assert.equal(removed.ok, true);
  assert.equal(removed.refund, Math.round(roomCost('power', 4, 4) * RATES.sellRefund));
  assert.equal(state.money, moneyBeforeRemove + removed.refund);
  assert.equal(state.rooms.length, 1);
  assert.equal(removeRoom(state, state.rooms[0].id).ok, false, 'dernière salle protégée');
});

test('placement en baie : U libres, capacité, fonds et démontage', () => {
  const state = freshState();
  const rack = findEq(state, 'rack_42');
  const check = canPlaceEquipment(state, { catalogId: 'srv_2u', rackId: rack.id });
  assert.equal(check.ok, true);
  assert.equal(check.rackId, rack.id);
  assert.equal(check.slotU, 12);
  const before = state.money;
  const res = placeEquipment(state, { catalogId: 'srv_2u', rackId: rack.id });
  assert.equal(res.ok, true);
  assert.equal(res.equipment.rackId, rack.id);
  assert.equal(res.equipment.slotU, 12);
  assert.equal(res.equipment.roomId, rack.roomId);
  assert.equal(state.money, before - CATALOG_BY_ID.srv_2u.price);
  assert.equal(occupancyOfRack(state, rack.id).size, 8);

  state.money = 10;
  const poor = placeEquipment(state, { catalogId: 'srv_1u', rackId: rack.id });
  assert.equal(poor.ok, false);
  assert.match(poor.reason, /Fonds insuffisants/);

  // Baie 22U : exactement 22 serveurs 1U, le 23e est refusé.
  const rich = freshState({ money: 200000 });
  const room = addEmptyRoom(rich, 'server', 8, 7);
  const smallRack = placeEquipment(rich, { catalogId: 'rack_22', roomId: room.id, x: room.x, z: room.z, rot: 0 });
  assert.equal(smallRack.ok, true);
  for (let i = 0; i < 22; i++) {
    const r = placeEquipment(rich, { catalogId: 'srv_1u', rackId: smallRack.equipment.id });
    assert.equal(r.ok, true, `serveur ${i + 1} devrait tenir`);
  }
  assert.equal(occupancyOfRack(rich, smallRack.equipment.id).size, 22);
  assert.equal(findFreeSlot(rich, smallRack.equipment, 1), null);
  const full = placeEquipment(rich, { catalogId: 'srv_1u', rackId: smallRack.equipment.id });
  assert.equal(full.ok, false);
  assert.match(full.reason, /pleine|libre/);

  // Démontage d'une baie : remboursement 40 % et démontage des enfants + câbles liés.
  const start = createInitialState();
  const rack42 = findEq(start, 'rack_42');
  const children = start.equipment.filter((e) => e.rackId === rack42.id);
  const expectedRefund = [rack42, ...children].reduce((s, e) => s + Math.round(CATALOG_BY_ID[e.catalogId].price * RATES.sellRefund), 0);
  const moneyBefore = start.money;
  const removed = removeEquipment(start, rack42.id, true);
  assert.equal(removed.ok, true);
  assert.equal(removed.removedIds.length, 1 + children.length);
  assert.equal(removed.removedCables, 6);
  assert.equal(removed.refund, expectedRefund);
  assert.equal(start.money, moneyBefore + expectedRefund);
  assert.equal(start.equipment.some((e) => e.rackId === rack42.id), false);
  assert.ok(findEq(start, 'wan_uplink'), 'l’arrivée opérateur n’est pas emportée');
  assert.equal(start.cables.length, 0);
  assert.equal(removeEquipment(start, 'eq_inconnu').ok, false);
});

test('placement au sol : limites de salle, collisions, rotation et déplacement', () => {
  const state = freshState({ money: 80000 });
  const room = addEmptyRoom(state, 'server', 8, 7);
  const placed = placeEquipment(state, { catalogId: 'srv_tower', roomId: room.id, x: room.x, z: room.z, rot: 0 });
  assert.equal(placed.ok, true);
  const tower = placed.equipment;
  assert.equal(tower.rackId, null);
  const again = placeEquipment(state, { catalogId: 'srv_tower', roomId: room.id, x: room.x, z: room.z, rot: 0 });
  assert.equal(again.ok, false);
  assert.match(again.reason, /occupé/);
  const outside = placeEquipment(state, { catalogId: 'srv_tower', roomId: room.id, x: room.x + room.w, z: room.z, rot: 0 });
  assert.equal(outside.ok, false);
  assert.match(outside.reason, /limites/);
  assert.equal(placeEquipment(state, { catalogId: 'srv_tower', roomId: 'room_inconnue', x: 0, z: 0 }).ok, false);

  // Rotation puis déplacement.
  const rot = rotateEquipment(state, tower.id, 1);
  assert.equal(rot.ok, true);
  assert.equal(tower.rot, 90);
  assert.equal(rotateEquipment(state, tower.id, 3).ok, true);
  assert.equal(tower.rot, 0);
  const moved = moveEquipment(state, tower.id, room.x + 2, room.z);
  assert.equal(moved.ok, true);
  assert.equal(tower.x, room.x + 2);
  const collide = moveEquipment(state, tower.id, room.x + 2, room.z);
  assert.equal(collide.ok, true, 'se déplacer sur sa propre position reste autorisé');
  const other = placeEquipment(state, { catalogId: 'srv_tower', roomId: room.id, x: room.x - 2, z: room.z, rot: 0 });
  assert.equal(other.ok, true);
  assert.equal(moveEquipment(state, tower.id, room.x - 2, room.z).ok, false);
  assert.equal(moveEquipment(state, tower.id, room.x + 50, room.z).ok, false);

  // Un équipement monté pivote avec sa baie, pas seul.
  const rack = findEq(createInitialState(), 'rack_42');
  const mounted = freshState();
  const rackEq = findEq(mounted, 'rack_42');
  assert.ok(rack && rackEq);
  const child = mounted.equipment.find((e) => e.rackId === rackEq.id);
  assert.deepEqual(rotateEquipment(mounted, child.id).ok, true);
  assert.equal(rackEq.rot, 90);
  assert.equal(child.rot, 90);
});

test('alimentation : mise hors/sous tension et refus sur panne', () => {
  const state = createInitialState();
  const srv = findEq(state, 'srv_1u');
  assert.equal(toggleEquipmentPower(state, srv.id).ok, true);
  assert.equal(srv.on, false);
  assert.equal(toggleEquipmentPower(state, srv.id).ok, true);
  assert.equal(srv.on, true);
  srv.status = 'failed';
  const res = toggleEquipmentPower(state, srv.id);
  assert.equal(res.ok, false);
  assert.equal(toggleEquipmentPower(state, 'eq_inconnu').ok, false);
});

test('câblage : compatibilité, ports occupés, fibre, WAN et suppression', () => {
  const state = freshState({ level: 3 });
  const rack = findEq(state, 'rack_42');
  const sw = findEq(state, 'sw_8');
  const rt = findEq(state, 'rt_soho');
  const patch = findEq(state, 'patch_24');
  const wan = findEq(state, 'wan_uplink');

  // Port déjà utilisé.
  assert.equal(portIsUsed(state, sw.id, 'rj45-1'), true);
  const busy = addCable(state, { equipmentId: sw.id, portId: 'rj45-1' }, { equipmentId: rt.id, portId: 'rj45-2' });
  assert.equal(busy.ok, false);
  assert.match(busy.reason, /déjà utilisé/);

  // Ethernet valide sw → routeur, puis suppression.
  const cableCount = state.cables.length;
  const ok = addCable(state, { equipmentId: sw.id, portId: 'rj45-4' }, { equipmentId: rt.id, portId: 'rj45-2' });
  assert.equal(ok.ok, true);
  assert.equal(ok.cable.type, 'ethernet');
  assert.equal(state.cables.length, cableCount + 1);
  assert.equal(portIsUsed(state, sw.id, 'rj45-4'), true);
  assert.equal(removeCable(state, ok.cable.id).ok, true);
  assert.equal(portIsUsed(state, sw.id, 'rj45-4'), false);
  assert.equal(removeCable(state, ok.cable.id).ok, false);

  // Auto-connexion interdite, types incompatibles refusés.
  const self = addCable(state, { equipmentId: patch.id, portId: 'rj45-5' }, { equipmentId: patch.id, portId: 'rj45-6' });
  assert.equal(self.ok, false);
  assert.match(self.reason, /lui-même/);

  // Switch cœur (SFP) : RJ45 ↔ SFP refusé, SFP ↔ SFP accepté en fibre.
  const core = placeEquipment(state, { catalogId: 'sw_core', rackId: rack.id });
  assert.equal(core.ok, true);
  const srv2 = placeEquipment(state, { catalogId: 'srv_2u', rackId: rack.id });
  assert.equal(srv2.ok, true);
  const mismatch = addCable(state, { equipmentId: core.equipment.id, portId: 'sfp-1' }, { equipmentId: patch.id, portId: 'rj45-5' });
  assert.equal(mismatch.ok, false);
  assert.match(mismatch.reason, /incompatibles/);
  const fiber = addCable(state, { equipmentId: core.equipment.id, portId: 'sfp-1' }, { equipmentId: srv2.equipment.id, portId: 'sfp-1' });
  assert.equal(fiber.ok, true);
  assert.equal(fiber.cable.type, 'fiber');

  // Règles WAN : arrivée opérateur uniquement vers routeur ou pare-feu, jamais deux arrivées.
  const wan2 = placeEquipment(state, { catalogId: 'wan_uplink', roomId: state.rooms[0].id, x: 0.5, z: 2.5, rot: 0 });
  assert.equal(wan2.ok, true);
  assert.equal(findPort(state, { equipmentId: wan2.equipment.id, portId: 'wan-1' }).port.type, 'wan');
  const wanToWan = canConnectCable(state, { equipmentId: wan.id, portId: 'wan-1' }, { equipmentId: wan2.equipment.id, portId: 'wan-1' });
  assert.equal(wanToWan.ok, false);
  const srv = findEq(state, 'srv_1u');
  const wanToServer = canConnectCable(state, { equipmentId: wan2.equipment.id, portId: 'wan-1' }, { equipmentId: srv.id, portId: 'rj45-2' });
  assert.equal(wanToServer.ok, false);
  assert.match(wanToServer.reason, /incompatibles|WAN/);
  // Un port WAN libre d'un routeur peut recevoir une nouvelle arrivée ? Le routeur n'a qu'un port WAN (déjà pris) :
  // on vérifie plutôt la règle de compatibilité de type avant occupation avec un pare-feu.
  const fw = placeEquipment(state, { catalogId: 'fw_edge', rackId: rack.id });
  assert.equal(fw.ok, true);
  const wanToFw = canConnectCable(state, { equipmentId: wan2.equipment.id, portId: 'wan-1' }, { equipmentId: fw.equipment.id, portId: 'wan-1' });
  assert.equal(wanToFw.ok, true);
  assert.equal(wanToFw.type, 'wan');
});

test('câblage : un nouveau serveur relié au brassage et au switch devient joignable', () => {
  const state = freshState();
  const rack = findEq(state, 'rack_42');
  const before = computeMetrics(state);
  const srv = placeEquipment(state, { catalogId: 'srv_1u', rackId: rack.id });
  assert.equal(srv.ok, true);
  let m = computeMetrics(state);
  assert.equal(m.equipment[srv.equipment.id].connected, false, 'sans câble, le serveur n’est pas joignable');
  assert.equal(m.network.connectedServers, 2);
  // Serveur → brassage (rj45-5) puis brassage (rj45-6) → switch (rj45-4).
  assert.equal(addCable(state, { equipmentId: srv.equipment.id, portId: 'rj45-1' }, { equipmentId: findEq(state, 'patch_24').id, portId: 'rj45-5' }).ok, true);
  assert.equal(addCable(state, { equipmentId: findEq(state, 'patch_24').id, portId: 'rj45-6' }, { equipmentId: findEq(state, 'sw_8').id, portId: 'rj45-4' }).ok, true);
  m = computeMetrics(state);
  assert.equal(m.equipment[srv.equipment.id].connected, true);
  assert.equal(m.network.connectedServers, 3);
  assert.ok(m.network.onlineCapacityUnits > before.network.onlineCapacityUnits + 10);

  // Couper le switch déconnecte les serveurs.
  toggleEquipmentPower(state, findEq(state, 'sw_8').id);
  m = computeMetrics(state);
  assert.equal(m.equipment[srv.equipment.id].connected, false);
  assert.equal(m.network.connectedServers, 0);
});

test('journal : entrées bornées et horodatées', () => {
  const state = createInitialState();
  for (let i = 0; i < 120; i++) appendLedger(state, 'info', `Message ${i}`);
  assert.ok(state.ledger.length <= 80);
  assert.equal(state.ledger[0].message, 'Message 119');
  assert.ok(state.ledger[0].day >= 1);
  assert.match(state.ledger[0].time, /^\d{2}:\d{2}$/);
});
