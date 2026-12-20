import test from 'node:test';
import assert from 'node:assert/strict';
import {
  RATES, CATALOG_BY_ID, computeMetrics, tick, settleDay,
  triggerOutage, refillGenerator, repairEquipment, hireTechnician,
  acceptOffer, placeEquipment, addCable, toggleEquipmentPower,
  repairCostFor, xpForLevel, REVENUE_SCALE
} from '../src/game/index.js';
import { freshState, findEq, addEmptyRoom, seededRng } from './helpers.js';

test('métriques initiales : énergie, froid, réseau et finance', () => {
  const state = freshState();
  const m = computeMetrics(state);
  assert.equal(m.day, 1);
  assert.ok(m.power.demandKw > 0.5);
  assert.ok(m.power.gridCapacityKw >= 14);
  assert.equal(m.power.powerFactor, 1);
  assert.equal(m.power.deficitKw, 0);
  assert.equal(m.power.batteryMaxKwh, 1.2);
  assert.ok(m.power.batteryKwh >= 0 && m.power.batteryKwh <= 1.2 + 1e-9);
  const room = state.rooms[0];
  const rm = m.rooms[room.id];
  assert.ok(rm);
  assert.ok(rm.coolingKw > rm.heatKw, 'le CRAC de départ couvre la chaleur');
  assert.ok(rm.ratio > 1);
  assert.ok(Math.abs(rm.targetTempC - 22) < 0.01);
  assert.equal(rm.alerts.length, 0);
  assert.equal(m.network.activeClientCount, 0);
  assert.equal(m.network.serviceFactor, 1);
  // Sans client actif, le régime de charge serveur est au repos.
  const srv = findEq(state, 'srv_1u');
  assert.ok(Math.abs(m.equipment[srv.id].loadFactor - 0.16) < 1e-9);
  assert.ok(m.equipment[srv.id].perf > 0.99);
  assert.equal(m.finance.dailyRevenue, 0);
  assert.ok(m.finance.dailyOpex > 0);
  assert.ok(m.finance.rentDaily > 0 && m.finance.rentDaily < 40);
  assert.equal(m.finance.hourlyRevenue, 0);
  assert.ok(Math.abs(m.finance.hourlyOpex - m.finance.dailyOpex / 24) < 1e-9);
  assert.ok(m.power.nominalKw > m.power.demandKw);
});

test('tick : le temps avance, revenus et charges s’accumulent au prorata', () => {
  const state = freshState();
  const offer = state.clients.find((c) => c.status === 'offer');
  assert.equal(acceptOffer(state, offer.id).ok, true);
  const m0 = computeMetrics(state);
  assert.ok(m0.finance.hourlyRevenue > 0);
  const money0 = state.money;
  const hours0 = state.totalHours;
  tick(state, 0.1, seededRng(1));
  assert.ok(Math.abs(state.totalHours - (hours0 + 0.1)) < 1e-6);
  const m1 = computeMetrics(state);
  assert.ok(m1.finance.hourlyRevenue > 0);
  // Le revenu horaire est bien celui du contrat × facteur de service (1 ici).
  assert.ok(Math.abs(m1.finance.hourlyRevenue - m1.finance.dailyRevenue / 24) < 1e-6);
  assert.ok(state.money > money0 - 1 && state.money < money0 + m1.finance.hourlyRevenue * 0.11);
  assert.ok(state.dayAccum.revenue > 0);
  assert.ok(state.stats.totalRevenue > 0);
  assert.ok(state.stats.totalEnergyKwh > 0);
  assert.ok(Math.abs(state.stats.totalEnergyKwh - state.dayAccum.energyCost / RATES.electricityPerKwh) < 0.2);
});

test('clôture de journée : historique, renouvellement des offres et bénéfice', () => {
  const state = freshState();
  // Contrat de départ forcé à 4 unités (première offre).
  const offer = state.clients.find((c) => c.status === 'offer');
  assert.equal(offer.cap, 4);
  assert.equal(acceptOffer(state, offer.id).ok, true);
  const money0 = state.money;
  const m0 = computeMetrics(state);
  assert.ok(m0.finance.dailyProfit > 0, 'le contrat de départ doit être rentable');
  tick(state, 24, seededRng(20261220));
  assert.equal(state.day, 2, '16 h plus tard la journée 1 est clôturée puis 8 h s’écoulent');
  assert.equal(state.history.length, 1);
  const h = state.history[0];
  assert.equal(h.day, 1);
  assert.ok(h.revenue > 0);
  assert.ok(h.opex > 0);
  assert.ok(Math.abs(h.profit - (h.revenue - h.opex)) < 0.02);
  assert.ok(h.profit > 0, `journée bénéficiaire attendue, obtenu ${h.profit}`);
  assert.ok(state.money > money0, 'la trésorerie progresse après une journée bénéficiaire');
  assert.ok(state.money - money0 >= h.profit - 15, 'trésorerie cohérente avec le résultat (aux variations près)');
  assert.equal(h.clients, 1);
  assert.ok(h.serviceFactor > 0.95);
  const offers = state.clients.filter((c) => c.status === 'offer');
  assert.ok(offers.length >= 3, 'de nouvelles offres sont proposées');
  const m1 = computeMetrics(state);
  assert.ok(m1.day >= 2);
  assert.ok(state.xp > 24, 'gain d’XP');
  assert.ok(state.reputation >= 8, 'réputation stable ou en hausse');
  assert.ok(state.dayAccum.revenue > 0, 'la journée 2 a déjà commencé');
  assert.equal(state.stats.clientsServed, 0);
  assert.ok(state.ledger.some((e) => e.type === 'day'));
});

