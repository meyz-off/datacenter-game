// Manipulations DOM de l'interface : navigation, barre supérieure, panneau,
// notifications, barres contextuelles (placement / câblage) et infobulle.
import { TABS, renderView } from './views.js';
import * as F from './format.js';
import { CATALOG_BY_ID, xpForLevel } from '../game/index.js';

export const $ = (id) => document.getElementById(id);

export function showToast(message, type = 'info', timeout = 4200) {
  const box = $('toasts');
  if (!box) return;
  while (box.children.length >= 4) box.firstElementChild.remove();
  const el = document.createElement('div');
  el.className = `toast toast-${type}`;
  el.textContent = message;
  box.appendChild(el);
  setTimeout(() => {
    el.classList.add('out');
    setTimeout(() => el.remove(), 280);
  }, timeout);
}

export function buildNav() {
  const nav = $('nav-rail');
  nav.innerHTML = TABS.map((t) =>
    `<button class="nav-btn" data-action="tab" data-tab="${t.id}" title="${F.escapeHtml(t.name)}">
      <span class="nav-ic">${t.icon}</span><span class="nav-lb">${F.escapeHtml(t.short)}</span>
    </button>`).join('');
}

export function updateNav(ui) {
  document.querySelectorAll('.nav-btn').forEach((b) => {
    b.classList.toggle('active', b.dataset.tab === ui.tab && !ui.cabling);
  });
}

export function updateTopbar(state, metrics) {
  if (!metrics) return;
  const company = $('tb-company');
  if (company) company.textContent = state.company || 'NovaHost Datacenter';
  const money = $('tb-money');
  if (money) {
    money.textContent = F.fmtEuro(state.money);
    money.classList.toggle('neg', state.money < 0);
  }
  const time = $('tb-time');
  if (time) time.textContent = `Jour ${metrics.day} · ${F.timeLabel(state)}`;
  const lvl = $('tb-level');
  if (lvl) {
    lvl.textContent = `Niv. ${metrics.level}`;
    lvl.title = `${F.fmtXp(state.xp)} — prochain niveau à ${F.fmtXp(metrics.xpNext)}`;
  }
  const bar = $('tb-xp-bar');
  if (bar) {
    const start = xpForLevel(metrics.level), next = metrics.xpNext;
    const pct = next > start ? Math.max(0, Math.min(100, ((state.xp - start) / (next - start)) * 100)) : 100;
    bar.style.width = `${pct.toFixed(1)}%`;
  }
  const rep = $('tb-rep');
  if (rep) rep.textContent = F.fmtNum(state.reputation, 1);
  const clients = $('tb-clients');
  if (clients) clients.textContent = String(metrics.network.activeClientCount);
  document.querySelectorAll('.speed-btn').forEach((b) => {
    b.classList.toggle('active', Number(b.dataset.speed) === Number(state.speed || 0));
  });
}

export function updatePlacementBar(placement) {
  const bar = $('placement-bar');
  if (!bar) return;
  if (!placement) {
    bar.hidden = true;
    bar.innerHTML = '';
    return;
  }
  const rot = placement.mount === 'rack' ? 'emplacement U libre' : (placement.rot ? `orientation ${placement.rot}°` : 'orientation 0°');
  bar.hidden = false;
  bar.innerHTML = `
    <div class="place-info">
      <span class="place-kicker">Placement · ${placement.mount === 'rack' ? 'en baie 19"' : 'au sol'} · ${rot}</span>
      <b>${F.escapeHtml(placement.name)}</b>
      <span class="place-status ${placement.valid ? 'ok' : 'bad'}">${placement.valid ? '✓' : '✕'} ${F.escapeHtml(placement.reason || 'Déplacez le pointeur dans la scène')}</span>
    </div>
    <div class="place-side">
      <span class="place-cost">${F.fmtEuro(placement.cost)}</span>
      <div class="place-actions">
        ${placement.mount === 'rack' ? '' : `<button class="btn small" data-action="rotate-ghost" title="Pivoter l’aperçu (R)">🔄 Pivoter</button>`}
        <button class="btn primary small" data-action="confirm-ghost" ${placement.valid ? '' : 'disabled'} title="Valider (Entrée)">✓ Placer</button>
        <button class="btn ghost small" data-action="cancel-ghost" title="Annuler (Échap)">✕ Annuler</button>
      </div>
    </div>`;
}

