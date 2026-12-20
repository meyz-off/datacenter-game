// Moteur de simulation : électricité, refroidissement, réseau, économie, pannes.
// computeMetrics() est une fonction pure (aucune mutation) ; tick() avance le temps.
import {
  CATALOG_BY_ID, RATES, ROOM_TYPES, CLIENT_TIERS, GRID, getCatalogItem, levelFromXp, xpForLevel, repairCostFor
} from './catalog.js';
import {
  BASE_GRID_KW, RACK_BASE_CIRCUIT_KW, REVENUE_SCALE, clamp, round2, currentDay, timeOfDay,
  isEqOperational, generateOffer, appendLedger, mulberry32
} from './state.js';

const BRIDGE_KINDS = new Set(['switch', 'router', 'firewall']);
const SOURCE_KINDS = new Set(['grid', 'transformer']);

const keyOfPort = (eqId, portId) => `${eqId}::${portId}`;
const splitKey = (key) => {
  const i = key.indexOf('::');
  return [key.slice(0, i), key.slice(i + 2)];
};
export function portKey(eqId, portId) { return keyOfPort(eqId, portId); }

function matePatchPort(portId, ports) {
  const m = /-(\d+)$/.exec(portId);
  if (!m) return null;
  const n = Number(m[1]);
  const mate = n % 2 === 1 ? n + 1 : n - 1;
  const candidate = portId.replace(/-\d+$/, `-${mate}`);
  return ports.some((p) => p.id === candidate) ? candidate : null;
}

/**
 * Parcours du réseau depuis les arrivées opérateur (WAN).
 * Retourne l'ensemble des équipements joignables à Internet.
 */
export function traceInternet(state, operational) {
  const eqMap = new Map(state.equipment.map((e) => [e.id, e]));
  const cableAt = new Map();
  for (const cab of state.cables) {
    cableAt.set(keyOfPort(cab.a.equipmentId, cab.a.portId), keyOfPort(cab.b.equipmentId, cab.b.portId));
    cableAt.set(keyOfPort(cab.b.equipmentId, cab.b.portId), keyOfPort(cab.a.equipmentId, cab.a.portId));
  }
  const visited = new Set();
  const reached = new Set();
  const queue = [];
  for (const eq of state.equipment) {
    const c = CATALOG_BY_ID[eq.catalogId];
    if (!c || c.kind !== 'wan' || !operational.get(eq.id)) continue;
    for (const p of c.ports || []) queue.push(keyOfPort(eq.id, p.id));
  }
  while (queue.length) {
    const key = queue.shift();
    if (visited.has(key)) continue;
    visited.add(key);
    const [eid, pid] = splitKey(key);
    const eq = eqMap.get(eid);
    if (!eq) continue;
    const c = CATALOG_BY_ID[eq.catalogId];
    if (!c) continue;
    reached.add(eid);
    // Continuité interne : brassage (paires), équipements actifs de commutation.
    if (c.kind === 'patch') {
      const mate = matePatchPort(pid, c.ports || []);
      if (mate) queue.push(keyOfPort(eid, mate));
    } else if (BRIDGE_KINDS.has(c.kind)) {
      for (const p of c.ports || []) queue.push(keyOfPort(eid, p.id));
    }
    // Câble physique vers l'équipement distant.
    const remote = cableAt.get(key);
    if (remote) {
      const [rid] = splitKey(remote);
      if (operational.get(rid)) queue.push(remote);
    }
  }
  return reached;
}

