// Point d'entrée de l'application : état, boucle de simulation, scène 3D,
// interface, actions utilisateur, câblage, placement et sauvegarde.
import './styles.css';
import {
  CATALOG_BY_ID, CABLE_TYPES, ROOM_TYPES, RATES,
  createInitialState, normalizeState, parseSave, serializeSave,
  computeMetrics, tick, currentDay, xpForLevel,
  acceptOffer, declineOffer, hireTechnician, fireStaff, refillGenerator, triggerOutage,
  repairEquipment, buildRoom, resizeRoom, removeRoom,
  placeEquipment, removeEquipment, toggleEquipmentPower, rotateEquipment,
  addCable, removeCable, findPort, portIsUsed, getEquipment, appendLedger,
  roomCost, repairCostFor
} from './game/index.js';
import { SceneManager } from './three/scene.js';
import { TABS, freePortCount } from './ui/views.js';
import * as F from './ui/format.js';
import {
  $, showToast, buildNav, updateNav, updateTopbar, updatePlacementBar, updateCablingBar,
  renderPanel, updateHoverTip, positionHoverTip, hideHoverTip
} from './ui/dom.js';

const SAVE_KEY = 'datacenter-sim-3d.save.v1';
const API_BASE = (import.meta && import.meta.env && import.meta.env.VITE_API_BASE) || '';
const HOURS_PER_SECOND = 0.1; // 6 minutes de jeu par seconde réelle à vitesse 1×
const AUTO_TABS = new Set(['dashboard', 'shop', 'inventory', 'network', 'power', 'thermal', 'clients', 'staff', 'finance']);
const VALID_QUALITIES = ['low', 'medium', 'high', 'ultra'];
const nowMs = () => performance.now();

const ui = {
  tab: 'dashboard',
  shopCat: 'all',
  selectedId: null,
  panelHidden: false,
  roomDraft: null,
  cabling: null,
  cablingReturn: null,
  placement: null,
  panelWasHidden: false,
  saveIo: '',
  saveInfo: { localAt: null, remoteAt: null },
  backend: { status: 'unknown', label: 'Backend non testé', cls: 'ghost' },
  lastSpeed: 1
};

let state = null;
let metrics = null;
let scene = null;
let pointerDown = false;
let lastInteraction = nowMs();
let lastFrame = nowMs();
let lastDyn = 0;
let lastAutoSave = nowMs();
let lastAutoPanel = 0;
let pendingPanelRefresh = false;
let remoteBusy = false;
let remoteQueued = false;

// ------------------------------------------------------------- Sauvegarde
function remoteEnabled() {
  return !!API_BASE || location.protocol === 'http:' || location.protocol === 'https:';
}

async function fetchWithTimeout(url, options = {}, ms = 3000) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  try {
    return await fetch(url, { ...options, signal: ctrl.signal });
  } finally {
    clearTimeout(timer);
  }
}

function formatTime(iso) {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  return d.toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

async function loadState() {
  const saveInfo = {};
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      const st = normalizeState(parsed);
      if (parsed?.savedAt) saveInfo.localAt = formatTime(parsed.savedAt);
      return { state: st, saveInfo, source: 'local' };
    }
  } catch (err) {
    console.warn('Sauvegarde locale illisible', err);
  }
  if (remoteEnabled()) {
    try {
      const res = await fetchWithTimeout(`${API_BASE}/api/save`, {}, 2500);
      if (res.ok) {
        const data = await res.json();
        if (data?.save) {
          const st = normalizeState(data.save);
          if (data.savedAt) saveInfo.remoteAt = formatTime(data.savedAt);
          return { state: st, saveInfo, source: 'remote' };
        }
      }
    } catch { /* backend absent : on démarre une nouvelle partie */ }
  }
  return { state: createInitialState(), saveInfo, source: 'new' };
}

function doSave({ remote = true } = {}) {
  if (!state) return false;
  let text;
  try {
    text = serializeSave(state);
  } catch (err) {
    console.warn('Sérialisation impossible', err);
    return false;
  }
  try {
    localStorage.setItem(SAVE_KEY, text);
    ui.saveInfo.localAt = formatTime(state.lastSavedAt || new Date().toISOString());
  } catch (err) {
    console.warn('Sauvegarde locale impossible', err);
  }
  if (remote && remoteEnabled()) pushRemote(text);
  return true;
}

function scheduleSave() {
  if (scheduleSave.timer) return;
  scheduleSave.timer = setTimeout(() => {
    scheduleSave.timer = null;
    doSave();
  }, 900);
}

async function pushRemote(text) {
  if (remoteBusy) { remoteQueued = true; return; }
  remoteBusy = true;
  try {
    const res = await fetchWithTimeout(`${API_BASE}/api/save`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: text
    }, 5000);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    if (!data?.ok) throw new Error('Sauvegarde refusée par le serveur');
    ui.saveInfo.remoteAt = formatTime(data.savedAt || new Date().toISOString());
    setBackend('ok');
  } catch (err) {
    setBackend('unavailable');
  } finally {
    remoteBusy = false;
    if (remoteQueued) {
      remoteQueued = false;
      scheduleSave();
    }
  }
}

function setBackend(mode) {
  if (mode === true || mode === 'ok') {
    ui.backend = { status: 'ok', label: 'Serveur connecté — sauvegarde distante active', cls: 'ok' };
  } else if (mode === 'offline') {
    ui.backend = { status: 'offline', label: 'Mode embarqué — sauvegarde locale', cls: 'ghost' };
  } else {
    ui.backend = { status: 'unavailable', label: 'Serveur injoignable — sauvegarde locale', cls: 'warn' };
  }
  const badge = $('backend-dot');
  if (badge) badge.className = `backend-dot ${ui.backend.status}`;
}

