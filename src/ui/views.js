// Vues HTML de l'interface (chaînes pures, sans accès DOM).
// Chaque bouton porte un data-action traité par src/main.js : aucun bouton décoratif.
import {
  CATALOG, CATALOG_BY_ID, CATEGORIES, ROOM_TYPES, GRID, RATES, CLIENT_TIERS, STAFF_ROLES,
  levelFromXp, xpForLevel, repairCostFor, roomCost, occupancyOfRack, canConnectCable,
  portIsUsed, findPort, getEquipment, unlockedTiers, SERVICES
} from '../game/index.js';
import * as F from './format.js';

const esc = F.escapeHtml;

export const TABS = [
  { id: 'dashboard', icon: '📊', name: 'Tableau de bord', short: 'Bord' },
  { id: 'shop', icon: '🛒', name: 'Boutique', short: 'Boutique' },
  { id: 'rooms', icon: '🏗️', name: 'Salles', short: 'Salles' },
  { id: 'inventory', icon: '🗄️', name: 'Parc & inventaire', short: 'Parc' },
  { id: 'network', icon: '🌐', name: 'Réseau & câblage', short: 'Réseau' },
  { id: 'power', icon: '⚡', name: 'Électricité', short: 'Élec' },
  { id: 'thermal', icon: '❄️', name: 'Refroidissement', short: 'Froid' },
  { id: 'clients', icon: '🤝', name: 'Clients & contrats', short: 'Clients' },
  { id: 'staff', icon: '🧰', name: 'Personnel', short: 'Équipe' },
  { id: 'finance', icon: '💶', name: 'Finance', short: 'Finance' },
  { id: 'settings', icon: '⚙️', name: 'Paramètres', short: 'Options' }
];

function badge(text, cls = 'neutral') {
  return `<span class="badge ${cls}">${text}</span>`;
}
function card(inner, cls = '') {
  return `<section class="card ${cls}">${inner}</section>`;
}
function cardTitle(title, right = '') {
  return `<div class="card-head"><h3>${title}</h3>${right ? `<div class="card-head-right">${right}</div>` : ''}</div>`;
}
function kpi(label, value, sub = '', cls = '') {
  return `<div class="kpi ${cls}"><span class="kpi-label">${label}</span><span class="kpi-value">${value}</span>${sub ? `<span class="kpi-sub">${sub}</span>` : ''}</div>`;
}
function alertBox(level, text) {
  return `<div class="alert alert-${level}"><span class="alert-dot"></span><span>${text}</span></div>`;
}
function emptyState(text, icon = '📭') {
  return `<div class="empty"><span class="empty-icon">${icon}</span><p>${text}</p></div>`;
}
function meterRow(label, valueText, pct, cls = '') {
  const p = Math.max(0, Math.min(100, Number(pct) || 0));
  const tone = cls || (p >= 85 ? 'danger' : p >= 65 ? 'warn' : 'ok');
  return `<div class="meter-row"><div class="meter-top"><span>${label}</span><b>${valueText}</b></div>${F.meter(p, tone)}</div>`;
}

// ------------------------------------------------------------------ Alertes
export function collectAlerts(state, m) {
  const alerts = [];
  const p = m.power;
  if (!p.gridOnline) {
    const left = F.fmtGameHours(p.outageRemainingHours);
    if (p.deficitKw > 0.01) {
      alerts.push({ level: 'danger', text: `Coupure secteur (${left} restantes) : déficit de ${F.fmtKw(p.deficitKw)}. La puissance disponible est insuffisante.` });
    } else if (p.genSupplyKw > 0.01) {
      alerts.push({ level: 'warn', text: `Coupure secteur en cours (${left}) : le groupe électrogène prend le relais (${F.fmtKw(p.genSupplyKw)}). Carburant : ${F.fmtGameHours(p.fuelHours)}.` });
    } else {
      alerts.push({ level: 'warn', text: `Coupure secteur en cours (${left}) : alimentation assurée par les batteries UPS (${F.fmtKwh(p.batteryKwh)}).` });
    }
  } else if (p.deficitKw > 0.01) {
    alerts.push({ level: 'danger', text: `Déficit électrique de ${F.fmtKw(p.deficitKw)} : ajoutez une arrivée, un transformateur, un groupe ou réduisez la charge.` });
  }
  const gens = state.equipment.filter((e) => CATALOG_BY_ID[e.catalogId]?.kind === 'generator');
  if (gens.length && p.fuelHours < 8) {
    alerts.push({ level: p.fuelHours < 2 ? 'danger' : 'warn', text: `Réservoir du groupe électrogène presque vide (${F.fmtGameHours(p.fuelHours)}). Pensez à le ravitailler.` });
  }
  if (p.batteryMaxKwh > 0 && p.batteryKwh < p.batteryMaxKwh * 0.25) {
    alerts.push({ level: 'warn', text: `Charge des batteries faible : ${F.fmtKwh(p.batteryKwh)} / ${F.fmtKwh(p.batteryMaxKwh)}.` });
  }
  for (const r of state.rooms) {
    const rm = m.rooms[r.id];
    if (!rm) continue;
    if (rm.tempC > 38) alerts.push({ level: 'danger', text: `${esc(r.name)} surchauffe (${F.fmtTemp(rm.tempC)}) : risque de pannes et de perte de performance.` });
    else if (rm.tempC > 30) alerts.push({ level: 'warn', text: `${esc(r.name)} chauffe (${F.fmtTemp(rm.tempC)}) : renforcez le refroidissement.` });
  }
  const failed = state.equipment.filter((e) => e.status === 'failed');
  if (failed.length) {
    const names = failed.slice(0, 3).map((e) => CATALOG_BY_ID[e.catalogId]?.short || e.catalogId).join(', ');
    alerts.push({ level: 'danger', text: `${failed.length} équipement${failed.length > 1 ? 's' : ''} en panne : ${esc(names)}${failed.length > 3 ? '…' : ''}. Réparez-les ou recrutez un technicien.` });
  }
  for (const rack of state.equipment) {
    const rm = m.racks[rack.id];
    if (rm?.overloaded) alerts.push({ level: 'warn', text: `Circuit de la ${esc(CATALOG_BY_ID[rack.catalogId]?.short || 'baie')} en surcharge (${F.fmtKw(rm.drawKw)} pour ${F.fmtKw(rm.capKw)}) : ajoutez un PDU ou répartissez la charge.` });
  }
  if (m.network.activeClientCount > 0 && m.network.serviceFactor < 0.95) {
    alerts.push({ level: m.network.serviceFactor < 0.75 ? 'danger' : 'warn', text: `Qualité de service à ${F.fmtPct(m.network.serviceFactor)} : capacité ou débit insuffisant pour les contrats actifs (pénalités SLA possibles).` });
  }
  const offers = state.clients.filter((c) => c.status === 'offer').length;
  if (offers > 0 && alerts.length < 4) {
    alerts.push({ level: 'info', text: `${offers} offre${offers > 1 ? 's' : ''} de client en attente dans l’onglet Clients.` });
  }
  return alerts;
}

// ------------------------------------------------------------------- Onglets
function viewDashboard(ctx) {
  const { state, metrics: m } = ctx;
  const f = m.finance, n = m.network, p = m.power;
  const alerts = collectAlerts(state, m);
  const maxTemp = Math.max(...state.rooms.map((r) => m.rooms[r.id]?.tempC ?? 0), 0);
  const active = state.clients.filter((c) => c.status === 'active');
  const lvl = levelFromXp(state.xp);
  const xpStart = xpForLevel(lvl), xpNext = xpForLevel(lvl + 1);
  const lvlPct = xpNext > xpStart ? ((state.xp - xpStart) / (xpNext - xpStart)) * 100 : 100;
  const tierNext = CLIENT_TIERS.find((t) => state.reputation < t.reputation || lvl < t.level);
  const alertHtml = alerts.length
    ? alerts.slice(0, 6).map((a) => alertBox(a.level === 'info' ? 'info' : a.level === 'danger' ? 'danger' : 'warn', a.text)).join('')
    : alertBox('ok', 'Aucune alerte : infrastructure nominale.');

  const ledger = (state.ledger || []).slice(0, 14).map((entry) => {
    const ic = entry.type === 'success' ? '✅' : entry.type === 'danger' ? '⚠️' : entry.type === 'day' ? '📅' : 'ℹ️';
    return `<li class="ledger-item ledger-${esc(entry.type)}"><span class="ledger-ic">${ic}</span><div class="ledger-body"><span class="ledger-msg">${esc(entry.message)}</span><span class="ledger-meta">Jour ${entry.day} · ${esc(entry.time)}</span></div></li>`;
  }).join('');

  return `
    ${card(cardTitle('Alertes & supervision', badge(alerts.length ? `${alerts.length} alerte${alerts.length > 1 ? 's' : ''}` : 'Nominal', alerts.some((a) => a.level === 'danger') ? 'danger' : alerts.length ? 'warn' : 'ok')) + `<div class="alert-list">${alertHtml}</div>`)}
    <div class="kpi-grid">
      ${kpi('Trésorerie', F.fmtEuro(state.money), `Capital initial : ${F.fmtEuro(28000)}`, state.money < 0 ? 'bad' : '')}
      ${kpi('Résultat / jour', F.fmtSignedEuro(f.dailyProfit), `Réalisé : ${F.fmtEuro(f.realizedDailyRevenue, 0)} · Charges : ${F.fmtEuro(f.dailyOpex)}`, f.dailyProfit < 0 ? 'bad' : 'good')}
      ${kpi('Contrats actifs', `${active.length}`, `Revenu contractuel : ${F.fmtEuro(f.dailyRevenue)} / j`)}
      ${kpi('Capacité en ligne', F.fmtNum(n.onlineCapacityUnits, 1), n.contractCapacityUnits ? `${F.fmtNum(n.contractCapacityUnits, 0)} unités souscrites` : 'Aucun contrat actif', n.activeClientCount && n.capabilityRatio < 0.95 ? 'bad' : '')}
      ${kpi('Bande passante utile', F.fmtMbps(n.usableBandwidthMbps), n.contractBandwidthMbps ? `${F.fmtMbps(n.contractBandwidthMbps)} souscrits` : `${F.fmtMbps(n.uplinkBandwidthMbps)} d’arrivée opérateur`)}
      ${kpi('Électricité', F.fmtKw(p.demandKw), `${F.fmtPct(p.powerFactor)} de la demande couverte · ${F.fmtKw(p.availableKw)} dispo.`, p.deficitKw > 0.01 ? 'bad' : '')}
      ${kpi('Qualité de service', F.fmtPct(n.serviceFactor), n.activeClientCount ? 'Pénalités SLA si < 95 %' : 'Aucun contrat à livrer', n.activeClientCount && n.serviceFactor < 0.95 ? 'bad' : 'good')}
      ${kpi('Température max.', F.fmtTemp(maxTemp), `${state.rooms.length} salle${state.rooms.length > 1 ? 's' : ''} techniques`, maxTemp > 30 ? 'bad' : '')}
    </div>
    ${card(cardTitle('Progression de l’entreprise', badge(`Niveau ${lvl}`, 'accent')) + `
      <div class="meter-row"><div class="meter-top"><span>Expérience</span><b>${F.fmtXp(state.xp)} · Niveau ${lvl}</b></div>${F.meter(lvlPct, 'accent')}<div class="hint">Prochain niveau à ${F.fmtXp(xpNext)}</div></div>
      <div class="stat-inline"><span>Réputation</span><b>${F.fmtNum(state.reputation, 1)} / 100</b></div>
      ${F.meter(Math.min(100, state.reputation), 'gold')}
      <p class="hint">${tierNext ? `Prochain palier client : <b>${tierNext.icon} ${esc(tierNext.name)}</b> — réputation ${tierNext.reputation}${tierNext.level > lvl ? `, niveau ${tierNext.level}` : ''}.` : 'Tous les paliers clients sont débloqués.'}</p>
    `)}
    ${card(cardTitle('Journal d’activité', badge(`${state.ledger?.length || 0} entrées`, 'neutral')) + (ledger ? `<ul class="ledger">${ledger}</ul>` : emptyState('Aucune activité enregistrée.')))}
  `;
}