export function computeMetrics(state) {
  const nowDay = currentDay(state);
  const activeClients = state.clients.filter((c) => c.status === 'active');
  const contractCap = activeClients.reduce((s, c) => s + (Number(c.cap) || 0), 0);
  const contractBw = activeClients.reduce((s, c) => s + (Number(c.bandwidthMbps) || 0), 0);

  const equipMetrics = {};
  const roomById = new Map(state.rooms.map((r) => [r.id, r]));
  const opBasic = new Map();
  for (const eq of state.equipment) opBasic.set(eq.id, isEqOperational(eq));

  // Facteurs de charge (avant puissance).
  const servers = state.equipment.filter((eq) => {
    const c = CATALOG_BY_ID[eq.catalogId];
    return c?.category === 'server' && opBasic.get(eq.id);
  });
  const nameplateCap = servers.reduce((s, eq) => s + (CATALOG_BY_ID[eq.catalogId].capacity || 0), 0);
  const clientActive = activeClients.length > 0;
  const serverUtil = clientActive
    ? clamp(0.35 + 0.65 * contractCap / Math.max(nameplateCap, 1), 0.35, 1)
    : 0.16;
  const coolingLoadFactor = clientActive ? clamp(0.58 + 0.32 * serverUtil, 0.5, 0.95) : 0.4;

  // 1. Puissance appelée.
  let nominalKw = 0;
  let demandKw = 0;
  for (const eq of state.equipment) {
    const c = CATALOG_BY_ID[eq.catalogId];
    if (!c) continue;
    let loadFactor = 1;
    let powerKw = 0;
    if (opBasic.get(eq.id)) {
      if (c.category === 'server') loadFactor = serverUtil;
      else if (c.category === 'cooling') loadFactor = coolingLoadFactor;
      powerKw = (c.powerKw || 0) * loadFactor;
      nominalKw += c.powerKw || 0;
      demandKw += powerKw;
    }
    equipMetrics[eq.id] = { loadFactor, demandPowerKw: powerKw, operational: opBasic.get(eq.id) };
  }

  // 2. Sources et répartition de l'énergie.
  const gridOnline = !state.outage?.active;
  let gridCapacityKw = BASE_GRID_KW;
  let genCapacityKw = 0;
  let upsCapacityKw = 0;
  let batteryMaxKwh = 0;
  for (const eq of state.equipment) {
    if (!opBasic.get(eq.id)) continue;
    const c = CATALOG_BY_ID[eq.catalogId];
    if (!c) continue;
    if (SOURCE_KINDS.has(c.kind)) gridCapacityKw += c.supplyKw || 0;
    else if (c.kind === 'generator') genCapacityKw += c.supplyKw || 0;
    else if (c.kind === 'ups') { upsCapacityKw += c.supplyKw || 0; batteryMaxKwh += c.batteryKwh || 0; }
    else if (c.kind === 'battery') batteryMaxKwh += c.batteryKwh || 0;
  }
  const genUsableKw = Number(state.fuelHours) > 0 ? genCapacityKw : 0;
  const batteryKwh = Math.max(0, Number(state.batteryKwh) || 0);
  let remaining = demandKw;
  const gridSupplyKw = gridOnline ? Math.min(remaining, gridCapacityKw) : 0;
  remaining -= gridSupplyKw;
  const genSupplyKw = Math.min(remaining, genUsableKw);
  remaining -= genSupplyKw;
  const batterySupplyKw = batteryKwh > 0 ? Math.min(remaining, upsCapacityKw) : 0;
  remaining -= batterySupplyKw;
  const availableKw = gridSupplyKw + genSupplyKw + batterySupplyKw;
  const powerFactor = demandKw > 0.0001 ? clamp(availableKw / demandKw, 0, 1) : 1;
  const batteryDrainKw = batterySupplyKw;
  const batteryAutonomyHours = batteryDrainKw > 0.0001 ? batteryKwh / batteryDrainKw : Infinity;
  const deficitKw = Math.max(0, demandKw - availableKw);

  // 3. Circuits des baies (PDU vs limite de base).
  const rackMetrics = {};
  for (const eq of state.equipment) {
    const c = CATALOG_BY_ID[eq.catalogId];
    if (!c || c.kind !== 'rack') continue;
    let drawKw = 0, pduCapKw = 0;
    for (const other of state.equipment) {
      if (other.rackId !== eq.id) continue;
      const oc = CATALOG_BY_ID[other.catalogId];
      const om = equipMetrics[other.id];
      if (!oc || !om) continue;
      drawKw += om.demandPowerKw || 0;
      if (oc.kind === 'pdu' && opBasic.get(other.id)) pduCapKw += oc.pduKw || 0;
    }
    const capKw = pduCapKw > 0 ? pduCapKw : RACK_BASE_CIRCUIT_KW;
    const circuitFactor = clamp(capKw / Math.max(drawKw, 0.04), 0.35, 1);
    rackMetrics[eq.id] = {
      rackId: eq.id, drawKw, capKw, circuitFactor, hasPdu: pduCapKw > 0,
      overloaded: drawKw > capKw + 0.001
    };
  }

  // 4. Refroidissement et température cible par salle.
  const roomMetrics = {};
  for (const room of state.rooms) {
    const area = room.w * room.d;
    roomMetrics[room.id] = {
      roomId: room.id, area, ambientHeatKw: 0.22 + area * 0.008,
      itHeatKw: 0, heatKw: 0, coolingKw: 0, ratio: 0, targetTempC: 22,
      deviceCount: 0, servers: 0, alerts: []
    };
  }
  for (const eq of state.equipment) {
    const c = CATALOG_BY_ID[eq.catalogId];
    const rm = roomMetrics[eq.roomId];
    const em = equipMetrics[eq.id];
    if (!c || !rm || !em) continue;
    if (c.category === 'rack' && em.operational) rm.deviceCount++;
    if (c.category === 'server' && em.operational) { rm.servers++; rm.deviceCount++; }
    if (!em.operational) continue;
    const activity = em.loadFactor;
    // Chaleur dissipée : puissance appelée × rendement thermique × puissance réellement délivrée.
    const heatKw = (c.powerKw || 0) * activity * (c.heatRatio ?? 1) * powerFactor;
    if (c.category === 'cooling') {
      rm.coolingKw += (c.coolingKw || 0) * (0.7 + 0.3 * (eq.durability ?? 100) / 100) * powerFactor;
    } else if (c.category !== 'rack') {
      rm.itHeatKw += heatKw;
    }
    rm.heatKw += heatKw;
  }
  for (const room of state.rooms) {
    const rm = roomMetrics[room.id];
    rm.heatKw += rm.ambientHeatKw;
    rm.ratio = rm.coolingKw / Math.max(rm.heatKw, 0.15);
    let target = 22 + 19 * (1 - clamp(rm.ratio, 0, 1));
    if (powerFactor < 0.85) target += (0.85 - powerFactor) * 8;
    rm.targetTempC = clamp(target, 10, 72);
    rm.tempC = clamp(Number(room.tempC) || 22, 5, 78);
    if (rm.tempC > 38) rm.alerts.push('Température critique');
    else if (rm.tempC > 30) rm.alerts.push('Température élevée');
    if (rm.ratio < 0.6) rm.alerts.push('Refroidissement insuffisant');
  }

  // 5. Équipements sous tension et joignabilité Internet.
  const operational = new Map();
  for (const eq of state.equipment) operational.set(eq.id, opBasic.get(eq.id) && powerFactor >= 0.5);
  const reached = traceInternet(state, operational);

  // 6. Performances, capacité en ligne, réseau.
  let onlineCapacityUnits = 0;
  let connectedServers = 0;
  const roomTemp = (roomId) => clamp(Number(roomById.get(roomId)?.tempC) || 22, 5, 78);
  for (const eq of state.equipment) {
    const c = CATALOG_BY_ID[eq.catalogId];
    const em = equipMetrics[eq.id];
    if (!c || !em) continue;
    const dura = clamp(Number(eq.durability ?? 100), 0, 100);
    const tempC = roomTemp(eq.roomId);
    const thermalFactor = clamp(1 - Math.max(0, tempC - 27) * 0.02, 0.3, 1);
    const duraFactor = 0.55 + 0.45 * dura / 100;
    const rackFactor = eq.rackId ? (rackMetrics[eq.rackId]?.circuitFactor ?? 1) : 1;
    const op = operational.get(eq.id);
    const perf = op ? clamp(powerFactor * thermalFactor * duraFactor * (c.category === 'server' ? rackFactor : 1), 0, 1) : 0;
    const selfHeat = c.category === 'server' ? 2 + (c.powerKw || 0) * em.loadFactor * 4 : 0;
    em.perf = perf;
    em.operational = op;
    em.connected = reached.has(eq.id);
    em.tempC = Math.round((tempC + selfHeat) * 10) / 10;
    em.thermalFactor = thermalFactor;
    em.rackFactor = rackFactor;
    if (c.category === 'server' && op && reached.has(eq.id)) {
      connectedServers++;
      onlineCapacityUnits += (c.capacity || 0) * perf;
    }
  }
  // Les baies ne sont pas des équipements « en ligne » au sens réseau.
  for (const eq of state.equipment) {
    const c = CATALOG_BY_ID[eq.catalogId];
    if (!c) continue;
    const em = equipMetrics[eq.id];
    if (c.kind === 'wan') em.connected = operational.get(eq.id) && reached.has(eq.id);
    else if (c.kind === 'rack') em.connected = false;
  }

  let uplinkBandwidthMbps = 0;
  let throughputMbps = 0;
  for (const eq of state.equipment) {
    if (!operational.get(eq.id) || !reached.has(eq.id)) continue;
    const c = CATALOG_BY_ID[eq.catalogId];
    if (!c) continue;
    if (c.kind === 'wan') uplinkBandwidthMbps += c.bandwidthMbps || 0;
    if (BRIDGE_KINDS.has(c.kind)) throughputMbps += (c.throughputMbps || 0) * (0.55 + 0.45 * (eq.durability ?? 100) / 100);
  }
  // Un équipement réseau sous-alimenté réduit proportionnellement le débit utile.
  throughputMbps *= powerFactor;
  const usableBandwidthMbps = Math.min(uplinkBandwidthMbps, throughputMbps);
  const capabilityRatio = contractCap > 0 ? clamp(onlineCapacityUnits / contractCap, 0, 1) : 1;
  const bandwidthRatio = contractBw > 0
    ? clamp(usableBandwidthMbps / contractBw, 0, 1)
    : 1;
  const serviceFactor = activeClients.length ? clamp(Math.min(capabilityRatio, bandwidthRatio), 0, 1) : 1;

  // 7. Finances.
  const area = state.rooms.reduce((s, r) => s + r.w * r.d, 0);
  const rentMonthly = RATES.rentBase + RATES.rentPerM2 * area + RATES.rentPerRoom * state.rooms.length;
  const staffMonthly = state.staff.reduce((s, m) => s + (Number(m.salary) || 0), 0);
  const transitMonthly = RATES.transitBase + RATES.transitPerMbps * contractBw;
  const rentDaily = rentMonthly / 30;
  const staffDaily = staffMonthly / 30;
  const transitDaily = transitMonthly / 30;
  const dailyRevenue = round2(activeClients.reduce((s, c) => s + (Number(c.dailyRate) || 0), 0));
  const suppliedKw = demandKw * powerFactor;
  const energyCostPerHour = suppliedKw * RATES.electricityPerKwh;
  const realizedDailyRevenue = dailyRevenue * serviceFactor;
  const dailyEnergyCost = energyCostPerHour * 24;
  const dailyOpex = rentDaily + staffDaily + transitDaily + dailyEnergyCost;
  const dailyProfit = realizedDailyRevenue - dailyOpex;
  const hourlyRevenue = realizedDailyRevenue / 24;
  const hourlyOpex = dailyOpex / 24;

  return {
    day: nowDay,
    power: {
      nominalKw, demandKw, gridOnline, gridCapacityKw, genCapacityKw, genUsableKw, upsCapacityKw,
      batteryMaxKwh, batteryKwh, gridSupplyKw, genSupplyKw, batterySupplyKw, availableKw, deficitKw,
      powerFactor, batteryDrainKw, batteryAutonomyHours, fuelHours: Number(state.fuelHours) || 0,
      outageActive: !!state.outage?.active, outageRemainingHours: state.outage?.remainingHours || 0
    },
    racks: rackMetrics,
    rooms: roomMetrics,
    equipment: equipMetrics,
    network: {
      connectedIds: reached, uplinkBandwidthMbps, throughputMbps, usableBandwidthMbps,
      contractBandwidthMbps: contractBw, contractCapacityUnits: contractCap,
      onlineCapacityUnits, connectedServers, capabilityRatio, bandwidthRatio, serviceFactor,
      activeClientCount: activeClients.length
    },
    finance: {
      rentDaily, staffDaily, transitDaily, dailyRevenue, realizedDailyRevenue, dailyEnergyCost,
      dailyOpex, dailyProfit, hourlyRevenue, hourlyOpex, energyCostPerHour,
      dailyCapabilityRevenue: dailyRevenue * capabilityRatio, dailyBandwidthRevenue: dailyRevenue * bandwidthRatio
    },
    level: levelFromXp(state.xp),
    xpNext: xpForLevel(levelFromXp(state.xp) + 1)
  };
}