async function checkBackend() {
  if (!remoteEnabled()) { setBackend('offline'); return; }
  try {
    const res = await fetchWithTimeout(`${API_BASE}/api/health`, {}, 2500);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    if (!data?.ok) throw new Error('Réponse invalide');
    setBackend('ok');
  } catch {
    setBackend('unavailable');
  }
}

// ------------------------------------------------------------ Scène & boucle
function initScene() {
  const container = $('scene-container');
  try {
    scene = new SceneManager(container, {
      onClick: onSceneClick,
      onPortClick: onPortClick,
      onPlacementChange: onPlacementChange,
      onHover: onHover,
      onHoverMove: (x, y) => positionHoverTip(x, y)
    });
    scene.start();
  } catch (err) {
    console.error('Initialisation 3D impossible', err);
    scene = null;
    container.innerHTML = '';
    $('scene-fallback').hidden = false;
    const msg = $('scene-fallback-msg');
    if (msg) msg.textContent = `Le rendu 3D n’a pas pu démarrer (${err?.message || 'WebGL indisponible'}). La gestion reste accessible dans le panneau.`;
  }
}

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.5, Math.max(0, (now - lastFrame) / 1000));
  lastFrame = now;
  const speed = Number(state?.speed) || 0;
  if (speed > 0 && dt > 0 && state) {
    const events = [];
    try {
      const beforeDay = currentDay(state);
      tick(state, dt * HOURS_PER_SECOND * speed, Math.random, events);
      if (currentDay(state) !== beforeDay) pendingPanelRefresh = true;
    } catch (err) {
      console.error('Erreur de simulation', err);
    }
    if (events.length) {
      handleEvents(events);
      pendingPanelRefresh = true;
    }
  }
  if (now - lastDyn > 180) {
    lastDyn = now;
    try { metrics = computeMetrics(state); } catch (err) { console.error(err); }
    updateTopbar(state, metrics);
    if (scene) scene.updateDynamic(state, metrics);
    updateCablingBar(ui.cabling);
    const active = document.activeElement;
    const typing = active && ['INPUT', 'TEXTAREA', 'SELECT'].includes(active.tagName);
    const idle = !pointerDown && !typing && now - lastInteraction > 700;
    const overlayOpen = !!ui.placement || !!ui.cabling;
    const livePanel = AUTO_TABS.has(ui.tab) || !!ui.selectedId;
    if (now - lastAutoPanel > 1200 && idle && !overlayOpen && (pendingPanelRefresh || livePanel)) {
      lastAutoPanel = now;
      pendingPanelRefresh = false;
      renderPanel(ctx(), false);
    }
  }
  if (now - lastAutoSave > 15000) {
    lastAutoSave = now;
    doSave();
  }
}

function handleEvents(events) {
  let saveSoon = false;
  for (const ev of events) {
    switch (ev.type) {
      case 'failure':
        showToast(`⚠️ Panne : ${ev.name} (${ev.reason}).`, 'danger', 5200);
        saveSoon = true; break;
      case 'fuel_empty':
        showToast('⛽ Réservoir du groupe électrogène vide !', 'danger', 5200);
        saveSoon = true; break;
      case 'power_restored':
        showToast('✅ Alimentation secteur rétablie.', 'success');
        saveSoon = true; break;
      case 'repaired':
        showToast(`🛠️ ${ev.by} a réparé ${ev.name} (${F.fmtEuro(ev.cost, 2)}).`, 'success');
        saveSoon = true; break;
      case 'contract_end':
        showToast(`🤝 Contrat terminé : ${ev.name} (+15 XP).`, 'success', 5000);
        saveSoon = true; break;
      case 'client_churn':
        showToast(`💔 ${ev.name} a résilié son contrat.`, 'danger', 5200);
        saveSoon = true; break;
      case 'new_day': {
        const s = ev.summary || {};
        const profit = (s.revenue || 0) - (s.opex || 0);
        showToast(`📅 Jour ${ev.day} — revenus ${F.fmtEuro(s.revenue, 2)}, charges ${F.fmtEuro(s.opex, 2)}${s.capex ? `, invest. ${F.fmtEuro(s.capex)}` : ''}${s.penalty ? `, pénalités ${F.fmtEuro(s.penalty, 2)}` : ''}.`, profit >= 0 ? 'info' : 'warn', 5200);
        saveSoon = true; break;
      }
      default: break;
    }
  }
  if (saveSoon) scheduleSave();
}

// ----------------------------------------------------------- Contexte & rendu
function ctx() {
  return { state, metrics, ui };
}

function updateAll(resetScroll = true) {
  try { metrics = computeMetrics(state); } catch (err) { console.error(err); }
  if (scene) {
    scene.renderAll(state, { selectedId: ui.selectedId });
    applyCablingVisuals();
  }
  renderPanel(ctx(), resetScroll);
  updateTopbar(state, metrics);
  updateNav(ui);
  updateHud();
}

function updateHud() {
  updatePlacementBar(ui.placement);
  updateCablingBar(ui.cabling);
  const app = $('app');
  if (app) app.classList.toggle('panel-hidden', ui.panelHidden);
  const btn = $('hud-panel-btn');
  if (btn) {
    btn.textContent = ui.panelHidden ? '▤' : '▣';
    btn.title = ui.panelHidden ? 'Afficher le panneau de gestion' : 'Masquer le panneau de gestion';
  }
  const focusBtn = $('hud-focus');
  if (focusBtn) focusBtn.disabled = !ui.selectedId || !!ui.cabling;
}