function viewShop(ctx) {
  const { state, ui } = ctx;
  const lvl = levelFromXp(state.xp);
  const cat = ui.shopCat || 'all';
  const chips = [{ id: 'all', name: 'Tout', icon: '🧾' }, ...CATEGORIES].map((c) =>
    `<button class="chip ${cat === c.id ? 'active' : ''}" data-action="shop-cat" data-cat="${c.id}">${c.icon} ${esc(c.name)}</button>`).join('');
  const items = CATALOG.filter((c) => cat === 'all' || c.category === cat);
  const racks = state.equipment.filter((e) => CATALOG_BY_ID[e.catalogId]?.kind === 'rack');
  let freeSlots = 0;
  for (const rack of racks) {
    const cap = CATALOG_BY_ID[rack.catalogId]?.capacityU || 0;
    freeSlots += Math.max(0, cap - occupancyOfRack(state, rack.id).size);
  }
  const cards = items.map((c) => {
    const locked = c.level > lvl;
    const poor = state.money < c.price;
    const disabled = locked || poor;
    const reason = locked ? `Niveau ${c.level} requis` : poor ? `Fonds insuffisants (${F.fmtEuro(c.price)})` : '';
    const facts = [];
    if (c.capacity) facts.push(`🧮 ${c.capacity} u.`);
    if (c.storageTb) facts.push(`💾 ${c.storageTb} To`);
    if (c.throughputMbps) facts.push(`🔀 ${F.fmtMbps(c.throughputMbps)}`);
    if (c.bandwidthMbps) facts.push(`🌐 ${F.fmtMbps(c.bandwidthMbps)}`);
    if (c.coolingKw) facts.push(`❄️ ${F.fmtKw(c.coolingKw)}`);
    if (c.supplyKw) facts.push(`⚡ ${F.fmtKw(c.supplyKw)}`);
    if (c.batteryKwh) facts.push(`🔋 ${F.fmtKwh(c.batteryKwh)}`);
    if (c.pduKw) facts.push(`🔌 ${F.fmtKw(c.pduKw)}`);
    if (c.capacityU) facts.push(`📐 ${c.capacityU} U`);
    if (c.u && !c.capacityU) facts.push(`📏 ${c.u} U`);
    if (c.ports?.length) facts.push(`🔌 ${c.ports.length} port${c.ports.length > 1 ? 's' : ''}`);
    facts.push(`⚡ ${F.fmtKw(c.powerKw)}`);
    const mountTxt = c.mount === 'rack' ? 'Montage en baie 19"' : 'Pose au sol';
    return `<article class="shop-card ${locked ? 'locked' : ''}">
      <div class="shop-head">
        <span class="shop-icon">${F.catalogIcon(c)}</span>
        <div class="shop-title"><h4>${esc(c.name)}</h4><div class="shop-meta">${badge(F.CATEGORY_NAMES[c.category] || c.category, 'neutral')} ${badge(mountTxt, 'ghost')} ${c.level > 1 ? badge(`Niv. ${c.level}`, locked ? 'danger' : 'accent') : ''}</div></div>
        <span class="price">${F.fmtEuro(c.price)}</span>
      </div>
      <p class="shop-desc">${esc(c.desc)}</p>
      <div class="fact-row">${facts.map((x) => `<span class="fact">${x}</span>`).join('')}</div>
      <div class="shop-foot">
        <span class="hint">${locked ? reason : c.mount === 'rack' ? `S’installe dans une baie libre (${freeSlots} U disponibles)` : `Placement libre au sol · ${c.w} × ${c.d} m`}</span>
        <button class="btn primary" data-action="buy" data-id="${c.id}" ${disabled ? 'disabled' : ''} title="${esc(reason)}">${locked ? `🔒 ${reason}` : poor ? 'Fonds insuffisants' : 'Acheter & placer'}</button>
      </div>
    </article>`;
  }).join('');
  return `
    <div class="chip-row">${chips}</div>
    <div class="hint mb-8">Achetez un équipement puis placez-le dans la scène 3D : aperçu en temps réel, <b>R</b> pour pivoter, clic ou <b>Entrée</b> pour valider, <b>Échap</b> pour annuler. Les équipements montés en baie se glissent dans la première baie libre.</div>
    <div class="shop-list">${cards || emptyState('Aucun équipement dans cette catégorie.', '🗃️')}</div>
  `;
}

function viewRooms(ctx) {
  const { state, metrics: m, ui } = ctx;
  const draft = ui.roomDraft || { type: 'server', w: 6, d: 5, name: '' };
  const rt = ROOM_TYPES[draft.type] || ROOM_TYPES.server;
  const cost = roomCost(draft.type, Number(draft.w) || rt.defaultW, Number(draft.d) || rt.defaultD);
  const canAfford = state.money >= cost;
  const typeOptions = Object.entries(ROOM_TYPES).map(([key, t]) =>
    `<option value="${key}" ${draft.type === key ? 'selected' : ''}>${t.icon} ${esc(t.name)} — ${t.costPerM2} €/m²</option>`).join('');
  const rooms = state.rooms.map((room) => {
    const t = ROOM_TYPES[room.type] || ROOM_TYPES.server;
    const rm = m.rooms[room.id] || { tempC: room.tempC ?? 22, heatKw: 0, coolingKw: 0, ratio: 0 };
    const eqs = state.equipment.filter((e) => e.roomId === room.id && !e.rackId);
    const tc = F.tempClass(rm.tempC);
    const canDemolish = state.rooms.length > 1 && !state.equipment.some((e) => e.roomId === room.id);
    return `<article class="room-card">
      <div class="room-head">
        <span class="room-icon" style="--accent:${t.accent}">${t.icon}</span>
        <div class="room-title"><h4>${esc(room.name)}</h4><span>${esc(t.name)} · ${room.w} × ${room.d} m · ${room.w * room.d} m²</span></div>
        <span class="temp-pill ${tc}">${F.fmtTemp(rm.tempC)}</span>
      </div>
      <p class="room-desc">${esc(t.desc || '')}</p>
      <div class="room-stats">
        <span>🔌 ${eqs.length} équipement${eqs.length > 1 ? 's' : ''} au sol</span>
        <span>🔥 ${F.fmtKw(rm.heatKw)}</span>
        <span>❄️ ${F.fmtKw(rm.coolingKw)}</span>
        <span>${rm.ratio >= 0.99 ? '✅' : rm.ratio >= 0.6 ? '⚠️' : '🔴'} ${F.fmtPct(rm.ratio)} refroidi</span>
      </div>
      ${F.meter(Math.min(100, rm.ratio * 100), rm.ratio >= 1 ? 'ok' : rm.ratio >= 0.6 ? 'warn' : 'danger')}
      <details class="room-tools">
        <summary>Redimensionner / démolir</summary>
        <div class="form-row">
          <label>Largeur <input id="resize-w-${room.id}" type="number" min="${GRID.minRoom}" max="${GRID.maxRoom}" step="1" value="${room.w}"></label>
          <label>Profondeur <input id="resize-d-${room.id}" type="number" min="${GRID.minRoom}" max="${GRID.maxRoom}" step="1" value="${room.d}"></label>
          <button class="btn small" data-action="resize-room" data-room="${room.id}">Redimensionner</button>
        </div>
        <button class="btn danger small" data-action="remove-room" data-room="${room.id}" ${canDemolish ? '' : 'disabled'} title="${state.rooms.length <= 1 ? 'Impossible de démolir la dernière salle' : 'Videz la salle avant de la démolir'}">Démolir la salle (remboursement 40 %)</button>
      </details>
    </article>`;
  }).join('');
  return `
    ${card(cardTitle('Construire une nouvelle salle', badge(`Trésorerie ${F.fmtEuro(state.money)}`, canAfford ? 'ok' : 'danger')) + `
      <div class="form-col">
        <label>Type de salle
          <select id="room-type" data-change="room-type">${typeOptions}</select>
        </label>
        <div class="form-row">
          <label>Largeur (m) <input id="room-w" data-change="room-dim" type="number" min="${GRID.minRoom}" max="${GRID.maxRoom}" step="1" value="${draft.w}"></label>
          <label>Profondeur (m) <input id="room-d" data-change="room-dim" type="number" min="${GRID.minRoom}" max="${GRID.maxRoom}" step="1" value="${draft.d}"></label>
        </div>
        <label>Nom (optionnel) <input id="room-name" data-change="room-name" type="text" maxlength="34" placeholder="${esc(rt.name)}" value="${esc(draft.name || '')}"></label>
        <div class="form-foot">
          <span class="cost-line" id="room-cost-line">Coût : <b>${F.fmtEuro(cost)}</b> <span class="hint">(${rt.costPerM2} €/m² × ${Number(draft.w) || rt.defaultW} × ${Number(draft.d) || rt.defaultD})</span></span>
          <button class="btn primary" data-action="build-room" ${canAfford ? '' : 'disabled'}>${canAfford ? '🏗️ Construire' : 'Fonds insuffisants'}</button>
        </div>
        <p class="hint">La nouvelle salle est accolée automatiquement au bâtiment existant. Dimensions autorisées : ${GRID.minRoom} à ${GRID.maxRoom} m.</p>
      </div>
    `)}
    <h3 class="section-title">Salles existantes <span class="count">${state.rooms.length}</span></h3>
    <div class="room-list">${rooms}</div>
  `;
}