export function updateCablingBar(cabling) {
  const bar = $('cabling-bar');
  if (!bar) return;
  if (!cabling) {
    bar.hidden = true;
    bar.dataset.text = '';
    bar.innerHTML = '';
    return;
  }
  let text;
  if (!cabling.sourceEqId) text = 'Choisissez l’équipement de départ : dans la scène, ou dans la liste du panneau.';
  else if (!cabling.sourcePortId) text = 'Cliquez un port libre de l’équipement de départ (marqueurs cyan dans la scène, ou liste à droite).';
  else if (!cabling.targetEqId) text = 'Cliquez l’équipement de destination dans la scène, ou choisissez-le dans le panneau.';
  else text = 'Cliquez un port compatible de l’équipement de destination pour poser le câble.';
  if (bar.hidden || bar.dataset.text !== text) {
    bar.hidden = false;
    bar.dataset.text = text;
    bar.innerHTML = `<div class="cab-info"><b>🔗 Câblage</b><span>${F.escapeHtml(text)}</span></div><button class="btn small ghost" data-action="cable-cancel">Annuler</button>`;
  }
}

export function renderPanel(ctx, resetScroll = false) {
  const { state, metrics, ui } = ctx;
  const scroll = $('panel-scroll');
  if (!scroll) return;
  const prev = scroll.scrollTop;
  let kicker = 'Console de gestion';
  let title = 'Tableau de bord';
  let showBack = false;
  let backAction = 'inspector-close';
  let backLabel = '←';
  let backTitle = 'Retour';
  if (ui.cabling) {
    kicker = 'Réseau · Câblage';
    title = 'Mode câblage';
    showBack = true;
    backAction = 'cable-cancel';
    backLabel = '✕';
    backTitle = 'Annuler le câblage';
  } else if (ui.selectedId) {
    const eq = state.equipment.find((e) => e.id === ui.selectedId);
    const c = eq ? CATALOG_BY_ID[eq.catalogId] : null;
    const cat = c ? F.CATEGORY_NAMES[c.category] || c.category : null;
    kicker = cat ? `Inspecteur · ${cat}` : 'Inspecteur';
    title = c ? c.short || c.name : 'Équipement';
    showBack = true;
  } else {
    const tab = TABS.find((t) => t.id === ui.tab) || TABS[0];
    kicker = state.company || 'Console de gestion';
    title = tab.name;
  }
  $('panel-kicker').textContent = kicker;
  $('panel-title').textContent = title;
  const back = $('panel-back');
  back.hidden = !showBack;
  back.dataset.action = backAction;
  back.textContent = backLabel;
  back.title = backTitle;
  try {
    scroll.innerHTML = renderView(ctx);
  } catch (err) {
    console.error('Erreur de rendu du panneau', err);
    scroll.innerHTML = `<div class="alert alert-danger"><span class="alert-dot"></span><span>Erreur d’affichage du panneau : ${F.escapeHtml(err?.message || String(err))}</span></div>`;
  }
  scroll.scrollTop = resetScroll ? 0 : prev;
}

export function updateHoverTip(state, metrics, eqId, x, y, cabling) {
  const tip = $('hover-tip');
  if (!tip) return;
  if (!eqId) { tip.hidden = true; return; }
  const eq = state.equipment.find((e) => e.id === eqId);
  const cc = eq ? CATALOG_BY_ID[eq.catalogId] : null;
  if (!eq || !cc) { tip.hidden = true; return; }
  const em = metrics?.equipment?.[eqId];
  const st = F.statusOf(eq, em);
  const action = cabling ? 'Cliquer pour câbler' : 'Cliquer pour inspecter';
  tip.innerHTML = `<span class="tip-icon">${F.catalogIcon(cc)}</span><span class="tip-text"><b>${F.escapeHtml(cc.short || cc.name)}</b><small>${F.escapeHtml(st.label)} · ${action}</small></span>`;
  tip.hidden = false;
  positionHoverTip(x, y);
}

export function positionHoverTip(x, y) {
  const tip = $('hover-tip');
  if (!tip || tip.hidden) return;
  const pad = 16;
  const w = tip.offsetWidth || 190, h = tip.offsetHeight || 50;
  let left = x + pad, top = y + pad;
  if (left + w > window.innerWidth - 8) left = x - w - pad;
  if (top + h > window.innerHeight - 8) top = y - h - pad;
  tip.style.left = `${Math.max(6, left)}px`;
  tip.style.top = `${Math.max(6, top)}px`;
}

export function hideHoverTip() {
  const tip = $('hover-tip');
  if (tip) tip.hidden = true;
}