function setPanelHidden(hidden) {
  ui.panelHidden = !!hidden;
  $('app').classList.toggle('panel-hidden', ui.panelHidden);
  updateHud();
}

function selectEquipment(eqId) {
  if (!getEquipment(state, eqId)) return;
  if (ui.cabling) cancelCabling(false);
  if (ui.placement) cancelPlacement(false);
  const changed = ui.selectedId !== eqId;
  ui.selectedId = eqId;
  lastInteraction = nowMs();
  updateAll(changed ? true : false);
}

// ------------------------------------------------------------------ Câblage
function usedPortSet(eqId) {
  const set = new Set();
  for (const cab of state.cables) {
    if (cab.a.equipmentId === eqId) set.add(cab.a.portId);
    if (cab.b.equipmentId === eqId) set.add(cab.b.portId);
  }
  return set;
}

function applyCablingVisuals() {
  if (!scene) return;
  const cb = ui.cabling;
  if (!cb || !cb.sourceEqId) { scene.clearPortMarkers(); return; }
  const src = getEquipment(state, cb.sourceEqId);
  if (!src) { ui.cabling = null; scene.clearPortMarkers(); return; }
  if (!cb.sourcePortId) {
    scene.showPortMarkers(state, cb.sourceEqId, usedPortSet(cb.sourceEqId), null);
    scene.setPortPick(state, cb.sourceEqId);
    return;
  }
  if (!cb.targetEqId) {
    scene.showPortMarkers(state, cb.sourceEqId, usedPortSet(cb.sourceEqId), cb.sourcePortId);
    scene.setPortPick(null);
    scene.renderer.domElement.style.cursor = '';
    return;
  }
  const tgt = getEquipment(state, cb.targetEqId);
  if (!tgt) { cb.targetEqId = null; applyCablingVisuals(); return; }
  scene.showPortMarkers(state, cb.targetEqId, usedPortSet(cb.targetEqId), null);
  scene.setPortPick(state, cb.targetEqId);
}

function startCabling(eqId) {
  if (ui.placement) cancelPlacement(false);
  ui.cablingReturn = ui.selectedId;
  ui.selectedId = null;
  ui.cabling = { sourceEqId: eqId || null, sourcePortId: null, targetEqId: null };
  setPanelHidden(false);
  lastInteraction = nowMs();
  updateAll(true);
}

function cancelCabling(restore = true) {
  if (!ui.cabling) return;
  ui.cabling = null;
  if (scene) { scene.clearPortMarkers(); }
  if (restore && ui.cablingReturn) ui.selectedId = ui.cablingReturn;
  ui.cablingReturn = null;
  lastInteraction = nowMs();
  updateAll(true);
}

function chooseSourcePort(portId) {
  const cb = ui.cabling;
  if (!cb || !cb.sourceEqId || cb.sourcePortId) return;
  const p = findPort(state, { equipmentId: cb.sourceEqId, portId });
  if (!p) { showToast('Port introuvable.', 'danger'); return; }
  if (portIsUsed(state, cb.sourceEqId, portId)) { showToast('Ce port est déjà occupé.', 'warn'); return; }
  cb.sourcePortId = portId;
  cb.targetEqId = null;
  lastInteraction = nowMs();
  updateAll(true);
}

function setCablingTarget(eqId) {
  const cb = ui.cabling;
  if (!cb || !cb.sourcePortId) return;
  if (eqId === cb.sourceEqId) return;
  const eq = getEquipment(state, eqId);
  const c = eq && CATALOG_BY_ID[eq.catalogId];
  if (!c?.ports?.length) { showToast('Cet équipement ne possède pas de ports.', 'warn'); return; }
  cb.targetEqId = eqId;
  lastInteraction = nowMs();
  updateAll(true);
}

function chooseTargetPort(portId) {
  const cb = ui.cabling;
  if (!cb || !cb.sourcePortId || !cb.targetEqId) return;
  const res = addCable(state,
    { equipmentId: cb.sourceEqId, portId: cb.sourcePortId },
    { equipmentId: cb.targetEqId, portId });
  if (!res.ok) { showToast(res.reason || 'Câblage impossible.', 'danger'); return; }
  const ct = CABLE_TYPES[res.cable.type];
  const pa = findPort(state, res.cable.a), pb = findPort(state, res.cable.b);
  appendLedger(state, 'success', `Câble ${ct?.name || res.cable.type} installé : ${pa?.catalog.short || '?'} ${pa?.port.label || ''} ↔ ${pb?.catalog.short || '?'} ${pb?.port.label || ''}.`);
  showToast(`🔗 Câble ${ct?.name || ''} installé.`, 'success');
  const targetId = cb.targetEqId;
  ui.cabling = null;
  ui.cablingReturn = null;
  ui.selectedId = targetId;
  if (scene) scene.clearPortMarkers();
  lastInteraction = nowMs();
  updateAll(true);
  scheduleSave();
}

function onPortClick({ eqId, portId }) {
  lastInteraction = nowMs();
  const cb = ui.cabling;
  if (!cb) return;
  if (!cb.sourcePortId && eqId === cb.sourceEqId) { chooseSourcePort(portId); return; }
  if (cb.sourcePortId && cb.targetEqId === eqId) { chooseTargetPort(portId); }
}