function equipRow(ctx, eq, opts = {}) {
  const { state, metrics: m, ui } = ctx;
  const c = CATALOG_BY_ID[eq.catalogId];
  if (!c) return '';
  const em = m.equipment[eq.id] || {};
  const st = F.statusOf(eq, em);
  const repairCost = repairCostFor(eq);
  const needRepair = eq.status === 'failed' || (eq.durability ?? 100) < 99.5;
  const selected = ui.selectedId === eq.id;
  const rack = eq.rackId ? getEquipment(state, eq.rackId) : null;
  const rc = rack ? CATALOG_BY_ID[rack.catalogId] : null;
  const sub = [];
  if (opts.showRoom !== false) {
    const room = state.rooms.find((r) => r.id === eq.roomId);
    if (room) sub.push(esc(room.name));
  }
  if (opts.showSlot && rc) sub.push(`${esc(rc.short)} · U${eq.slotU}–${eq.slotU + Math.max(1, c.u || 1) - 1}`);
  const isServer = c.category === 'server';
  if (isServer) sub.push(`🧮 ${F.fmtNum(em.perf != null ? (c.capacity || 0) * em.perf : 0, 1)} u. en ligne`);
  if (c.ports?.length) sub.push(em.connected ? '🌐 connecté' : '⛔ non joignable');
  if (c.category === 'power') sub.push(`⚡ ${F.fmtKw(em.demandPowerKw || 0)}`);
  if (c.category === 'cooling') sub.push(`❄️ ${F.fmtKw((c.coolingKw || 0) * (0.7 + 0.3 * (eq.durability ?? 100) / 100) * (em.operational ? 1 : 0))}`);
  return `<div class="eq-row ${selected ? 'selected' : ''}" data-eq-row="${eq.id}">
    <button class="eq-main" data-action="select-eq" data-eq="${eq.id}" title="Inspecter ${esc(c.name)}">
      <span class="eq-icon">${F.catalogIcon(c)}</span>
      <span class="eq-info"><b>${esc(c.short || c.name)}</b><small>${sub.join(' · ')}</small></span>
      <span class="badge ${st.cls}">${st.label}</span>
    </button>
    <div class="eq-actions">
      <button class="btn-mini" data-action="focus-eq" data-eq="${eq.id}" title="Recentrer la caméra" aria-label="Recentrer">🎯</button>
      ${c.category !== 'rack' ? `<button class="btn-mini" data-action="power-toggle" data-eq="${eq.id}" title="${eq.on === false ? 'Mettre sous tension' : 'Mettre hors tension'}" aria-label="Alimentation" ${eq.status === 'failed' ? 'disabled' : ''}>${eq.on === false ? '▶️' : '⏸️'}</button>` : ''}
      ${needRepair ? `<button class="btn-mini" data-action="repair-eq" data-eq="${eq.id}" title="Réparer (${F.fmtEuro(repairCost)})" aria-label="Réparer">🛠️<span class="mini-cost">${F.fmtEuro(repairCost)}</span></button>` : ''}
      ${c.ports?.length ? `<button class="btn-mini" data-action="cable-start" data-eq="${eq.id}" title="Câbler cet équipement" aria-label="Câbler">🔗</button>` : ''}
      <button class="btn-mini danger" data-action="remove-eq" data-eq="${eq.id}" title="Démonter et revendre" aria-label="Démonter">🗑️</button>
    </div>
  </div>`;
}

function viewInventory(ctx) {
  const { state, metrics: m } = ctx;
  const all = state.equipment;
  const failed = all.filter((e) => e.status === 'failed').length;
  const off = all.filter((e) => e.on === false && e.status !== 'failed').length;
  const mount = all.filter((e) => e.rackId).length;
  if (!all.length) return emptyState('Aucun équipement installé. Rendez-vous dans la Boutique pour commencer.', '🛒');
  let roomsHtml = '';
  for (const room of state.rooms) {
    const t = ROOM_TYPES[room.type] || ROOM_TYPES.server;
    const floor = all.filter((e) => e.roomId === room.id && !e.rackId);
    const racks = floor.filter((e) => CATALOG_BY_ID[e.catalogId]?.kind === 'rack');
    const others = floor.filter((e) => CATALOG_BY_ID[e.catalogId]?.kind !== 'rack');
    const rows = [];
    for (const eq of others) rows.push(equipRow(ctx, eq));
    for (const rack of racks) {
      rows.push(equipRow(ctx, rack));
      const children = all.filter((e) => e.rackId === rack.id).sort((a, b) => (a.slotU || 0) - (b.slotU || 0));
      if (children.length) rows.push(`<div class="rack-children">${children.map((ch) => equipRow(ctx, ch, { showRoom: false, showSlot: true })).join('')}</div>`);
    }
    if (!rows.length) continue;
    roomsHtml += `<div class="room-group"><h4 class="group-title">${t.icon} ${esc(room.name)} <span class="count">${floor.length} installé${floor.length > 1 ? 's' : ''}</span></h4><div class="eq-list">${rows.join('')}</div></div>`;
  }
  return `
    <div class="kpi-grid compact">
      ${kpi('Équipements', `${all.length}`, `${mount} montés en baie`)}
      ${kpi('En panne', `${failed}`, failed ? 'Réparation requise' : 'Aucune panne', failed ? 'bad' : 'good')}
      ${kpi('Hors tension', `${off}`, off ? 'Alimentation coupée' : 'Tout sous tension')}
    </div>
    ${roomsHtml || emptyState('Aucun équipement localisé.')}
  `;
}

function viewNetwork(ctx) {
  const { state, metrics: m } = ctx;
  const n = m.network;
  const rows = state.cables.map((cab) => {
    const pa = findPort(state, cab.a), pb = findPort(state, cab.b);
    const ct = { ethernet: ['Ethernet Cat6A', '#38bdf8'], fiber: ['Fibre OM4', '#facc15'], wan: ['Liaison WAN', '#fb923c'] }[cab.type] || [cab.type, '#94a3b8'];
    const label = (p) => p ? `${esc(p.catalog.short || p.catalog.name)} <span class="port-tag">${esc(p.port.label || p.port.id)}</span>` : '—';
    return `<div class="cable-row">
      <span class="cable-dot" style="background:${ct[1]}"></span>
      <div class="cable-info"><span class="cable-name">${label(pa)} <span class="cable-arrow">↔</span> ${label(pb)}</span><small>${ct[0]}</small></div>
      <button class="btn-mini danger" data-action="remove-cable" data-id="${cab.id}" title="Retirer ce câble" aria-label="Retirer le câble">🗑️</button>
    </div>`;
  }).join('');
  const linked = state.equipment.filter((eq) => {
    const c = CATALOG_BY_ID[eq.catalogId];
    if (!c || !['server', 'switch', 'router', 'firewall', 'wan'].includes(c.kind)) return false;
    const em = m.equipment[eq.id];
    return c.kind === 'server' || c.kind === 'wan' ? em?.connected : true;
  }).map((eq) => {
    const c = CATALOG_BY_ID[eq.catalogId];
    const em = m.equipment[eq.id] || {};
    return `<div class="link-row"><span>${F.catalogIcon(c)} ${esc(c.short || c.name)}</span>${em.connected ? badge('🌐 Joignable', 'ok') : badge('⛔ Non joignable', 'danger')}</div>`;
  }).join('');
  const labels = { rj45: 'RJ45', sfp: 'SFP+', wan: 'WAN' };
  return `
    <div class="kpi-grid compact">
      ${kpi('Arrivée opérateur', F.fmtMbps(n.uplinkBandwidthMbps), `${state.equipment.filter((e) => CATALOG_BY_ID[e.catalogId]?.kind === 'wan').length} boîtier(s) WAN`)}
      ${kpi('Débit commuté', F.fmtMbps(n.throughputMbps), 'Switches, routeurs & pare-feux joignables')}
      ${kpi('Bande passante utile', F.fmtMbps(n.usableBandwidthMbps), n.contractBandwidthMbps ? `${F.fmtMbps(n.contractBandwidthMbps)} promis aux clients` : 'Aucun besoin contractuel')}
      ${kpi('Capacité en ligne', F.fmtNum(n.onlineCapacityUnits, 1), n.contractCapacityUnits ? `${F.fmtNum(n.contractCapacityUnits, 0)} u. vendues` : 'Aucun contrat actif', n.activeClientCount && n.capabilityRatio < 0.95 ? 'bad' : '')}
      ${kpi('Serveurs joignables', `${n.connectedServers}`, 'Serveurs opérationnels & routés vers Internet')}
      ${kpi('Qualité de service', F.fmtPct(n.serviceFactor), 'Min(capacité, bande passante)', n.activeClientCount && n.serviceFactor < 0.95 ? 'bad' : 'good')}
    </div>
    <div class="btn-row">
      <button class="btn primary" data-action="cable-pick">🔗 Mode câblage clic-port à clic-port</button>
    </div>
    ${card(cardTitle('Câbles installés', badge(`${state.cables.length} liaison${state.cables.length > 1 ? 's' : ''}`, 'neutral')) + (rows ? `<div class="cable-list">${rows}</div>` : emptyState('Aucun câble. Reliez routeur, switch et serveurs pour rendre la capacité joignable.')) + `
      <p class="hint">Types compatibles : <b>RJ45 ↔ RJ45</b> (Ethernet), <b>SFP ↔ SFP</b> (fibre), <b>WAN ↔ WAN</b> (arrivée opérateur vers routeur ou pare-feu). Un panneau de brassage prolonge une liaison entre ses paires de ports (1↔2, 3↔4…).</p>
    `)}
    ${card(cardTitle('Joignabilité Internet', badge('Parcours depuis les ports WAN', 'ghost')) + (linked ? `<div class="link-list">${linked}</div>` : emptyState('Aucun équipement réseau.')) + `<p class="hint">Un serveur n’est compté « en ligne » que s’il est sous tension, opérationnel et joignable depuis une arrivée WAN à travers brassage, switch, routeur ou pare-feu.</p>`)}
    <p class="hint">Ports disponibles : ${Object.entries(labels).map(([k, v]) => `${v}`).join(' · ')}. Sélectionnez un équipement puis l’onglet câblage pour relier ses ports.</p>
  `;
}

