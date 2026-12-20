// Helpers de formatage et de présentation (français) pour l'interface.
export function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));
}

const nf0 = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 });
const nf1 = new Intl.NumberFormat('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const nf2 = new Intl.NumberFormat('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function fmtEuro(value, decimals = 0) {
  const v = Number(value) || 0;
  const abs = Math.abs(v);
  let text;
  if (decimals === 2 || (abs < 100 && decimals !== 0)) text = nf2.format(v);
  else text = nf0.format(Math.round(v));
  return `${text} €`;
}

export function fmtSignedEuro(value) {
  const v = Number(value) || 0;
  return `${v >= 0 ? '+' : '−'}${fmtEuro(Math.abs(v))}`;
}

export function fmtNum(value, decimals = 1) {
  const v = Number(value) || 0;
  return decimals === 0 ? nf0.format(Math.round(v)) : decimals === 2 ? nf2.format(v) : nf1.format(v);
}

export function fmtKw(value) {
  const v = Number(value) || 0;
  if (Math.abs(v) >= 1000) return `${nf1.format(v / 1000)} MW`;
  if (Math.abs(v) < 10) return `${nf2.format(v)} kW`;
  return `${nf1.format(v)} kW`;
}

export function fmtKwh(value) {
  const v = Number(value) || 0;
  return `${v < 10 ? nf2.format(v) : nf1.format(v)} kWh`;
}

export function fmtMbps(value) {
  const v = Number(value) || 0;
  if (v >= 1000) return `${nf1.format(v / 1000)} Gb/s`;
  return `${nf0.format(Math.round(v))} Mb/s`;
}

export function fmtPct(ratio, decimals = 0) {
  const v = (Number(ratio) || 0) * 100;
  return `${decimals ? nf1.format(v) : nf0.format(Math.round(v))} %`;
}

export function fmtTemp(value) {
  return `${nf1.format(Number(value) || 0)} °C`;
}

export function fmtXp(xp) {
  return `${nf0.format(Math.round(Number(xp) || 0))} XP`;
}

export function fmtGameHours(hours) {
  const h = Math.max(0, Number(hours) || 0);
  if (!isFinite(h)) return '∞';
  if (h >= 48) return `${Math.round(h / 24)} j`;
  const hh = Math.floor(h);
  const mm = Math.round((h - hh) * 60);
  return mm >= 60 ? `${hh + 1} h` : `${hh} h ${String(mm).padStart(2, '0')}`;
}

export function timeLabel(state) {
  const h = ((Number(state.totalHours) || 0) % 24 + 24) % 24;
  const hh = Math.floor(h);
  const mm = Math.floor((h - hh) * 60);
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

export function dayLabel(state) {
  return Math.max(1, Math.floor((Number(state.totalHours) || 0) / 24) + 1);
}

const ICON_BY_KIND = {
  rack: '🗄️', patch: '🧵', switch: '🔀', router: '🛰️', firewall: '🛡️',
  pdu: '🔌', grid: '⚡', transformer: '🔋', ups: '🔋', battery: '🔋', generator: '⛽',
  crac: '❄️', liquid: '💧', vent: '🌀', sensor: '🌡️', wan: '🌐'
};
const ICON_BY_ID = {
  srv_tower: '🖥️', nas_2u: '🗃️', gpu_4u: '🧠', dense_2u: '🧱',
  srv_1u: '🖥️', srv_2u: '🖥️', srv_4u: '🖥️', sw_core: '🛰️', rt_pro: '🛰️', fw_ngfw: '🛡️',
  cdu_20: '💧', crac_15: '❄️', generator: '⛽'
};
const ICON_BY_CATEGORY = {
  rack: '🗄️', server: '🖥️', network: '🔀', power: '⚡', cooling: '❄️', infra: '🌐'
};

export function catalogIcon(c) {
  if (!c) return '📦';
  return ICON_BY_ID[c.id] || ICON_BY_KIND[c.kind] || ICON_BY_CATEGORY[c.category] || '📦';
}

export function equipmentIcon(eq, catalog) {
  return catalogIcon(catalog);
}

export const CATEGORY_NAMES = {
  rack: 'Baie', server: 'Serveur', network: 'Réseau', power: 'Électricité',
  cooling: 'Refroidissement', infra: 'Infrastructure'
};

export function powerSourceLabel(metrics) {
  const p = metrics.power;
  if (!p.gridOnline) {
    if (p.genSupplyKw > 0.01) return 'Groupe électrogène';
    if (p.batterySupplyKw > 0.01) return 'Batteries (UPS)';
    return 'Aucune source';
  }
  return p.gridSupplyKw >= p.demandKw - 0.01 ? 'Réseau public' : 'Réseau + appoint';
}

export function statusOf(eq, em) {
  if (!eq) return { key: 'unknown', label: 'Inconnu', cls: 'neutral' };
  if (eq.status === 'failed' || (eq.durability ?? 100) <= 0) return { key: 'failed', label: 'En panne', cls: 'danger' };
  if (eq.on === false) return { key: 'off', label: 'Hors tension', cls: 'neutral' };
  if (em && em.operational === false) return { key: 'unpowered', label: 'Sous-alimenté', cls: 'warn' };
  if ((eq.durability ?? 100) < 35) return { key: 'worn', label: 'Usure critique', cls: 'warn' };
  if ((eq.durability ?? 100) < 60) return { key: 'wearing', label: 'Usure à surveiller', cls: 'warn' };
  if (em && em.tempC > 38) return { key: 'hot', label: 'Surchauffe', cls: 'warn' };
  return { key: 'online', label: 'En ligne', cls: 'ok' };
}

export function tempClass(tempC) {
  if (tempC > 38) return 'danger';
  if (tempC > 30) return 'warn';
  if (tempC > 24) return 'info';
  return 'ok';
}

export function meter(pct, cls = '') {
  const p = Math.max(0, Math.min(100, Number(pct) || 0));
  return `<div class="meter ${cls}"><span style="width:${p.toFixed(1)}%"></span></div>`;
}