function onSceneClick(payload) {
  lastInteraction = nowMs();
  if (ui.cabling) {
    const cb = ui.cabling;
    const eqId = payload?.eqId || null;
    if (!cb.sourcePortId) {
      if (eqId && eqId !== cb.sourceEqId) {
        const eq = getEquipment(state, eqId);
        const c = eq && CATALOG_BY_ID[eq.catalogId];
        if (!c?.ports?.length) { showToast('Cet équipement ne possède pas de ports.', 'warn'); return; }
        if (freePortCount(state, eq, c) <= 0) { showToast('Cet équipement n’a plus de port libre.', 'warn'); return; }
        cb.sourceEqId = eqId;
        cb.targetEqId = null;
        updateAll(true);
      }
      return;
    }
    if (!cb.targetEqId) {
      if (eqId && eqId !== cb.sourceEqId) setCablingTarget(eqId);
      else if (eqId === cb.sourceEqId) showToast('Choisissez le port source dans la liste à droite ou cliquez directement sur l’un de ses ports.', 'info', 3200);
      return;
    }
    if (eqId && eqId !== cb.sourceEqId && eqId !== cb.targetEqId) setCablingTarget(eqId);
    return;
  }
  if (payload?.placement) { attemptConfirmPlacement(); return; }
  if (payload?.eqId) {
    if (ui.selectedId !== payload.eqId) selectEquipment(payload.eqId);
  } else if (ui.selectedId) {
    ui.selectedId = null;
    lastInteraction = nowMs();
    updateAll(true);
  }
}

function onHover(eqId, x, y) {
  if (ui.placement) { hideHoverTip(); return; }
  updateHoverTip(state, metrics, eqId, x, y, !!ui.cabling);
}

// ------------------------------------------------------------------ Placement
function onPlacementChange(payload) {
  ui.placement = payload || null;
  updatePlacementBar(ui.placement);
}

function startPlacement(catalogId) {
  if (!scene) { showToast('Rendu 3D indisponible : impossible de placer l’équipement.', 'danger'); return; }
  if (ui.cabling) cancelCabling(false);
  hideHoverTip();
  ui.cabling = null;
  ui.selectedId = null;
  ui.panelWasHidden = ui.panelHidden;
  const res = scene.startPlacement(state, catalogId);
  if (!res.ok) { showToast(res.reason || 'Placement impossible.', 'danger'); return; }
  ui.placement = scene.getPlacementPayload();
  setPanelHidden(true);
  lastInteraction = nowMs();
  renderPanel(ctx(), true);
  updateNav(ui);
  updateHud();
}

function cancelPlacement(restorePanel = true) {
  if (!ui.placement) return;
  if (scene) scene.cancelPlacement(true);
  ui.placement = null;
  updatePlacementBar(null);
  if (restorePanel) { setPanelHidden(false); updateHud(); }
  lastInteraction = nowMs();
}

function rotatePlacement() {
  if (!scene || !ui.placement) return;
  const res = scene.rotateGhost();
  if (!res.ok && res.reason) showToast(res.reason, 'warn');
}

function attemptConfirmPlacement() {
  if (!scene || !ui.placement) return;
  const payload = scene.getPlacementPayload();
  if (!payload?.valid) { showToast(payload?.reason || 'Emplacement invalide.', 'danger'); return; }
  const req = scene.confirmPlacement();
  if (!req.ok) { showToast(req.reason || 'Placement impossible.', 'danger'); return; }
  const res = placeEquipment(state, req);
  if (!res.ok) { showToast(res.reason || 'Placement impossible.', 'danger'); return; }
  const placed = res.equipment;
  const c = CATALOG_BY_ID[placed.catalogId];
  appendLedger(state, 'success', `${c?.name || 'Équipement'} installé (${F.fmtEuro(res.cost)}).`);
  scene.cancelPlacement(true);
  ui.placement = null;
  updatePlacementBar(null);
  setPanelHidden(false);
  ui.selectedId = placed.id;
  lastInteraction = nowMs();
  showToast(`✅ ${c?.name || 'Équipement'} installé.`, 'success', 3000);
  updateAll(true);
  scheduleSave();
  if (res.ok && c) {
    // Petit focus caméra sur l'équipement posé pour un retour visuel immédiat.
    if (!placed.rackId || true) scene.focusEquipment(state, placed.id);
  }
}