function viewPower(ctx) {
  const { state, metrics: m } = ctx;
  const p = m.power, f = m.finance;
  const gens = state.equipment.filter((e) => CATALOG_BY_ID[e.catalogId]?.kind === 'generator');
  const fuelMissing = Math.max(0, RATES.generatorFuelHours - (Number(state.fuelHours) || 0));
  const refillCost = Math.round(RATES.generatorRefillCost * (fuelMissing / RATES.generatorFuelHours) * 100) / 100;
  const canRefill = gens.length > 0 && fuelMissing > 0.01 && state.money >= refillCost;
  const refillReason = !gens.length ? 'Aucun groupe électrogène installé' : fuelMissing <= 0.01 ? 'Réservoir déjà plein' : state.money < refillCost ? 'Fonds insuffisants' : `Ravitailler pour ${F.fmtEuro(refillCost, 2)}`;
  const batteryPct = p.batteryMaxKwh > 0 ? (p.batteryKwh / p.batteryMaxKwh) * 100 : 0;
  const batteryAutonomy = p.batteryDrainKw > 0.0001 ? p.batteryAutonomyHours : (p.batteryMaxKwh > 0 ? p.batteryMaxKwh / Math.max(p.demandKw, 0.1) : 0);
  const rackRows = state.equipment.filter((e) => CATALOG_BY_ID[e.catalogId]?.kind === 'rack').map((rack) => {
    const rm = m.racks[rack.id];
    if (!rm) return '';
    const c = CATALOG_BY_ID[rack.catalogId];
    return `<div class="rack-circuit ${rm.overloaded ? 'over' : ''}">
      <div class="meter-top"><span>🗄️ ${esc(c.short || c.name)} ${rm.hasPdu ? badge('PDU installé', 'ok') : badge('Circuit de base', 'ghost')}</span><b>${F.fmtKw(rm.drawKw)} / ${F.fmtKw(rm.capKw)}</b></div>
      ${F.meter(Math.min(100, (rm.drawKw / Math.max(rm.capKw, 0.01)) * 100), rm.overloaded ? 'danger' : 'ok')}
      ${rm.overloaded ? `<div class="hint danger-text">Surcharge : les serveurs de cette baie voient leurs performances réduites (${F.fmtPct(rm.circuitFactor)}).</div>` : ''}
    </div>`;
  }).join('');
  return `
    ${p.deficitKw > 0.01 ? alertBox('danger', `Déficit de ${F.fmtKw(p.deficitKw)} : vitesse de dégradation des performances. Ajoutez une source (${F.fmtEuro(CATALOG_BY_ID.transformer.price)} transformateur, ${F.fmtEuro(CATALOG_BY_ID.ups.price)} UPS…)`) : ''}
    ${!p.gridOnline ? alertBox('warn', `Coupure secteur en cours — ${F.fmtGameHours(p.outageRemainingHours)} restantes. ${p.genSupplyKw > 0.01 ? 'Groupe électrogène actif.' : p.batterySupplyKw > 0.01 ? 'Batteries UPS actives.' : 'Aucune source de secours !'}`) : ''}
    ${card(cardTitle('Bilan de puissance', badge(p.gridOnline ? 'Secteur 400 V' : 'Coupure secteur', p.gridOnline ? 'ok' : 'danger')) + `
      ${meterRow('Demande couverte', `${F.fmtKw(p.demandKw * p.powerFactor)} / ${F.fmtKw(p.demandKw)}`, p.powerFactor * 100, p.powerFactor < 0.85 ? 'danger' : p.powerFactor < 1 ? 'warn' : 'ok')}
      <div class="kpi-grid compact">
        ${kpi('Demande appelée', F.fmtKw(p.demandKw), `Nominale installée : ${F.fmtKw(p.nominalKw)}`)}
        ${kpi('Puissance disponible', F.fmtKw(p.availableKw), p.deficitKw > 0.01 ? `Déficit ${F.fmtKw(p.deficitKw)}` : 'Demande couverte', p.deficitKw > 0.01 ? 'bad' : 'good')}
        ${kpi('Réseau public', F.fmtKw(p.gridCapacityKw), `${F.fmtKw(p.gridSupplyKw)} fournis`)}
        ${kpi('Groupe électrogène', F.fmtKw(p.genCapacityKw), gens.length ? `Carburant : ${F.fmtGameHours(p.fuelHours)} · ${F.fmtKw(p.genSupplyKw)} fournis` : 'Aucun groupe installé')}
        ${kpi('Onduleurs (UPS)', F.fmtKw(p.upsCapacityKw), `${F.fmtKw(p.batterySupplyKw)} fournis sur batteries`)}
        ${kpi('Énergie consommée', `${F.fmtKw(p.demandKw * p.powerFactor)}`, `≈ ${F.fmtEuro(f.dailyEnergyCost, 2)} / jour · ${F.fmtKwh(p.demandKw * p.powerFactor * 24)} / jour`)}
      </div>
    `)}
    ${card(cardTitle('Stockage & secours', badge(`${F.fmtPct(batteryPct)} chargé`, batteryPct < 25 ? 'warn' : 'ok')) + `
      ${meterRow('Batteries', `${F.fmtKwh(p.batteryKwh)} / ${F.fmtKwh(p.batteryMaxKwh)}`, batteryPct, batteryPct < 25 ? 'danger' : batteryPct < 60 ? 'warn' : 'ok')}
      <p class="hint">Autonomie estimée : <b>${p.batteryMaxKwh > 0 ? F.fmtGameHours(batteryAutonomy) : 'aucune batterie'}</b>. Un onduleur UPS fournit ${F.fmtKw(4.8)} et ${F.fmtKwh(1.2)} ; une armoire batteries ajoute ${F.fmtKwh(2.4)}. Le générateur démarre automatiquement dès la coupure s’il reste du carburant.</p>
      ${meterRow('Réservoir du groupe', `${F.fmtGameHours(p.fuelHours)} / ${RATES.generatorFuelHours} h`, (p.fuelHours / RATES.generatorFuelHours) * 100, p.fuelHours < 8 ? 'danger' : 'ok')}
      <div class="btn-row">
        <button class="btn" data-action="refill-generator" ${canRefill ? '' : 'disabled'} title="${esc(refillReason)}">⛽ Ravitailler ${gens.length ? `(${F.fmtEuro(refillCost, 2)})` : ''}</button>
        <button class="btn danger-outline" data-action="trigger-outage" ${state.outage?.active ? 'disabled' : ''} title="Simule une coupure du réseau public pendant 4 heures pour tester vos secours">⚠️ Tester une coupure (4 h)</button>
      </div>
      <p class="hint">Le test de coupure coupe le réseau public 4 h : le groupe et les batteries prennent le relais. Sans secours suffisant, la qualité de service chute et les clients sont mécontents.</p>
    `)}
    ${card(cardTitle('Circuits des baies', badge('Limite de base : 3,2 kW / baie', 'ghost')) + (rackRows || emptyState('Aucune baie installée.')) + `<p class="hint">Chaque baie dispose d’un circuit de base de 3,2 kW. Installez un PDU 1U (7,4 kW) dans la baie pour augmenter sa capacité. Au-delà, les serveurs montés perdent en performance.</p>`)}
  `;
}
function viewThermal(ctx) {
  const { state, metrics: m } = ctx;
  const rooms = state.rooms.map((room) => {
    const rm = m.rooms[room.id];
    const t = ROOM_TYPES[room.type] || ROOM_TYPES.server;
    if (!rm) return '';
    const tc = F.tempClass(rm.tempC);
    const ratioPct = Math.min(100, rm.ratio * 100);
    const ratioCls = rm.ratio >= 1 ? 'ok' : rm.ratio >= 0.6 ? 'warn' : 'danger';
    return `<article class="thermal-card">
      <div class="room-head">
        <span class="room-icon" style="--accent:${t.accent}">${t.icon}</span>
        <div class="room-title"><h4>${esc(room.name)}</h4><span>${rm.area} m² · ${rm.deviceCount} équipement${rm.deviceCount > 1 ? 's' : ''} actif${rm.deviceCount > 1 ? 's' : ''}</span></div>
        <span class="temp-pill ${tc}">${F.fmtTemp(rm.tempC)}</span>
      </div>
      <div class="thermal-row"><span>Température cible</span><b>${F.fmtTemp(rm.targetTempC)}</b></div>
      <div class="thermal-row"><span>Chaleur produite (IT + ambiance)</span><b>${F.fmtKw(rm.heatKw)}</b></div>
      <div class="thermal-row"><span>Capacité de refroidissement</span><b>${F.fmtKw(rm.coolingKw)}</b></div>
      ${meterRow('Taux de refroidissement', F.fmtPct(rm.ratio), ratioPct, ratioCls)}
      ${rm.alerts.length ? `<div class="alert-list">${rm.alerts.map((a) => alertBox(rm.tempC > 30 ? 'warn' : 'info', esc(a))).join('')}</div>` : `<div class="hint ok-text">Température maîtrisée.</div>`}
    </article>`;
  }).join('');
  const producers = state.equipment.filter((e) => {
    const c = CATALOG_BY_ID[e.catalogId];
    const em = m.equipment[e.id];
    return c && c.category !== 'cooling' && em && em.operational && (em.demandPowerKw || 0) > 0;
  }).map((e) => {
    const c = CATALOG_BY_ID[e.catalogId];
    const em = m.equipment[e.id];
    const heat = (em.demandPowerKw || 0) * (c.heatRatio ?? 1) * m.power.powerFactor;
    return { e, c, heat };
  }).sort((a, b) => b.heat - a.heat).slice(0, 6);
  const prodHtml = producers.map(({ e, c, heat }) => `<div class="link-row"><span>${F.catalogIcon(c)} ${esc(c.short || c.name)} <small class="muted">· ${esc(state.rooms.find((r) => r.id === e.roomId)?.name || '')}</small></span><b>${F.fmtKw(heat)}</b></div>`).join('');
  const totalHeat = Object.values(m.rooms).reduce((s, r) => s + r.heatKw, 0);
  const totalCool = Object.values(m.rooms).reduce((s, r) => s + r.coolingKw, 0);
  return `
    <div class="kpi-grid compact">
      ${kpi('Chaleur totale', F.fmtKw(totalHeat), 'Équipements + apports ambiants')}
      ${kpi('Froid installé', F.fmtKw(totalCool), 'CRAC, CDU liquide, ventilation')}
      ${kpi('Équilibre global', F.fmtPct(totalCool / Math.max(totalHeat, 0.1)), totalCool >= totalHeat ? 'Capacité suffisante' : 'Déficit de froid', totalCool >= totalHeat ? 'good' : 'bad')}
    </div>
    <div class="thermal-list">${rooms || emptyState('Aucune salle.')}</div>
    ${card(cardTitle('Principaux postes de chaleur') + (prodHtml || emptyState('Aucun équipement dissipant de la chaleur.')) + `<p class="hint">La chaleur dépend de la puissance appelée, du taux de charge des serveurs et du rendement thermique de chaque équipement. Un équipement hors tension ou en panne ne refroidit plus et ne dissipe plus de chaleur.</p>`)}
    <p class="hint">Chaque salle évacue la chaleur via ses équipements de refroidissement. Sous 60 % de couverture, la température monte et fait chuter les performances (au-delà de 27 °C) puis accélère l’usure (au-delà de 31 °C). Les serveurs GPU et haute densité produisent plus de chaleur.</p>
  `;
}