// --------------------------------------------------------------- Progression
function failEquipment(state, eq, events, reason) {
  eq.status = 'failed';
  eq.durability = 0;
  const c = CATALOG_BY_ID[eq.catalogId];
  events.push({ type: 'failure', equipmentId: eq.id, name: c?.name || eq.catalogId, reason });
  appendLedger(state, 'danger', `Panne : ${c?.name || eq.catalogId} (${reason}).`);
}

function staffPickTarget(state) {
  const candidates = state.equipment.filter((eq) => {
    const kind = CATALOG_BY_ID[eq.catalogId]?.kind;
    if (kind === 'rack') return (eq.durability ?? 100) < 40;
    if (eq.status === 'failed') return true;
    return (eq.durability ?? 100) < 55;
  });
  if (!candidates.length) return null;
  candidates.sort((a, b) => {
    const af = a.status === 'failed' ? 0 : 1, bf = b.status === 'failed' ? 0 : 1;
    if (af !== bf) return af - bf;
    return (a.durability ?? 100) - (b.durability ?? 100);
  });
  return candidates[0];
}

const REPAIR_HOURS = 1.4;

export function settleDay(state, metrics, events, rng) {
  const closingDay = state.day;
  const nextDay = closingDay + 1;
  const active = state.clients.filter((c) => c.status === 'active');
  const accum = state.dayAccum || {};

  // Pénalités SLA basées sur la qualité moyenne de service de la journée.
  const avgSf = (accum.sfHours || 0) > 0 ? (accum.sfSum || 0) / accum.sfHours : 1;
  let penalty = 0;
  if (active.length && avgSf < 0.95) {
    const dailyRev = active.reduce((s, c) => s + c.dailyRate, 0);
    penalty = round2(dailyRev * (avgSf < 0.75 ? 0.25 : 0.12));
    state.money -= penalty;
    state.stats.opex = round2((state.stats.opex || 0) + penalty);
    state.dayAccum.opex = round2((state.dayAccum.opex || 0) + penalty);
    appendLedger(state, 'danger', `Pénalités SLA journée ${closingDay} : ${penalty.toFixed(2)} € (service moyen ${(avgSf * 100).toFixed(0)} %).`);
  }

  // Réputation.
  let happy = 0, unhappy = 0;
  for (const c of active) {
    if ((c.satisfaction ?? 85) >= 70) happy++;
    else if ((c.satisfaction ?? 85) < 45) unhappy++;
  }
  const repDelta = 0.05 + happy * 0.55 - unhappy * 0.75 - (avgSf < 0.7 && active.length ? 0.4 : 0);
  state.reputation = round2(clamp((state.reputation || 0) + repDelta, 0, 100));

  // Fin de contrats arrivés à échéance.
  const kept = [];
  for (const c of state.clients) {
    if (c.status === 'active' && c.endDay <= nextDay) {
      state.stats.clientsServed = (state.stats.clientsServed || 0) + 1;
      state.reputation = round2(clamp(state.reputation + 0.15, 0, 100));
      state.xp += 15;
      events.push({ type: 'contract_end', clientId: c.id, name: c.name });
      appendLedger(state, 'success', `Contrat terminé : ${c.name} (${c.serviceName ?? c.serviceId}).`);
      continue;
    }
    // Résiliation pour insatisfaction.
    if (c.status === 'active' && (c.satisfaction ?? 85) < 25 && closingDay - (c.startDay || closingDay) >= 1) {
      state.stats.clientsLost = (state.stats.clientsLost || 0) + 1;
      state.reputation = round2(clamp(state.reputation - 0.6, 0, 100));
      events.push({ type: 'client_churn', clientId: c.id, name: c.name });
      appendLedger(state, 'danger', `Client perdu : ${c.name} a résilié son contrat (insatisfaction).`);
      continue;
    }
    kept.push(c);
  }
  state.clients = kept;

  // Renouvellement des offres du marché.
  const targetOffers = Math.min(5, 3 + Math.floor((state.reputation || 0) / 25));
  state.clients = state.clients.filter((c) => c.status !== 'offer' || closingDay - (c.offeredDay || closingDay) < 2);
  let offers = state.clients.filter((c) => c.status === 'offer').length;
  while (offers < targetOffers) {
    generateOffer(state, rng);
    offers++;
  }

  // Historique quotidien.
  const revenue = round2(accum.revenue || 0);
  const opex = round2(accum.opex || 0);
  const capex = round2(accum.capex || 0);
  state.history.push({
    day: closingDay, revenue, opex, capex, energyCost: round2(accum.energyCost || 0),
    profit: round2(revenue - opex), net: round2(revenue - opex - capex),
    clients: active.length, money: round2(state.money), reputation: state.reputation,
    serviceFactor: round2(avgSf)
  });
  if (state.history.length > 90) state.history.splice(0, state.history.length - 90);

  appendLedger(state, 'day', `Journée ${closingDay} terminée : +${revenue.toFixed(2)} € de revenus, ${(opex + capex).toFixed(2)} € de coûts.`);
  events.push({ type: 'new_day', day: nextDay, summary: { revenue, opex, capex, penalty, happy, unhappy, repDelta } });

  state.day = nextDay;
  state.dayAccum = { revenue: 0, opex: 0, energyCost: 0, capex: 0, repairs: 0, sfSum: 0, sfHours: 0 };
}