// ------------------------------------------------------------------- Actions
function handleAction(action, el) {
  lastInteraction = nowMs();
  switch (action) {
    case 'tab': {
      const tab = el.dataset.tab;
      if (!TABS.some((t) => t.id === tab)) return;
      if (ui.placement) cancelPlacement(false);
      if (ui.cabling) cancelCabling(false);
      ui.selectedId = null;
      ui.tab = tab;
      setPanelHidden(false);
      updateAll(true);
      return;
    }
    case 'toggle-panel':
      setPanelHidden(!ui.panelHidden);
      return;
    case 'inspector-close':
      ui.selectedId = null;
      updateAll(true);
      return;
    case 'cam-reset':
      if (scene) scene.resetView(state);
      return;
    case 'cam-top':
      if (scene) scene.topView(state);
      return;
    case 'cam-focus': {
      const id = el.dataset.eq || ui.selectedId;
      if (scene && id) scene.focusEquipment(state, id);
      return;
    }
    case 'set-speed': {
      const sp = Number(el.dataset.speed);
      if (sp === 0) {
        if ((state.speed || 0) > 0) { ui.lastSpeed = state.speed; state.speed = 0; }
        else { state.speed = ui.lastSpeed || 1; }
      } else {
        state.speed = sp;
        ui.lastSpeed = sp;
      }
      updateTopbar(state, metrics);
      scheduleSave();
      return;
    }
    case 'select-eq': {
      const id = el.dataset.eq;
      if (id) selectEquipment(id);
      return;
    }
    case 'focus-eq': {
      if (scene && el.dataset.eq) scene.focusEquipment(state, el.dataset.eq);
      return;
    }
    // ------------------------------------------------------------- Boutique
    case 'shop-cat':
      ui.shopCat = el.dataset.cat || 'all';
      renderPanel(ctx(), true);
      return;
    case 'buy':
      startPlacement(el.dataset.id);
      return;
    case 'rotate-ghost':
      rotatePlacement();
      return;
    case 'confirm-ghost':
      attemptConfirmPlacement();
      return;
    case 'cancel-ghost':
      cancelPlacement(true);
      return;
    // --------------------------------------------------------------- Salles
    case 'build-room': {
      syncRoomDraftFromDom();
      const d = ui.roomDraft || { type: 'server' };
      const res = buildRoom(state, { type: d.type, w: Number(d.w), d: Number(d.d), name: d.name });
      if (!res.ok) { showToast(res.reason || 'Construction impossible.', 'danger'); return; }
      appendLedger(state, 'success', `Salle « ${res.room.name} » construite (${F.fmtEuro(res.cost)}).`);
      showToast(`🏗️ Salle « ${res.room.name} » construite pour ${F.fmtEuro(res.cost)}.`, 'success');
      ui.roomDraft = null;
      updateAll(true);
      scheduleSave();
      if (scene) scene.resetView(state);
      return;
    }
    case 'resize-room': {
      const id = el.dataset.room;
      const w = Number($(`resize-w-${id}`)?.value);
      const d = Number($(`resize-d-${id}`)?.value);
      const res = resizeRoom(state, id, w, d);
      if (!res.ok) { showToast(res.reason || 'Redimensionnement impossible.', 'danger'); return; }
      const delta = res.cost;
      const suffix = delta > 0 ? ` · +${F.fmtEuro(delta)}` : delta < 0 ? ` · remboursé ${F.fmtEuro(-delta)}` : '';
      appendLedger(state, 'info', `Salle ${res.room.name} redimensionnée (${res.room.w} × ${res.room.d} m${suffix}).`);
      showToast(`📐 ${res.room.name} : ${res.room.w} × ${res.room.d} m${suffix}.`, 'success', 3000);
      updateAll(false);
      scheduleSave();
      return;
    }
    case 'remove-room': {
      const id = el.dataset.room;
      const room = state.rooms.find((r) => r.id === id);
      if (!room) return;
      if (!window.confirm(`Démolir la salle « ${room.name} » ?\n40 % du coût de construction vous sera remboursé.`)) return;
      const res = removeRoom(state, id);
      if (!res.ok) { showToast(res.reason || 'Démolition impossible.', 'danger'); return; }
      appendLedger(state, 'info', `Salle « ${room.name} » démolie : +${F.fmtEuro(res.refund)}.`);
      showToast(`Salle « ${room.name} » démolie · +${F.fmtEuro(res.refund)}`, 'info', 3000);
      updateAll(true);
      scheduleSave();
      return;
    }
    // ----------------------------------------------------------- Équipements
    case 'power-toggle': {
      const id = el.dataset.eq;
      const eq = getEquipment(state, id);
      if (!eq) return;
      const res = toggleEquipmentPower(state, id);
      if (!res.ok) { showToast(res.reason || 'Action impossible.', 'warn'); return; }
      const c = CATALOG_BY_ID[eq.catalogId];
      showToast(`${c?.short || 'Équipement'} ${eq.on ? 'remis sous tension' : 'mis hors tension'}.`, 'info', 2200);
      updateAll(false);
      scheduleSave();
      return;
    }
    case 'repair-eq': {
      const id = el.dataset.eq;
      const eq = getEquipment(state, id);
      if (!eq) return;
      const name = CATALOG_BY_ID[eq.catalogId]?.short || 'Équipement';
      const res = repairEquipment(state, id);
      if (!res.ok) { showToast(res.reason || 'Réparation impossible.', 'danger'); return; }
      appendLedger(state, 'success', `${name} réparé (${F.fmtEuro(res.cost, 2)}).`);
      showToast(`🛠️ ${name} réparé pour ${F.fmtEuro(res.cost, 2)}.`, 'success');
      updateAll(false);
      scheduleSave();
      return;
    }
    case 'rotate-eq': {
      const res = rotateEquipment(state, el.dataset.eq, 1);
      if (!res.ok) { showToast(res.reason || 'Rotation impossible.', 'warn'); return; }
      updateAll(false);
      scheduleSave();
      return;
    }
    case 'remove-eq': {
      const id = el.dataset.eq;
      const eq = getEquipment(state, id);
      if (!eq) return;
      const c = CATALOG_BY_ID[eq.catalogId];
      const children = c?.kind === 'rack' ? state.equipment.filter((e) => e.rackId === eq.id) : [];
      let msg = `Démonter « ${c?.name || id} » ?`;
      if (children.length) msg += `\n${children.length} équipement(s) monté(s) dans cette baie seront aussi démontés.`;
      msg += `\nRevente : ${F.fmtEuro(Math.round((c?.price || 0) * 0.4))}${children.length ? ' + équipements montés' : ''}.`;
      msg += '\nLes câbles reliés seront retirés.';
      if (!window.confirm(msg)) return;
      const res = removeEquipment(state, id, true);
      if (!res.ok) { showToast(res.reason || 'Démontage impossible.', 'danger'); return; }
      const removed = new Set(res.removedIds || [id]);
      if (ui.selectedId && removed.has(ui.selectedId)) ui.selectedId = null;
      if (ui.cabling && ((ui.cabling.sourceEqId && removed.has(ui.cabling.sourceEqId)) || (ui.cabling.targetEqId && removed.has(ui.cabling.targetEqId)))) {
        ui.cabling = null;
        ui.cablingReturn = null;
        if (scene) scene.clearPortMarkers();
      }
      appendLedger(state, 'info', `${c?.name || 'Équipement'} démonté : +${F.fmtEuro(res.refund)} (revente).`);
      showToast(`🗑️ ${c?.short || c?.name || 'Équipement'} démonté · +${F.fmtEuro(res.refund)}`, 'info', 3200);
      updateAll(true);
      scheduleSave();
      return;
    }
    // --------------------------------------------------------------- Câblage
    case 'cable-pick':
    case 'cable-start':
    case 'cable-source-eq': {
      if (ui.placement) cancelPlacement(false);
      startCabling(el.dataset.eq || null);
      return;
    }
    case 'cable-cancel':
      cancelCabling(true);
      return;
    case 'cable-reset-source': {
      if (!ui.cabling) return;
      ui.cabling = { sourceEqId: null, sourcePortId: null, targetEqId: null };
      updateAll(true);
      return;
    }
    case 'cable-reset-source-port': {
      if (!ui.cabling) return;
      ui.cabling.sourcePortId = null;
      ui.cabling.targetEqId = null;
      updateAll(true);
      return;
    }
    case 'cable-source-port':
      chooseSourcePort(el.dataset.port);
      return;
    case 'cable-target-eq':
      setCablingTarget(el.dataset.eq);
      return;
    case 'cable-reset-target': {
      if (!ui.cabling) return;
      ui.cabling.targetEqId = null;
      updateAll(true);
      return;
    }
    case 'cable-target-port':
      chooseTargetPort(el.dataset.port);
      return;
    case 'remove-cable': {
      const res = removeCable(state, el.dataset.id);
      if (!res.ok) { showToast(res.reason || 'Câble introuvable.', 'danger'); return; }
      showToast('🔌 Câble retiré.', 'info', 2200);
      updateAll(false);
      scheduleSave();
      return;
    }
    default:
      handleActionB(action, el);
  }
}