function viewClients(ctx) {
  const { state, metrics: m } = ctx;
  const day = m.day;
  const n = m.network, f = m.finance;
  const offers = state.clients.filter((c) => c.status === 'offer');
  const active = state.clients.filter((c) => c.status === 'active');
  const tiers = unlockedTiers(state);
  const offHtml = offers.map((c) => {
    const tier = CLIENT_TIERS.find((t) => t.id === c.tierId);
    const svc = SERVICES[c.serviceId];
    return `<article class="client-card offer">
      <div class="client-head">
        <span class="client-avatar">${esc(c.tierIcon || tier?.icon || '👤')}</span>
        <div class="client-title"><h4>${esc(c.name)}</h4><span>${esc(c.tierName || tier?.name || '')} · ${esc(svc?.icon || '')} ${esc(c.serviceName || c.serviceId)}</span></div>
        <span class="price">${F.fmtEuro(c.dailyRate, 2)}<small>/jour</small></span>
      </div>
      <div class="fact-row">
        <span class="fact">🧮 ${c.cap} unités</span>
        <span class="fact">🌐 ${F.fmtMbps(c.bandwidthMbps)}</span>
        <span class="fact">📅 ${c.durationDays} jours</span>
        <span class="fact">🛡️ SLA ${F.fmtPct(c.sla, 1)}</span>
        <span class="fact">💶 ${F.fmtNum(c.pricePerCap, 0)} €/unité</span>
      </div>
      <div class="btn-row">
        <button class="btn primary" data-action="accept-offer" data-id="${c.id}">Accepter le contrat</button>
        <button class="btn ghost" data-action="decline-offer" data-id="${c.id}">Refuser</button>
      </div>
    </article>`;
  }).join('');
  const actHtml = active.map((c) => {
    const tier = CLIENT_TIERS.find((t) => t.id === c.tierId);
    const svc = SERVICES[c.serviceId];
    const daysLeft = Math.max(0, (c.endDay || day) - day);
    const sat = Number(c.satisfaction) || 0;
    const risk = sat < 55 || n.serviceFactor < (c.sla || 0.95);
    const realized = (Number(c.dailyRate) || 0) * n.serviceFactor;
    return `<article class="client-card active ${risk ? 'risk' : ''}">
      <div class="client-head">
        <span class="client-avatar">${esc(c.tierIcon || tier?.icon || '👤')}</span>
        <div class="client-title"><h4>${esc(c.name)}</h4><span>${esc(c.tierName || tier?.name || '')} · ${esc(svc?.icon || '')} ${esc(c.serviceName || c.serviceId)}</span></div>
        <span class="price">${F.fmtEuro(c.dailyRate, 2)}<small>/jour</small></span>
      </div>
      <div class="fact-row">
        <span class="fact">🧮 ${c.cap} u.</span>
        <span class="fact">🌐 ${F.fmtMbps(c.bandwidthMbps)}</span>
        <span class="fact">📅 ${daysLeft} j restant${daysLeft > 1 ? 's' : ''}</span>
        <span class="fact">💶 Réalisé ${F.fmtEuro(realized, 2)}/j</span>
      </div>
      ${meterRow('Satisfaction', `${F.fmtNum(sat, 1)} %`, sat, sat < 45 ? 'danger' : sat < 70 ? 'warn' : 'ok')}
      ${risk ? `<div class="hint danger-text">⚠️ Contrat à risque : qualité de service ${F.fmtPct(n.serviceFactor)} pour un SLA de ${F.fmtPct(c.sla, 1)}. Risque de pénalités ou de résiliation.</div>` : `<div class="hint ok-text">Contrat respecté (SLA ${F.fmtPct(c.sla, 1)}).</div>`}
    </article>`;
  }).join('');
  const tiersHtml = tiers.map((t) => `<div class="tier-row ${t.unlocked ? 'unlocked' : 'locked'}">
    <span class="tier-icon">${t.icon}</span>
    <div class="tier-info"><b>${esc(t.name)}</b><small>${t.capRange[0]}–${t.capRange[1]} unités · ${t.bandwidthRange[0]}–${t.bandwidthRange[1]} Mb/s · ${t.pricePerCap[0]}–${t.pricePerCap[1]} €/u · SLA ${t.uptime} %</small></div>
    <div class="tier-req">${t.unlocked ? badge('Débloqué', 'ok') : badge(`Réputation ${t.reputation}${t.needLevel > 0 ? ` · Niv. ${t.level}` : ''}`, 'ghost')}</div>
  </div>`).join('');
  return `
    <div class="kpi-grid compact">
      ${kpi('Offres en attente', `${offers.length}`, 'Renouvelées chaque jour')}
      ${kpi('Contrats actifs', `${active.length}`, `Revenu contractuel ${F.fmtEuro(f.dailyRevenue)} / j`)}
      ${kpi('Revenu réalisé', F.fmtEuro(f.realizedDailyRevenue), `Qualité de service ${F.fmtPct(n.serviceFactor)}`, f.realizedDailyRevenue < f.dailyRevenue ? 'bad' : 'good')}
      ${kpi('Capacité / besoin', `${F.fmtNum(n.onlineCapacityUnits, 1)} / ${F.fmtNum(n.contractCapacityUnits, 0)}`, 'Unités en ligne / vendues', n.activeClientCount && n.capabilityRatio < 0.95 ? 'bad' : '')}
    </div>
    <h3 class="section-title">Offres de contrats <span class="count">${offers.length}</span></h3>
    <div class="client-list">${offHtml || emptyState('Aucune offre en attente. De nouvelles offres arrivent chaque jour.', '📨')}</div>
    <h3 class="section-title">Contrats actifs <span class="count">${active.length}</span></h3>
    <div class="client-list">${actHtml || emptyState('Aucun contrat actif. Acceptez une offre pour générer des revenus.', '🤝')}</div>
    <h3 class="section-title">Paliers clients</h3>
    ${card(`<div class="tier-list">${tiersHtml}</div>`)}
  `;
}