/**
 * Avance la simulation de `dtHours` heures de jeu (découpage en sous-pas).
 * Mute `state` et retourne la liste des événements notables.
 */
export function tick(state, dtHours, rng = Math.random, events = []) {
  let remaining = Math.max(0, Number(dtHours) || 0);
  if (!state.dayAccum) state.dayAccum = { revenue: 0, opex: 0, energyCost: 0, capex: 0, repairs: 0, sfSum: 0, sfHours: 0 };
  if (typeof state.dayAccum.sfSum !== 'number') state.dayAccum.sfSum = 0;
  if (typeof state.dayAccum.sfHours !== 'number') state.dayAccum.sfHours = 0;
  if (!state.outage) state.outage = { active: false, remainingHours: 0, totalHours: 0 };
  while (remaining > 1e-9) {
    const dt = Math.min(0.2, remaining);
    remaining -= dt;
    tickOnce(state, dt, rng, events);
  }
  return events;
}

function tickOnce(state, dt, rng, events) {
  let m = computeMetrics(state);

  // 1. Évolution thermique des salles.
  for (const room of state.rooms) {
    const rm = m.rooms[room.id];
    if (!rm) continue;
    const k = 1 - Math.exp(-dt / 1.6);
    room.tempC = clamp((Number(room.tempC) || 22) + (rm.targetTempC - (Number(room.tempC) || 22)) * k, 5, 78);
  }

  // 2. Batteries, carburant, coupure.
  const p = m.power;
  const batteryMax = p.batteryMaxKwh;
  if (p.gridOnline) {
    // Recharge lente sur le réseau ; décharge si le groupe + réseau ne suffisent pas.
    const netChargeKw = p.batteryDrainKw > 0 ? -p.batteryDrainKw : (batteryMax * 0.25);
    state.batteryKwh = clamp((Number(state.batteryKwh) || 0) + netChargeKw * dt, 0, Math.max(batteryMax, 0));
  } else {
    state.batteryKwh = clamp((Number(state.batteryKwh) || 0) - p.batteryDrainKw * dt, 0, Math.max(batteryMax, 0));
  }
  if (p.genSupplyKw > 0.0001 && p.genCapacityKw > 0) {
    state.fuelHours = Math.max(0, (Number(state.fuelHours) || 0) - dt * (p.genSupplyKw / p.genCapacityKw));
    if (state.fuelHours <= 0 && (Number(state.fuelHours) || 0) > 0) {
      events.push({ type: 'fuel_empty' });
      appendLedger(state, 'danger', 'Réservoir du groupe électrogène vide !');
    }
  }
  if (state.outage.active) {
    state.outage.remainingHours -= dt;
    if (state.outage.remainingHours <= 0) {
      state.outage.active = false;
      state.outage.remainingHours = 0;
      events.push({ type: 'power_restored' });
      appendLedger(state, 'success', 'Alimentation secteur rétablie.');
    }
  }

  // 3. Métriques actualisées (températures, énergie).
  m = computeMetrics(state);

  // 4. Usure, surchauffe et pannes aléatoires.
  for (const eq of state.equipment) {
    if (eq.status === 'failed' || eq.on === false) continue;
    const c = CATALOG_BY_ID[eq.catalogId];
    const rm = m.rooms[eq.roomId];
    const em = m.equipment[eq.id];
    if (!c || !rm || !em) continue;
    if (c.kind === 'rack') continue;
    if (!em.operational) {
      // Hors tension : usure très faible, pas de stress thermique.
      continue;
    }
    const temp = rm.tempC;
    const heatStress = temp > 31 ? (temp - 31) * 0.03 : 0;
    const overload = (c.kind === 'pdu' || c.category === 'power') && p.powerFactor < 0.85 ? (0.85 - p.powerFactor) * 0.02 : 0;
    const baseWear = 0.008 + (c.category === 'server' ? 0.002 : 0);
    const wear = (baseWear + heatStress + overload) * dt;
    eq.durability = clamp((eq.durability ?? 100) - wear, 0, 100);
    // Défaillance aléatoire : rare à froid, fréquente en surchauffe.
    let failRate = 0.00018 + Math.max(0, temp - 34) * 0.0018;
    if ((eq.durability ?? 100) < 20) failRate += 0.004;
    if (rng() < failRate * dt) {
      failEquipment(state, eq, events, temp > 34 ? 'surchauffe' : 'défaillance matérielle');
      continue;
    }
    if (eq.durability <= 0) failEquipment(state, eq, events, temp > 31 ? 'usure accélérée par la chaleur' : 'usure');
  }

  // 5. Techniciens : diagnostic, intervention, réparation.
  for (const member of state.staff) {
    if (member.role !== 'technician') continue;
    let target = member.targetId ? state.equipment.find((eq) => eq.id === member.targetId) : null;
    const needs = target && (target.status === 'failed' || (target.durability ?? 100) < 55);
    if (!needs) {
      target = staffPickTarget(state);
      member.targetId = target ? target.id : null;
      member.progress = 0;
    }
    if (!target) continue;
    member.progress = clamp((member.progress || 0) + dt / REPAIR_HOURS, 0, 1);
    if (member.progress >= 1) {
      const cost = repairCostFor(target);
      if (state.money >= cost) {
        state.money -= cost;
        state.stats.opex = round2((state.stats.opex || 0) + cost);
        state.dayAccum.opex = round2((state.dayAccum.opex || 0) + cost);
        state.stats.repairs = (state.stats.repairs || 0) + 1;
        target.durability = 100;
        target.status = 'online';
        target.on = true;
        const tc = CATALOG_BY_ID[target.catalogId];
        events.push({ type: 'repaired', equipmentId: target.id, name: tc?.name || target.catalogId, by: member.name, cost });
        appendLedger(state, 'success', `${member.name} a réparé ${tc?.name || target.catalogId} (${cost.toFixed(2)} €).`);
        member.targetId = null;
        member.progress = 0;
      } else {
        member.progress = 1; // attend des fonds disponibles
      }
    }
  }

  // 6. Satisfaction des clients.
  const sf = m.network.serviceFactor;
  for (const c of state.clients) {
    if (c.status !== 'active') continue;
    const sla = Number(c.sla) || 0.95;
    const target = sf >= sla ? 100 : Math.max(0, (sf / Math.max(sla, 0.01)) * 70);
    let sat = Number(c.satisfaction ?? 85);
    sat += (target - sat) * Math.min(1, 0.3 * dt);
    if (sf < sla * 0.9) sat -= 2.5 * dt;
    c.satisfaction = clamp(round2(sat), 0, 100);
  }

  // 7. Revenus, charges et trésorerie (au prorata horaire).
  const energyCost = m.power.demandKw * m.power.powerFactor * RATES.electricityPerKwh * dt;
  const otherOpex = ((m.finance.rentDaily + m.finance.staffDaily + m.finance.transitDaily) / 24) * dt;
  const revenue = m.finance.hourlyRevenue * dt;
  state.money = round2(state.money + revenue - energyCost - otherOpex);
  state.stats.totalRevenue = round2((state.stats.totalRevenue || 0) + revenue);
  state.stats.totalOpex = round2((state.stats.totalOpex || 0) + energyCost + otherOpex);
  state.stats.totalEnergyKwh = round2((state.stats.totalEnergyKwh || 0) + m.power.demandKw * m.power.powerFactor * dt);
  state.xp += revenue * 0.08;
  if (m.network.activeClientCount > 0) {
    state.dayAccum.sfSum += sf * dt;
    state.dayAccum.sfHours += dt;
  }
  state.dayAccum.revenue = round2((state.dayAccum.revenue || 0) + revenue);
  state.dayAccum.opex = round2((state.dayAccum.opex || 0) + energyCost + otherOpex);
  state.dayAccum.energyCost = round2((state.dayAccum.energyCost || 0) + energyCost);

  // 8. Avance du temps et passage de journée.
  state.totalHours = round2((Number(state.totalHours) || 0) + dt);
  let dayGuard = 0;
  while (state.totalHours >= state.day * 24 && dayGuard++ < 4) {
    settleDay(state, computeMetrics(state), events, rng);
  }
}

const ALL_TIERS = CLIENT_TIERS;

/** Indique les paliers clients débloqués (utilisé par l'interface). */
export function unlockedTiers(state) {
  const level = levelFromXp(state.xp);
  return ALL_TIERS.map((t) => ({
    ...t, unlocked: state.reputation >= t.reputation && level >= t.level,
    needRep: Math.max(0, t.reputation - state.reputation), needLevel: Math.max(0, t.level - level)
  }));
}