function syncRoomDraftFromDom() {
  const typeEl = $('room-type');
  const type = typeEl?.value || ui.roomDraft?.type || 'server';
  const rt = ROOM_TYPES[type] || ROOM_TYPES.server;
  const w = Number($('room-w')?.value) || rt.defaultW;
  const d = Number($('room-d')?.value) || rt.defaultD;
  const name = $('room-name')?.value ?? (ui.roomDraft?.name || '');
  ui.roomDraft = { type, w, d, name };
}
// ------------------------------------------------------ Actions (clients, etc.)
function handleActionB(action, el) {
  switch (action) {
    case 'accept-offer': {
      const res = acceptOffer(state, el.dataset.id);
      if (!res.ok) { showToast(res.reason || 'Offre indisponible.', 'danger'); return; }
      const cl = res.client;
      appendLedger(state, 'success', `Contrat accepté avec ${cl.name} : ${F.fmtEuro(cl.dailyRate, 2)} / jour pendant ${cl.durationDays} jours.`);
      showToast(`🤝 Contrat signé avec ${cl.name} (${F.fmtEuro(cl.dailyRate, 2)} / j).`, 'success');
      updateAll(true);
      scheduleSave();
      return;
    }
    case 'decline-offer': {
      const res = declineOffer(state, el.dataset.id);
      if (!res.ok) { showToast(res.reason || 'Offre introuvable.', 'warn'); return; }
      showToast('Offre refusée.', 'info', 2000);
      updateAll(true);
      scheduleSave();
      return;
    }
    // ------------------------------------------------------------- Personnel
    case 'hire-tech': {
      const res = hireTechnician(state);
      if (!res.ok) { showToast(res.reason || 'Recrutement impossible.', 'danger'); return; }
      appendLedger(state, 'info', `${res.staff.name} recruté comme technicien (${F.fmtEuro(RATES.hireCost)}).`);
      showToast(`🧰 ${res.staff.name} rejoint l’équipe technique.`, 'success');
      updateAll(true);
      scheduleSave();
      return;
    }
    case 'fire-staff': {
      const member = state.staff.find((s) => s.id === el.dataset.id);
      if (!member) return;
      if (!window.confirm(`Licencier ${member.name} ?\nLes pannes en cours resteront à votre charge jusqu’à la prochaine embauche.`)) return;
      const res = fireStaff(state, member.id);
      if (!res.ok) { showToast(res.reason || 'Licenciement impossible.', 'danger'); return; }
      appendLedger(state, 'info', `${member.name} a quitté l’entreprise.`);
      showToast(`${member.name} licencié.`, 'info', 2600);
      updateAll(true);
      scheduleSave();
      return;
    }
    // ------------------------------------------------------------ Électricité
    case 'refill-generator': {
      const res = refillGenerator(state);
      if (!res.ok) { showToast(res.reason || 'Ravitaillement impossible.', 'warn'); return; }
      appendLedger(state, 'info', `Réservoir du groupe électrogène rempli (${F.fmtEuro(res.cost, 2)}).`);
      showToast(`⛽ Réservoir plein pour ${F.fmtEuro(res.cost, 2)}.`, 'success');
      updateAll(false);
      scheduleSave();
      return;
    }
    case 'trigger-outage': {
      if (!window.confirm('Déclencher une coupure secteur simulée de 4 heures ?\nLe groupe électrogène et les batteries UPS tenteront de prendre le relais.')) return;
      const res = triggerOutage(state, 4);
      if (!res.ok) { showToast(res.reason || 'Coupure impossible.', 'warn'); return; }
      appendLedger(state, 'danger', 'Coupure secteur simulée : le réseau public est indisponible pendant 4 heures.');
      showToast('⚠️ Coupure secteur déclenchée (4 h).', 'warn', 3600);
      updateAll(true);
      scheduleSave();
      return;
    }
    // -------------------------------------------------------------- Sauvegarde
    case 'save-now': {
      doSave({ remote: true });
      showToast('💾 Partie sauvegardée.', 'success', 2400);
      if (!ui.cabling) renderPanel(ctx(), false);
      return;
    }
    case 'export-save': {
      ui.saveIo = serializeSave(state);
      if (!ui.cabling) renderPanel(ctx(), false);
      const ta = $('save-io');
      if (ta) { try { ta.focus(); ta.select(); } catch { /* ignore */ } }
      if (navigator.clipboard?.writeText) navigator.clipboard.writeText(ui.saveIo).catch(() => {});
      showToast('⬇️ Sauvegarde exportée dans le champ JSON (copiée si le navigateur l’autorise).', 'info', 3200);
      return;
    }
    case 'import-save': {
      const ta = $('save-io');
      const text = String(ta?.value || ui.saveIo || '').trim();
      if (!text) { showToast('Collez d’abord une sauvegarde JSON dans le champ.', 'warn'); return; }
      let imported;
      try { imported = parseSave(text); } catch (err) {
        showToast(`Sauvegarde invalide : ${err?.message || 'JSON illisible'}.`, 'danger');
        return;
      }
      if (ui.placement) { if (scene) scene.cancelPlacement(true); ui.placement = null; updatePlacementBar(null); }
      if (scene) scene.clearPortMarkers();
      state = imported;
      ui.saveIo = '';
      ui.selectedId = null;
      ui.cabling = null;
      ui.cablingReturn = null;
      ui.placement = null;
      ui.tab = 'dashboard';
      ui.roomDraft = null;
      setPanelHidden(false);
      updateAll(true);
      doSave({ remote: true });
      showToast('⬆️ Sauvegarde importée avec succès.', 'success');
      return;
    }
    case 'reset-game': {
      if (!window.confirm('Réinitialiser la partie ?\nToute progression non exportée sera perdue.')) return;
      try { localStorage.removeItem(SAVE_KEY); } catch { /* ignore */ }
      if (ui.placement) { if (scene) scene.cancelPlacement(true); ui.placement = null; updatePlacementBar(null); }
      if (scene) scene.clearPortMarkers();
      state = createInitialState();
      ui.selectedId = null;
      ui.cabling = null;
      ui.cablingReturn = null;
      ui.roomDraft = null;
      ui.tab = 'dashboard';
      ui.saveIo = '';
      setPanelHidden(false);
      updateAll(true);
      doSave({ remote: true });
      showToast('♻️ Nouvelle partie démarrée.', 'success');
      return;
    }
    default:
      return;
  }
}