function viewStaff(ctx) {
  const { state, metrics: m } = ctx;
  const role = STAFF_ROLES.technician;
  const canHire = state.money >= RATES.hireCost && levelFromXp(state.xp) >= 1;
  const list = state.staff.map((s) => {
    const target = s.targetId ? getEquipment(state, s.targetId) : null;
    const tc = target ? CATALOG_BY_ID[target.catalogId] : null;
    return `<article class="staff-card">
      <div class="staff-head"><span class="staff-avatar">🧰</span><div class="staff-title"><h4>${esc(s.name)}</h4><span>${esc(role.name)} · ${F.fmtEuro(s.salary)} / mois</span></div>${badge('En poste', 'ok')}</div>
      ${target && tc ? `<div class="hint">Intervention sur <b>${F.catalogIcon(tc)} ${esc(tc.short || tc.name)}</b> (${target.status === 'failed' ? 'en panne' : `usure ${F.fmtPct((target.durability ?? 0) / 100)}`})</div>${meterRow('Progression', F.fmtPct(s.progress || 0), (s.progress || 0) * 100, 'accent')}` : `<div class="hint">Aucune intervention en cours : en veille, prêt à diagnostiquer.</div>`}
      <div class="btn-row"><button class="btn danger-outline small" data-action="fire-staff" data-id="${s.id}">Licencier</button></div>
    </article>`;
  }).join('');
  return `
    ${card(cardTitle('Recrutement', badge(`${state.staff.length} technicien${state.staff.length > 1 ? 's' : ''}`, 'neutral')) + `
      <p class="hint">Le technicien diagnostique et répare automatiquement les équipements en panne ou usés (durée d’intervention : 1,4 h de jeu, coût des pièces à la charge de l’entreprise). Salaire : ${F.fmtEuro(role.salary)} / mois (≈ ${F.fmtEuro(role.salary / 30, 2)} / jour).</p>
      <div class="btn-row"><button class="btn primary" data-action="hire-tech" ${canHire ? '' : 'disabled'}>🧰 Recruter un technicien — ${F.fmtEuro(RATES.hireCost)}</button></div>
      ${!canHire ? `<p class="hint danger-text">Fonds insuffisants : ${F.fmtEuro(state.money)} disponibles pour ${F.fmtEuro(RATES.hireCost)}.</p>` : ''}
    `)}
    <div class="staff-list">${list || emptyState('Aucun technicien. Les pannes restent alors à votre charge : réparez-les manuellement depuis le Parc.', '🧰')}</div>
    <p class="hint">Astuce : les pannes sont rares à froid mais deviennent fréquentes en surchauffe. Un technicien amortit vite son salaire dès que le parc grandit.</p>
  `;
}

function viewFinance(ctx) {
  const { state, metrics: m } = ctx;
  const f = m.finance;
  const accum = state.dayAccum || {};
  const hist = state.history.slice(-14);
  const maxVal = Math.max(1, ...hist.map((h) => Math.max(h.revenue || 0, Math.abs(h.profit || 0))));
  const chart = hist.length ? `<div class="chart">${hist.map((h) => {
    const rh = Math.max(2, ((h.revenue || 0) / maxVal) * 100);
    const ph = Math.max(2, (Math.abs(h.profit || 0) / maxVal) * 100);
    const cls = (h.profit || 0) >= 0 ? 'pos' : 'neg';
    return `<div class="chart-col" title="Jour ${h.day} : revenus ${F.fmtEuro(h.revenue, 2)}, charges ${F.fmtEuro(h.opex, 2)}, résultat ${F.fmtSignedEuro(h.profit)}"><div class="chart-bars"><span class="bar rev" style="height:${rh}%"></span><span class="bar profit ${cls}" style="height:${ph}%"></span></div><span class="chart-day">J${h.day}</span></div>`;
  }).join('')}</div><div class="chart-legend"><span><i class="lg rev"></i> Revenus</span><span><i class="lg pos"></i> Résultat positif</span><span><i class="lg neg"></i> Résultat négatif</span></div>` : emptyState('La première journée n’est pas encore clôturée.', '📈');
  const rows = state.history.slice(-10).reverse().map((h) => `<tr><td>J${h.day}</td><td>${F.fmtEuro(h.revenue, 2)}</td><td>${F.fmtEuro(h.opex, 2)}</td><td>${F.fmtEuro(h.capex, 2)}</td><td class="${(h.profit || 0) >= 0 ? 'pos-text' : 'neg-text'}">${F.fmtSignedEuro(h.profit)}</td><td>${h.clients || 0}</td></tr>`).join('');
  const st = state.stats || {};
  return `
    <div class="kpi-grid compact">
      ${kpi('Trésorerie', F.fmtEuro(state.money), `Capital : ${F.fmtEuro(28000)}`, state.money < 0 ? 'bad' : '')}
      ${kpi('Revenus / jour', F.fmtEuro(f.dailyRevenue, 2), `Réalisé : ${F.fmtEuro(f.realizedDailyRevenue, 2)}`)}
      ${kpi('Charges / jour', F.fmtEuro(f.dailyOpex, 2), `dont énergie ${F.fmtEuro(f.dailyEnergyCost, 2)}`)}
      ${kpi('Résultat / jour', F.fmtSignedEuro(f.dailyProfit), `Marge horaire : ${F.fmtSignedEuro(f.hourlyRevenue - f.hourlyOpex)} / h`, f.dailyProfit >= 0 ? 'good' : 'bad')}
    </div>
    ${card(cardTitle('Compte de résultat journalier', badge(`Jour ${m.day} en cours`, 'accent')) + `
      <div class="fin-table">
        <div class="fin-row"><span>Revenus des contrats actifs</span><b>${F.fmtEuro(f.dailyRevenue, 2)}</b></div>
        <div class="fin-row"><span>Revenus réalisés (qualité de service ${F.fmtPct(m.network.serviceFactor)})</span><b>${F.fmtEuro(f.realizedDailyRevenue, 2)}</b></div>
        <div class="fin-sep"></div>
        <div class="fin-row muted"><span>Loyer & charges immobilières</span><span>${F.fmtEuro(f.rentDaily, 2)}</span></div>
        <div class="fin-row muted"><span>Salaires</span><span>${F.fmtEuro(f.staffDaily, 2)}</span></div>
        <div class="fin-row muted"><span>Transit Internet</span><span>${F.fmtEuro(f.transitDaily, 2)}</span></div>
        <div class="fin-row muted"><span>Électricité (${F.fmtKw(m.power.demandKw * m.power.powerFactor)} × 24 h × ${RATES.electricityPerKwh} €/kWh)</span><span>${F.fmtEuro(f.dailyEnergyCost, 2)}</span></div>
        <div class="fin-row total"><span>Charges d’exploitation</span><b>${F.fmtEuro(f.dailyOpex, 2)}</b></div>
        <div class="fin-row total"><span>Résultat d’exploitation</span><b class="${f.dailyProfit >= 0 ? 'pos-text' : 'neg-text'}">${F.fmtSignedEuro(f.dailyProfit)}</b></div>
      </div>
      <div class="fin-cols">
        <div class="fin-sub"><span>Journée en cours</span><b>Revenus ${F.fmtEuro(accum.revenue || 0, 2)}</b><b>Charges ${F.fmtEuro(accum.opex || 0, 2)}</b><b>Investissements ${F.fmtEuro(accum.capex || 0, 2)}</b></div>
        <div class="fin-sub"><span>Depuis le début</span><b>Revenus ${F.fmtEuro(st.totalRevenue || 0, 2)}</b><b>Charges ${F.fmtEuro(st.totalOpex || 0, 2)}</b><b>Énergie ${F.fmtKwh(st.totalEnergyKwh || 0)} · ${st.repairs || 0} réparation(s)</b></div>
      </div>
    `)}
    ${card(cardTitle('Historique des journées', badge(`${state.history.length} jour${state.history.length > 1 ? 's' : ''} clôturé${state.history.length > 1 ? 's' : ''}`, 'ghost')) + chart + (rows ? `<div class="table-wrap"><table class="fin-hist"><thead><tr><th>Jour</th><th>Revenus</th><th>Charges</th><th>Capex</th><th>Résultat</th><th>Clients</th></tr></thead><tbody>${rows}</tbody></table></div>` : '') + `<p class="hint">Les clients réglés (${st.clientsServed || 0}) et perdus (${st.clientsLost || 0}) ainsi que les réparations (${st.repairs || 0}) sont comptabilisés dans les statistiques.</p>`)}
  `;
}

function viewSettings(ctx) {
  const { state, ui } = ctx;
  const q = state.settings?.quality || 'high';
  const saveInfo = ui.saveInfo || {};
  const io = ui.saveIo || '';
  const backend = ui.backend || { status: 'unknown', label: 'Non testé' };
  const opts = [['low', 'Basse (mobile modeste)'], ['medium', 'Moyenne'], ['high', 'Élevée'], ['ultra', 'Ultra']]
    .map(([v, l]) => `<option value="${v}" ${q === v ? 'selected' : ''}>${l}</option>`).join('');
  return `
    ${card(cardTitle('Affichage & performances') + `
      <div class="form-col">
        <label>Qualité graphique
          <select data-change="set-quality">${opts}</select>
        </label>
        <p class="hint">Basse : rendu 1×, sans ombres, idéal pour les appareils modestes. Élevée : ombres 2048 px et environnement PBR. Ultra : ombres 4096 px. Le changement est immédiat.</p>
        <label class="check"><input type="checkbox" data-change="set-labels" ${state.settings?.labels !== false ? 'checked' : ''}> Afficher les étiquettes de salles</label>
        <label class="check"><input type="checkbox" data-change="set-grid" ${state.settings?.grid !== false ? 'checked' : ''}> Afficher la grille au sol</label>
        <label>Nom de l’entreprise
          <input type="text" id="set-company" data-change="set-company" maxlength="40" value="${esc(state.company || 'NovaHost Datacenter')}">
        </label>
      </div>
    `)}
    ${card(cardTitle('Sauvegarde', badge(esc(backend.label || 'Inconnu'), backend.status === 'ok' ? 'ok' : backend.status === 'unavailable' ? 'warn' : 'ghost')) + `
      <div class="save-lines">
        <div class="fin-row"><span>Dernière sauvegarde locale</span><b>${esc(saveInfo.localAt || 'Jamais')}</b></div>
        <div class="fin-row"><span>Dernière sauvegarde serveur</span><b>${esc(saveInfo.remoteAt || 'Jamais')}</b></div>
        <div class="fin-row"><span>État du backend</span><b>${esc(backend.label || 'Inconnu')}</b></div>
      </div>
      <div class="btn-row">
        <button class="btn primary" data-action="save-now">💾 Sauvegarder maintenant</button>
        <button class="btn" data-action="export-save">⬇️ Exporter</button>
      </div>
      <p class="hint">La partie est sauvegardée automatiquement toutes les 15 s et à chaque action importante, dans le stockage local de l’appareil et sur le serveur lorsqu’il est disponible. Les sauvegardes survivent aux mises à jour du jeu (versionnement du format).</p>
      <label>Importer / exporter (JSON)
        <textarea id="save-io" rows="3" spellcheck="false" placeholder="Collez ici une sauvegarde puis cliquez sur Importer">${esc(io)}</textarea>
      </label>
      <div class="btn-row">
        <button class="btn" data-action="import-save">⬆️ Importer le JSON</button>
        <button class="btn danger-outline" data-action="reset-game">♻️ Réinitialiser la partie</button>
      </div>
    `)}
    ${card(cardTitle('Commandes') + `
      <div class="help-grid">
        <div><b>Caméra</b><span>Clic gauche / 1 doigt : orbite · Molette / pincement : zoom · Clic droit / 2 doigts : déplacer · ZQSD / WASD / flèches : déplacement · E / C : pivoter la caméra</span></div>
        <div><b>Placement</b><span>Bouton « Acheter & placer », puis clic sur la scène · R : pivoter l’aperçu · Entrée : valider · Échap : annuler</span></div>
        <div><b>Câblage</b><span>Onglet Réseau → « Mode câblage », ou fiche équipement → 🔗 · Cliquez un port source puis un port compatible (dans la scène 3D ou dans la liste)</span></div>
        <div><b>Caméra rapide</b><span>Boutons 🎥 en haut de la vue : vue d’ensemble, vue de dessus, recentrer sur la sélection</span></div>
      </div>
    `)}
    ${card(cardTitle('À propos') + `<p class="hint">DataCenter Simulator 3D · version 0.1.0 · simulation et gestion de datacenter en 3D temps réel (Three.js / Vite / Node.js / SQLite / Capacitor).</p>`)}
  `;
}