test('coupure secteur sans secours : batteries vidées, service interrompu puis rétabli', () => {
  const state = freshState();
  const offer = state.clients.find((c) => c.status === 'offer');
  acceptOffer(state, offer.id);
  assert.equal(triggerOutage(state, 4).ok, true);
  assert.equal(triggerOutage(state, 4).ok, false, 'pas deux coupures simultanées');
  let m = computeMetrics(state);
  assert.equal(m.power.gridOnline, false);
  assert.ok(m.power.batterySupplyKw > 0);
  assert.equal(m.power.powerFactor, 1, 'au début la batterie couvre la charge');
  tick(state, 1.8, seededRng(5));
  m = computeMetrics(state);
  assert.equal(m.power.outageActive, true);
  assert.ok(state.batteryKwh <= 0.01, 'batterie vidée après ~1 h de coupure');
  assert.ok(m.power.powerFactor < 0.05, 'plus aucune alimentation disponible');
  assert.equal(m.equipment[findEq(state, 'srv_1u').id].operational, false);
  assert.equal(m.network.serviceFactor, 0);
  assert.equal(m.power.genSupplyKw, 0);
  const moneyDuring = state.money;
  tick(state, 3, seededRng(6)); // dépasse les 4 h de coupure
  m = computeMetrics(state);
  assert.equal(m.power.outageActive, false, 'le réseau est rétabli');
  assert.equal(m.power.gridOnline, true);
  assert.equal(m.power.powerFactor, 1);
  tick(state, 2, seededRng(7));
  assert.ok(state.batteryKwh > 0.2, 'les batteries se rechargent sur le réseau');
  assert.ok(state.money >= moneyDuring - 30, 'la trésorerie ne s’effondre pas indéfiniment');
});

test('groupe électrogène : prend le relais pendant une coupure et consomme du carburant', () => {
  const state = freshState({ money: 120000, level: 2 });
  acceptOffer(state, state.clients.find((c) => c.status === 'offer').id);
  const room = addEmptyRoom(state, 'power', 8, 7);
  const gen = placeEquipment(state, { catalogId: 'generator', roomId: room.id, x: room.x, z: room.z, rot: 0 });
  assert.equal(gen.ok, true);
  // Un générateur seul ne suffit pas s'il n'est pas raccordé ? Non : il alimente le site dès la coupure.
  const fuel0 = state.fuelHours;
  assert.equal(triggerOutage(state, 4).ok, true);
  tick(state, 2, seededRng(11));
  let m = computeMetrics(state);
  assert.equal(m.power.outageActive, true);
  assert.ok(m.power.genSupplyKw > 0, 'le générateur fournit la puissance');
  assert.equal(m.power.powerFactor, 1);
  assert.ok(state.fuelHours < fuel0, 'le carburant est consommé');
  const fuelDuring = state.fuelHours;
  const expectedBurn = 2 * (m.power.genSupplyKw / m.power.genCapacityKw);
  assert.ok(Math.abs((fuel0 - fuelDuring) - expectedBurn) < 0.02, `consommation proportionnelle à la charge (${(fuel0 - fuelDuring).toFixed(3)} h au lieu de ${expectedBurn.toFixed(3)} h)`);
  tick(state, 2.5, seededRng(12));
  m = computeMetrics(state);
  assert.equal(m.power.outageActive, false);
  assert.equal(m.power.gridOnline, true);
  assert.ok(m.power.genSupplyKw === 0, 'le générateur s’arrête au retour du réseau');
  const fuelAfterOutage = state.fuelHours;
  assert.ok(Math.abs((fuelDuring - fuelAfterOutage) - expectedBurn) < 0.03, 'consommation pendant les 2 dernières heures de coupure');
  tick(state, 1, seededRng(13));
  assert.ok(Math.abs(state.fuelHours - fuelAfterOutage) < 1e-9, 'plus de consommation hors coupure');

  // Ravitaillement partiel puis complet.
  const moneyBefore = state.money;
  state.fuelHours = 10;
  const refill = refillGenerator(state);
  assert.equal(refill.ok, true);
  assert.equal(state.fuelHours, RATES.generatorFuelHours);
  const expectedCost = Math.round(RATES.generatorRefillCost * ((RATES.generatorFuelHours - 10) / RATES.generatorFuelHours) * 100) / 100;
  assert.ok(Math.abs(refill.cost - expectedCost) < 0.011);
  assert.ok(state.money < moneyBefore, 'le carburant est payé');
  assert.equal(refillGenerator(state).ok, false, 'réservoir déjà plein');
  assert.equal(refillGenerator(createNoGenerator()).ok, false);
});