function refreshRoomCost() {
  const d = ui.roomDraft;
  if (!d) return;
  const rt = ROOM_TYPES[d.type] || ROOM_TYPES.server;
  const w = Number(d.w) || rt.defaultW, dp = Number(d.d) || rt.defaultD;
  const cost = roomCost(d.type, w, dp);
  const line = $('room-cost-line');
  if (!line) return;
  const canAfford = state.money >= cost;
  line.innerHTML = `Coût : <b>${F.fmtEuro(cost)}</b> <span class="hint">(${rt.costPerM2} €/m² × ${w} × ${dp})</span>`;
  const btn = document.querySelector('#panel-scroll [data-action="build-room"]');
  if (btn) {
    btn.disabled = !canAfford;
    btn.textContent = canAfford ? '🏗️ Construire' : 'Fonds insuffisants';
  }
}

function handleChange(change, el) {
  switch (change) {
    case 'room-type': {
      const type = ROOM_TYPES[el.value] ? el.value : 'server';
      const rt = ROOM_TYPES[type];
      ui.roomDraft = { type, w: rt.defaultW, d: rt.defaultD, name: ui.roomDraft?.name || '' };
      renderPanel(ctx(), false);
      return;
    }
    case 'room-dim':
    case 'room-name':
      syncRoomDraftFromDom();
      refreshRoomCost();
      return;
    case 'set-quality': {
      const q = VALID_QUALITIES.includes(el.value) ? el.value : 'high';
      if (!state.settings) state.settings = { quality: 'high', labels: true, grid: true };
      state.settings.quality = q;
      if (scene) scene.setQuality(q);
      scheduleSave();
      return;
    }
    case 'set-labels': {
      if (!state.settings) state.settings = { quality: 'high', labels: true, grid: true };
      state.settings.labels = !!el.checked;
      if (scene) scene.setLabelsVisible(state.settings.labels);
      scheduleSave();
      return;
    }
    case 'set-grid': {
      if (!state.settings) state.settings = { quality: 'high', labels: true, grid: true };
      state.settings.grid = !!el.checked;
      if (scene) {
        scene.ground.grid.visible = state.settings.grid;
        if (scene.lastState) scene.renderAll(scene.lastState, { selectedId: ui.selectedId });
      }
      scheduleSave();
      return;
    }
    case 'set-company': {
      state.company = String(el.value || '').trim().slice(0, 40) || 'NovaHost Datacenter';
      updateTopbar(state, metrics);
      scheduleSave();
      return;
    }
    default:
      return;
  }
}