// ---------------------------------------------------------------- Inspecteur
function rackElevation(state, rack) {
  const rc = CATALOG_BY_ID[rack.catalogId];
  const cap = rc?.capacityU || 42;
  const occ = occupancyOfRack(state, rack.id);
  const rows = [];
  let u = cap;
  let guard = 0;
  while (u >= 1 && guard++ < 60) {
    const occId = occ.get(u);
    if (occId) {
      const oe = getEquipment(state, occId);
      const oc = oe ? CATALOG_BY_ID[oe.catalogId] : null;
      const h = Math.min(u, Math.max(1, oc?.u || 1));
      const st = F.statusOf(oe, null);
      rows.push(`<button class="u-slot used ${st.key === 'failed' ? 'failed' : ''}" data-action="select-eq" data-eq="${oe.id}" title="U${u - h + 1}–${u} · ${esc(oc?.short || '')} · ${st.label}"><span class="u-num">U${u - h + 1}${h > 1 ? `–${u}` : ''}</span><span class="u-name">${F.catalogIcon(oc)} ${esc(oc?.short || oc?.name || '')}</span></button>`);
      u -= h;
    } else {
      rows.push(`<div class="u-slot free"><span class="u-num">U${u}</span><span class="u-name">libre</span></div>`);
      u -= 1;
    }
  }
  return `<div class="rack-elevation">${rows.join('')}</div>`;
}

function portSummary(state, eq, c) {
  const ports = c.ports || [];
  if (!ports.length) return '';
  const used = new Set();
  const partner = new Map();
  for (const cab of state.cables) {
    for (const [self, other] of [[cab.a, cab.b], [cab.b, cab.a]]) {
      if (self.equipmentId === eq.id) {
        used.add(self.portId);
        const op = findPort(state, other);
        partner.set(self.portId, op ? `${op.catalog.short || op.catalog.name} · ${op.port.label || op.port.id}` : '?');
      }
    }
  }
  const chips = ports.map((p) => {
    const isUsed = used.has(p.id);
    const title = isUsed ? `${p.label} → ${partner.get(p.id)}` : `${p.label} (libre)`;
    return `<span class="port-chip ${isUsed ? 'used' : 'free'}" title="${esc(title)}">${esc(p.id.toUpperCase())}</span>`;
  }).join('');
  return card(cardTitle('Ports', badge(`${ports.length - used.size} libre${ports.length - used.size > 1 ? 's' : ''} / ${ports.length}`, used.size >= ports.length ? 'warn' : 'ok')) + `<div class="port-grid">${chips}</div>` + `<p class="hint">Passez en mode câblage pour relier un port libre.</p>`);
}

export function viewInspector(ctx) {
  const { state, metrics: m, ui } = ctx;
  const eq = getEquipment(state, ui.selectedId);
  if (!eq) return emptyState('Équipement introuvable.');
  const c = CATALOG_BY_ID[eq.catalogId];
  if (!c) return emptyState('Équipement invalide.');
  const em = m.equipment[eq.id] || {};
  const st = F.statusOf(eq, em);
  const room = state.rooms.find((r) => r.id === eq.roomId);
  const rt = room ? ROOM_TYPES[room.type] : null;
  const rack = eq.rackId ? getEquipment(state, eq.rackId) : null;
  const rc = rack ? CATALOG_BY_ID[rack.catalogId] : null;
  const repairCost = repairCostFor(eq);
  const needRepair = eq.status === 'failed' || (eq.durability ?? 100) < 99.5;
  const refund = Math.round((c.price || 0) * RATES.sellRefund);
  const facts = [];
  if (em.perf != null) facts.push(['Performance', F.fmtPct(em.perf)]);
  if (em.demandPowerKw != null) facts.push(['Puissance appelée', F.fmtKw(em.demandPowerKw)]);
  if (em.tempC != null) facts.push(['Température équipement', F.fmtTemp(em.tempC)]);
  if (em.thermalFactor != null && em.thermalFactor < 0.999) facts.push(['Facteur thermique', F.fmtPct(em.thermalFactor)]);
  if (em.rackFactor != null && em.rackFactor < 0.999) facts.push(['Facteur circuit baie', F.fmtPct(em.rackFactor)]);
  if (c.capacity) facts.push(['Capacité', `${F.fmtNum(c.capacity, 0)} u.`]);
  if (c.storageTb) facts.push(['Stockage', `${c.storageTb} To`]);
  if (c.throughputMbps) facts.push(['Débit de commutation', F.fmtMbps(c.throughputMbps * (0.55 + 0.45 * (eq.durability ?? 100) / 100))]);
  if (c.bandwidthMbps) facts.push(['Débit d’arrivée', F.fmtMbps(c.bandwidthMbps)]);
  if (c.coolingKw) facts.push(['Capacité de froid', F.fmtKw(c.coolingKw)]);
  if (c.supplyKw) facts.push(['Puissance fournie', F.fmtKw(c.supplyKw)]);
  if (c.batteryKwh) facts.push(['Stockage batteries', F.fmtKwh(c.batteryKwh)]);
  if (c.pduKw) facts.push(['Capacité du circuit', F.fmtKw(c.pduKw)]);
  facts.push(['Durabilité', `${F.fmtNum(eq.durability ?? 100, 1)} %`]);
  if (c.ports?.length) facts.push(['Joignabilité Internet', em.connected ? 'Oui' : 'Non']);
  if (c.price) facts.push(['Valeur neuve', F.fmtEuro(c.price)]);
  const specRows = c.specs ? Object.entries(c.specs).map(([k, v]) => {
    const names = { cpu: 'Processeur', ram: 'Mémoire', storage: 'Stockage', net: 'Réseau', gpu: 'GPU' };
    return `<div class="fin-row"><span>${names[k] || k}</span><b>${esc(v)}</b></div>`;
  }).join('') : '';
  const rackInfo = (() => {
    if (c.kind !== 'rack') return '';
    const rm = m.racks[eq.id];
    const occ = occupancyOfRack(state, eq.id);
    const usedU = occ.size;
    const capU = c.capacityU || 0;
    return card(cardTitle('Baie & circuit', badge(`${usedU} / ${capU} U occupés`, usedU >= capU ? 'warn' : 'ok')) + `
      ${F.meter((usedU / Math.max(capU, 1)) * 100, usedU >= capU ? 'danger' : 'ok')}
      <div class="fin-table">
        <div class="fin-row"><span>Charge électrique</span><b>${rm ? `${F.fmtKw(rm.drawKw)} / ${F.fmtKw(rm.capKw)}` : '—'}</b></div>
        <div class="fin-row"><span>PDU installé(s)</span><b>${rm?.hasPdu ? 'Oui' : 'Non (circuit de base 3,2 kW)'}</b></div>
      </div>
      <p class="hint">Cliquez un équipement dans l’élévation pour l’inspecter.</p>
      ${rackElevation(state, eq)}
    `);
  })();
  const mountedInfo = rack ? `<div class="parent-link"><button class="link-btn" data-action="select-eq" data-eq="${rack.id}">↳ Monté dans ${esc(rc?.short || 'baie')} (U${eq.slotU}–${(eq.slotU || 1) + Math.max(1, c.u || 1) - 1})</button></div>` : '';
  const actions = `<div class="action-grid">
    <button class="btn" data-action="focus-eq" data-eq="${eq.id}">🎯 Recentrer</button>
    ${c.category !== 'rack' ? `<button class="btn" data-action="power-toggle" data-eq="${eq.id}" ${eq.status === 'failed' ? 'disabled' : ''}>${eq.on === false ? '▶️ Sous tension' : '⏸️ Hors tension'}</button>` : ''}
    ${c.ports?.length ? `<button class="btn accent" data-action="cable-start" data-eq="${eq.id}">🔗 Câbler</button>` : ''}
    ${eq.rackId ? '' : `<button class="btn" data-action="rotate-eq" data-eq="${eq.id}">🔄 Pivoter 90°</button>`}
    ${needRepair ? `<button class="btn warn" data-action="repair-eq" data-eq="${eq.id}">🛠️ Réparer — ${F.fmtEuro(repairCost)}</button>` : ''}
    <button class="btn danger-outline" data-action="remove-eq" data-eq="${eq.id}">🗑️ Démonter (+${F.fmtEuro(refund)})</button>
  </div>`;
  const statusHint = st.key === 'failed' ? `<div class="alert alert-danger"><span class="alert-dot"></span><span>Équipement en panne : il ne produit plus rien et ne refroidit plus. Réparez-le (${F.fmtEuro(repairCost)}) ou recrutez un technicien.</span></div>`
    : eq.on === false ? `<div class="alert alert-info"><span class="alert-dot"></span><span>Équipement hors tension : il ne consomme plus et ne fournit plus de service.</span></div>`
    : st.key === 'worn' || st.key === 'wearing' ? `<div class="alert alert-warn"><span class="alert-dot"></span><span>Usure avancée (${F.fmtNum(eq.durability, 1)} %) : performances réduites, panne probable. Réparation : ${F.fmtEuro(repairCost)}.</span></div>` : '';
  return `
    <div class="inspector-head">
      <span class="inspector-icon">${F.catalogIcon(c)}</span>
      <div class="inspector-title"><h3>${esc(c.name)}</h3><div class="shop-meta">${badge(F.CATEGORY_NAMES[c.category] || c.category, 'neutral')} ${badge(st.label, st.cls)}</div></div>
    </div>
    ${mountedInfo}
    <p class="hint">${esc(c.desc)}</p>
    ${statusHint}
    ${actions}
    ${card(cardTitle('Caractéristiques', badge(rt ? `${rt.icon} ${esc(room?.name || '')}` : '', 'ghost')) + `<div class="fin-table">${facts.map(([k, v]) => `<div class="fin-row"><span>${k}</span><b>${v}</b></div>`).join('')}</div>` + (specRows ? `<div class="fin-sep"></div><div class="fin-table">${specRows}</div>` : ''))}
    ${rackInfo}
    ${portSummary(state, eq, c)}
  `;
}