function createNoGenerator() {
  return freshState();
}

test('coupure secteur : pénalités SLA, satisfaction en baisse et réputation entamée', () => {
  const state = freshState();
  const offer = state.clients.find((c) => c.status === 'offer');
  acceptOffer(state, offer.id);
  triggerOutage(state, 24);
  tick(state, 24, seededRng(99)); // traverse la clôture du jour 1 (à 16 h)
  const h = state.history[0];
  assert.ok(h);
  assert.ok(h.serviceFactor < 0.2, 'qualité de service moyenne très dégradée');
  assert.ok(h.revenue < 10, 'quasiment aucun revenu réalisé');
  assert.ok(h.opex > 0);
  const client = state.clients.find((c) => c.status === 'active');
  if (client) assert.ok(client.satisfaction < 45, 'client mécontent');
  assert.ok(state.reputation < 8, 'la réputation baisse');
  assert.ok(state.ledger.some((e) => /Pénalités SLA/.test(e.message)), 'pénalité inscrite au journal');
});

test('surchauffe : l’arrêt du refroidissement fait monter la température et chuter les performances', () => {
  const state = freshState();
  const crac = findEq(state, 'crac_8');
  const room = state.rooms[0];
  toggleEquipmentPower(state, crac.id);
  const mOff = computeMetrics(state);
  assert.ok(mOff.rooms[room.id].ratio < 0.35);
  assert.ok(mOff.rooms[room.id].targetTempC > 34);
  tick(state, 12, seededRng(4242));
  const mHot = computeMetrics(state);
  const rm = mHot.rooms[room.id];
  assert.ok(rm.tempC > 36, `salle surchauffée attendue, obtenu ${rm.tempC.toFixed(1)} °C`);
  assert.ok(rm.alerts.includes('Refroidissement insuffisant'));
  assert.ok(rm.alerts.includes('Température critique'));
  const sensor = findEq(state, 'sensor_temp');
  assert.ok(mHot.equipment[sensor.id].thermalFactor < 0.8, 'rendement thermique réduit');
  assert.ok(mHot.equipment[sensor.id].tempC > 38);
  // Remise en route du CRAC : la salle redevient tempérée.
  toggleEquipmentPower(state, crac.id);
  const mOn = computeMetrics(state);
  assert.ok(mOn.rooms[room.id].ratio > 1);
  tick(state, 10, seededRng(4243));
  const mCool = computeMetrics(state);
  assert.ok(mCool.rooms[room.id].tempC < 27, `retour au frais attendu, obtenu ${mCool.rooms[room.id].tempC.toFixed(1)} °C`);
  assert.ok(mCool.rooms[room.id].targetTempC < 23);
  assert.ok(mCool.equipment[sensor.id].thermalFactor > 0.99);
});

test('circuit de baie : surcharge sans PDU puis résolution par ajout d’un PDU', () => {
  const state = freshState({ money: 400000, level: 3, noOffers: true });
  state.clients.push({
    id: 'cli_test_sla', status: 'active', name: 'Test SLA', tierId: 'smb', tierName: 'PME',
    serviceId: 'vps', serviceName: 'VPS', cap: 300, bandwidthMbps: 120, dailyRate: 200,
    durationDays: 10, startDay: 1, endDay: 11, sla: 0.95, satisfaction: 90
  });
  const room = addEmptyRoom(state, 'server', 10, 8);
  const rack = placeEquipment(state, { catalogId: 'rack_42', roomId: room.id, x: room.x, z: room.z, rot: 0 });
  assert.equal(rack.ok, true);
  const servers = [];
  for (let i = 0; i < 8; i++) {
    const s = placeEquipment(state, { catalogId: 'srv_4u', rackId: rack.equipment.id });
    assert.equal(s.ok, true, `serveur 4U ${i + 1} monté`);
    servers.push(s.equipment);
  }
  let m = computeMetrics(state);
  const rm = m.racks[rack.equipment.id];
  assert.equal(rm.hasPdu, false);
  assert.equal(rm.capKw, 3.2);
  assert.ok(rm.drawKw > rm.capKw, `surcharge attendue (${rm.drawKw.toFixed(2)} kW > ${rm.capKw})`);
  assert.equal(rm.overloaded, true);
  assert.ok(rm.circuitFactor < 0.95);
  assert.ok(m.equipment[servers[0].id].rackFactor < 0.95, 'les serveurs de la baie sont bridés');
  const cappedPerf = m.equipment[servers[0].id].perf;
  // Ajout d'un PDU 1U : le circuit passe à 7,4 kW, la baie n'est plus en surcharge.
  const pdu = placeEquipment(state, { catalogId: 'pdu_1u', rackId: rack.equipment.id });
  assert.equal(pdu.ok, true);
  m = computeMetrics(state);
  const rm2 = m.racks[rack.equipment.id];
  assert.equal(rm2.hasPdu, true);
  assert.ok(Math.abs(rm2.capKw - 7.4) < 1e-9);
  assert.equal(rm2.overloaded, false, 'le PDU 7,4 kW couvre la charge');
  assert.equal(rm2.circuitFactor, 1);
  assert.ok(m.equipment[servers[0].id].perf > cappedPerf);
  assert.equal(m.equipment[servers[0].id].rackFactor, 1);
});