function handleInput(change, el) {
  if (change === 'room-dim' || change === 'room-name') {
    syncRoomDraftFromDom();
    refreshRoomCost();
  } else if (change === 'set-company') {
    state.company = String(el.value || '').slice(0, 40);
    updateTopbar(state, metrics);
  }
}

// ----------------------------------------------------------------- Événements
function bindUiEvents() {
  document.addEventListener('click', (e) => {
    const el = e.target instanceof Element ? e.target.closest('[data-action]') : null;
    if (!el || el.disabled) return;
    const action = el.dataset.action;
    if (!action) return;
    try {
      handleAction(action, el);
    } catch (err) {
      console.error(`Action « ${action} » en échec`, err);
      showToast(`Erreur : ${err?.message || 'action impossible'}.`, 'danger');
    }
  });

  document.addEventListener('change', (e) => {
    const el = e.target instanceof Element ? e.target.closest('[data-change]') : null;
    if (!el) return;
    lastInteraction = nowMs();
    try {
      handleChange(el.dataset.change, el);
    } catch (err) {
      console.error('Changement en échec', err);
    }
  });

  document.addEventListener('input', (e) => {
    const el = e.target instanceof Element ? e.target.closest('[data-change]') : null;
    if (!el) return;
    lastInteraction = nowMs();
    handleInput(el.dataset.change, el);
  });

  window.addEventListener('keydown', (e) => {
    const t = e.target;
    if (t instanceof HTMLElement && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) return;
    if (ui.placement) {
      if (e.code === 'KeyR') {
        e.preventDefault();
        rotatePlacement();
      } else if (e.code === 'Enter' || e.code === 'NumpadEnter') {
        e.preventDefault();
        attemptConfirmPlacement();
      } else if (e.code === 'Escape') {
        e.preventDefault();
        cancelPlacement(true);
      }
      return;
    }
    if (e.code === 'Escape') {
      if (ui.cabling) { cancelCabling(true); return; }
      if (ui.selectedId) {
        ui.selectedId = null;
        updateAll(true);
      }
    }
  });

  window.addEventListener('pagehide', () => { if (state) doSave({ remote: false }); });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden' && state) doSave({ remote: false });
    if (document.visibilityState === 'visible') { lastFrame = nowMs(); lastDyn = 0; }
  });
  window.addEventListener('pointerdown', () => { pointerDown = true; lastInteraction = nowMs(); }, true);
  window.addEventListener('pointerup', () => { pointerDown = false; lastInteraction = nowMs(); }, true);
  window.addEventListener('pointercancel', () => { pointerDown = false; }, true);
}

// ------------------------------------------------------------------ PWA
// Enregistre le service worker uniquement dans le build web de production
// (pas en développement Vite, ni dans l'application native Capacitor).
function registerPwa() {
  try {
    if (!import.meta.env.PROD) return;
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
    if (window.Capacitor?.isNativePlatform?.()) return;
    const start = () => navigator.serviceWorker.register('./sw.js').catch(() => { /* PWA optionnelle */ });
    if (document.readyState === 'complete') start();
    else window.addEventListener('load', start, { once: true });
  } catch { /* ignore */ }
}

// ------------------------------------------------------------------------ Boot
async function boot() {
  try {
    const loaded = await loadState();
    state = loaded.state;
    ui.saveInfo = loaded.saveInfo || { localAt: null, remoteAt: null };
  } catch (err) {
    console.error('Chargement impossible, nouvelle partie', err);
    state = createInitialState();
  }
  // Compatibilité : une sauvegarde ancienne peut ne pas contenir les réglages.
  if (!state.settings) state.settings = { quality: 'high', labels: true, grid: true };
  if (!VALID_QUALITIES.includes(state.settings.quality)) state.settings.quality = 'high';
  if (!Number.isFinite(Number(state.speed))) state.speed = 1;
  ui.lastSpeed = Number(state.speed) > 0 ? Number(state.speed) : 1;

  buildNav();
  try { metrics = computeMetrics(state); } catch (err) { console.error('Métriques initiales', err); metrics = null; }

  initScene();
  buildUiShell();
  bindUiEvents();
  updateAll(true);

  checkBackend().then(() => {
    if (!ui.cabling && !ui.selectedId && ui.tab === 'settings') renderPanel(ctx(), false);
  });

  registerPwa();

  lastFrame = nowMs();
  requestAnimationFrame(frame);
}

function buildUiShell() {
  // Le HTML statique contient la structure ; on complète les valeurs dynamiques.
  updateTopbar(state, metrics);
  updateNav(ui);
  updateHud();
}

boot().catch((err) => {
  console.error('Erreur fatale au démarrage', err);
  const app = document.getElementById('app');
  if (app) {
    const box = document.createElement('div');
    box.className = 'fatal-error';
    box.textContent = `Impossible de démarrer le jeu : ${err?.message || err}`;
    app.appendChild(box);
  }
});