// ------------------------------------------------------------------ Câblage
function usedPorts(state, eqId) {
  const set = new Set();
  for (const cab of state.cables) {
    if (cab.a.equipmentId === eqId) set.add(cab.a.portId);
    if (cab.b.equipmentId === eqId) set.add(cab.b.portId);
  }
  return set;
}

function portTypeName(type) {
  return { rj45: 'RJ45', sfp: 'SFP+', wan: 'WAN' }[type] || type;
}
function portTypeIcon(type) {
  return { rj45: '🟦', sfp: '🟨', wan: '🟧' }[type] || '🔌';
}

export function freePortCount(state, eq, c) {
  const used = usedPorts(state, eq.id);
  return (c.ports || []).filter((p) => !used.has(p.id)).length;
}

export function viewCabling(ctx) {
  const { state, ui } = ctx;
  const cb = ui.cabling || { sourceEqId: null, sourcePortId: null, targetEqId: null };
  const srcEq = cb.sourceEqId ? getEquipment(state, cb.sourceEqId) : null;
  const srcC = srcEq ? CATALOG_BY_ID[srcEq.catalogId] : null;
  const tgtEq = cb.targetEqId ? getEquipment(state, cb.targetEqId) : null;
  const tgtC = tgtEq ? CATALOG_BY_ID[tgtEq.catalogId] : null;

  if (!srcEq) {
    const candidates = state.equipment.filter((eq) => {
      const c = CATALOG_BY_ID[eq.catalogId];
      return c?.ports?.length && freePortCount(state, eq, c) > 0;
    });
    const rows = candidates.map((eq) => {
      const c = CATALOG_BY_ID[eq.catalogId];
      const free = freePortCount(state, eq, c);
      return `<button class="pick-row" data-action="cable-source-eq" data-eq="${eq.id}">
        <span class="eq-icon">${F.catalogIcon(c)}</span>
        <span class="eq-info"><b>${esc(c.short || c.name)}</b><small>${free} port${free > 1 ? 's' : ''} libre${free > 1 ? 's' : ''} sur ${c.ports.length} · ${esc(state.rooms.find((r) => r.id === eq.roomId)?.name || '')}</small></span>
        <span class="chevron">›</span>
      </button>`;
    }).join('');
    return `
      <p class="hint">Étape 1 · Choisissez l’équipement de départ du câble (celui qui possède un port libre), dans la liste ci-dessous ou directement dans la scène 3D.</p>
      <div class="alert alert-info"><span class="alert-dot"></span><span>Câblez d’abord l’arrivée opérateur vers le port WAN d’un routeur ou d’un pare-feu, puis reliez routeur/switch et serveurs. Un serveur n’est en ligne que s’il est joignable depuis Internet.</span></div>
      <div class="pick-list">${rows || emptyState('Aucun port libre sur le parc installé.', '🔌')}</div>
      <div class="btn-row"><button class="btn ghost" data-action="cable-cancel">Annuler</button></div>
    `;
  }

  const srcFree = usedPorts(state, srcEq.id);
  const srcPortChips = (srcC.ports || []).map((p) => {
    const used = srcFree.has(p.id);
    const active = cb.sourcePortId === p.id;
    return `<button class="port-btn ${used ? 'used' : ''} ${active ? 'active' : ''}" data-action="cable-source-port" data-port="${p.id}" ${used ? 'disabled' : ''} title="${esc(p.label)}${used ? ' (déjà occupé)' : ''}">${portTypeIcon(p.type)} ${esc(p.id.toUpperCase())}<small>${portTypeName(p.type)}</small></button>`;
  }).join('');

  let step2 = '';
  if (!cb.sourcePortId) {
    step2 = `<p class="hint">Étape 2 · Sélectionnez le port de départ sur <b>${F.catalogIcon(srcC)} ${esc(srcC.short || srcC.name)}</b> (dans la scène 3D ou ci-dessous).</p>`;
  } else {
    const srcPort = (srcC.ports || []).find((p) => p.id === cb.sourcePortId);
    step2 = `<div class="cable-picked"><span>Port source : <b>${esc(srcC.short || srcC.name)} · ${esc(srcPort?.label || cb.sourcePortId)}</b></span><button class="btn-mini" data-action="cable-reset-source-port" title="Changer de port source">✎</button></div>`;
    if (!tgtEq) {
      const others = state.equipment.filter((eq) => eq.id !== srcEq.id && CATALOG_BY_ID[eq.catalogId]?.ports?.length);
      const scored = others.map((eq) => {
        const c = CATALOG_BY_ID[eq.catalogId];
        let okPorts = 0;
        let firstOk = null;
        let firstReason = '';
        for (const p of c.ports) {
          const res = canConnectCable(state, { equipmentId: srcEq.id, portId: cb.sourcePortId }, { equipmentId: eq.id, portId: p.id });
          if (res.ok) { okPorts++; if (!firstOk) firstOk = p; } else if (!firstReason) firstReason = res.reason;
        }
        return { eq, c, okPorts, firstOk, firstReason };
      }).sort((a, b) => b.okPorts - a.okPorts);
      const rows = scored.map(({ eq, c, okPorts, firstReason }) => `<button class="pick-row" data-action="cable-target-eq" data-eq="${eq.id}" ${okPorts ? '' : 'disabled'}>
          <span class="eq-icon">${F.catalogIcon(c)}</span>
          <span class="eq-info"><b>${esc(c.short || c.name)}</b><small>${okPorts ? `${okPorts} port${okPorts > 1 ? 's' : ''} compatible${okPorts > 1 ? 's' : ''}` : `Aucun port compatible${firstReason ? ` — ${esc(firstReason)}` : ''}`} · ${esc(state.rooms.find((r) => r.id === eq.roomId)?.name || '')}</small></span>
          <span class="chevron">›</span>
        </button>`).join('');
      step2 += `<p class="hint">Étape 3 · Choisissez l’équipement de destination (dans la scène 3D ou ci-dessous).</p><div class="pick-list">${rows || emptyState('Aucun autre équipement avec ports.', '🔌')}</div>`;
    } else {
      const rows = (tgtC.ports || []).map((p) => {
        const res = canConnectCable(state, { equipmentId: srcEq.id, portId: cb.sourcePortId }, { equipmentId: tgtEq.id, portId: p.id });
        return `<button class="port-btn ${res.ok ? '' : 'used'}" data-action="cable-target-port" data-port="${p.id}" ${res.ok ? '' : 'disabled'} title="${esc(res.ok ? `Relier à ${p.label}` : res.reason)}">${portTypeIcon(p.type)} ${esc(p.id.toUpperCase())}<small>${res.ok ? portTypeName(p.type) : esc(res.reason)}</small></button>`;
      }).join('');
      step2 += `<p class="hint">Étape 4 · Choisissez le port de destination sur <b>${F.catalogIcon(tgtC)} ${esc(tgtC.short || tgtC.name)}</b> (scène 3D ou ci-dessous).</p><div class="port-grid">${rows}</div>`;
    }
  }

  return `
    <div class="cable-wizard">
      <div class="cable-step">
        <div class="step-head"><span class="eq-icon">${F.catalogIcon(srcC)}</span><div class="eq-info"><b>${esc(srcC.short || srcC.name)}</b><small>Départ · ${esc(state.rooms.find((r) => r.id === srcEq.roomId)?.name || '')}</small></div><button class="btn-mini" data-action="cable-reset-source" title="Changer d’équipement de départ">✎</button></div>
        ${!cb.sourcePortId ? `<div class="port-grid">${srcPortChips}</div>` : ''}
      </div>
      ${step2}
      ${cb.sourcePortId && cb.targetEqId ? `<button class="btn ghost small" data-action="cable-reset-target">← Changer d’équipement cible</button>` : ''}
      <div class="btn-row"><button class="btn ghost" data-action="cable-cancel">Annuler le câblage</button></div>
    </div>
  `;
}

// ------------------------------------------------------------- Dispatch vues
export function renderView(ctx) {
  if (ctx.ui.cabling) return viewCabling(ctx);
  if (ctx.ui.selectedId) return viewInspector(ctx);
  switch (ctx.ui.tab) {
    case 'shop': return viewShop(ctx);
    case 'rooms': return viewRooms(ctx);
    case 'inventory': return viewInventory(ctx);
    case 'network': return viewNetwork(ctx);
    case 'power': return viewPower(ctx);
    case 'thermal': return viewThermal(ctx);
    case 'clients': return viewClients(ctx);
    case 'staff': return viewStaff(ctx);
    case 'finance': return viewFinance(ctx);
    case 'settings': return viewSettings(ctx);
    case 'dashboard':
    default: return viewDashboard(ctx);
  }
}