test('réparation manuelle : coût débité, équipement restauré, refus si sain ou sans fonds', () => {
  const state = freshState();
  const srv = findEq(state, 'srv_1u');
  assert.equal(repairEquipment(state, srv.id).ok, false, 'un équipement sain n’a pas à être réparé');
  srv.status = 'failed';
  srv.durability = 0;
  const cost = repairCostFor(srv);
  const before = state.money;
  const res = repairEquipment(state, srv.id);
  assert.equal(res.ok, true);
  assert.ok(Math.abs(res.cost - cost) <= 0.01);
  assert.ok(Math.abs(state.money - (before - cost)) < 0.011);
  assert.equal(srv.durability, 100);
  assert.equal(srv.status, 'online');
  assert.equal(state.stats.repairs, 1);
  assert.equal(repairEquipment(state, 'eq_inconnu').ok, false);
  // Sans argent, la réparation est refusée.
  srv.status = 'failed'; srv.durability = 0; state.money = 0;
  const poor = repairEquipment(state, srv.id);
  assert.equal(poor.ok, false);
  assert.match(poor.reason, /Fonds insuffisants/);
});

test('technicien : recrutement, intervention automatique et réparation', () => {
  const state = freshState();
  const hire = hireTechnician(state);
  assert.equal(hire.ok, true);
  assert.equal(state.staff.length, 1);
  assert.equal(state.staff[0].role, 'technician');
  assert.equal(state.staff[0].salary, 1900);
  assert.ok(state.money <= 28000 - RATES.hireCost);
  assert.equal(hireTechnician(createPoorState()).ok, false);
  const srv = findEq(state, 'srv_1u');
  srv.status = 'failed';
  srv.durability = 0;
  const events = [];
  const moneyBefore = state.money;
  tick(state, 1.9, seededRng(31), events);
  assert.equal(srv.status, 'online', 'le technicien répare sous 1,4 h de jeu');
  assert.ok(srv.durability >= 99, 'équipement remis à neuf (usure résiduelle minime)');
  assert.equal(state.stats.repairs, 1);
  assert.ok(events.some((e) => e.type === 'repaired' && e.equipmentId === srv.id));
  assert.ok(state.money < moneyBefore - repairCostFor(srv) * 0.3, 'les charges et la réparation pèsent sur la trésorerie');
  assert.equal(state.staff[0].targetId, null);
});

function createPoorState() {
  const s = freshState();
  s.money = 10;
  return s;
}

test('équilibrage : rendement horaire, vitesse de jeu et échelle de revenus', () => {
  // 1 seconde réelle à vitesse ×1 = 0,1 h de jeu (6 minutes), soit 4 minutes pour 24 h.
  const state = freshState();
  const offer = state.clients.find((c) => c.status === 'offer');
  acceptOffer(state, offer.id);
  const m = computeMetrics(state);
  const expectedDaily = offer.cap * offer.pricePerCap * REVENUE_SCALE;
  assert.ok(Math.abs(offer.dailyRate - Math.round(expectedDaily * 100) / 100) < 0.011);
  assert.ok(Math.abs(m.finance.dailyRevenue - offer.dailyRate) < 0.01);
  // Les charges énergétiques restent minoritaires face au loyer pour le petit local de départ.
  assert.ok(m.finance.dailyEnergyCost < m.finance.rentDaily);
  assert.ok(m.finance.dailyEnergyCost > 2);
  // Une offre de départ seule couvre les charges quotidiennes.
  assert.ok(m.finance.dailyRevenue > m.finance.dailyOpex);
});
