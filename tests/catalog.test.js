import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CATALOG, CATALOG_BY_ID, CATEGORIES, ROOM_TYPES, RATES, SERVICES, SERVICE_LIST,
  CLIENT_TIERS, TIER_BY_ID, STAFF_ROLES, PORT_LABELS, CABLE_TYPES, GRID,
  levelFromXp, xpForLevel, repairCostFor, getCatalogItem
} from '../src/game/index.js';

test('catalogue : identifiants uniques et champs obligatoires cohérents', () => {
  const ids = new Set();
  for (const c of CATALOG) {
    assert.ok(c.id && typeof c.id === 'string', 'id manquant');
    assert.ok(!ids.has(c.id), `id dupliqué : ${c.id}`);
    ids.add(c.id);
    assert.ok(c.name && c.short, `nom court manquant : ${c.id}`);
    assert.ok(Number.isFinite(c.price) && c.price >= 0, `prix invalide : ${c.id}`);
    assert.ok(Number.isInteger(c.level) && c.level >= 1, `niveau invalide : ${c.id}`);
    assert.ok(['floor', 'rack'].includes(c.mount), `montage invalide : ${c.id}`);
    assert.ok(c.w > 0 && c.d > 0 && c.h > 0, `dimensions invalides : ${c.id}`);
    assert.ok(Number.isFinite(c.powerKw) && c.powerKw >= 0, `puissance invalide : ${c.id}`);
    assert.ok(CATEGORIES.some((cat) => cat.id === c.category), `catégorie inconnue : ${c.id}`);
    assert.ok(c.desc && c.desc.length > 10, `description manquante : ${c.id}`);
    assert.equal(CATALOG_BY_ID[c.id], c);
  }
  assert.equal(Object.keys(CATALOG_BY_ID).length, CATALOG.length);
  assert.equal(getCatalogItem('inconnu'), null);
  assert.ok(CATALOG.length >= 25, 'catalogue trop pauvre');
});

test('catalogue : baies, équipements montés et ports cohérents', () => {
  const racks = CATALOG.filter((c) => c.kind === 'rack');
  assert.ok(racks.length >= 4);
  const minRackU = Math.min(...racks.map((r) => r.capacityU));
  for (const c of CATALOG) {
    if (c.mount === 'rack') {
      assert.ok(Number.isInteger(c.u) && c.u >= 1, `hauteur U invalide : ${c.id}`);
      assert.ok(c.u <= minRackU, `${c.id} ne rentre pas dans la plus petite baie`);
      assert.ok(c.d <= 1.05, `${c.id} trop profond pour une baie`);
    } else {
      assert.equal(c.u, undefined, `équipement au sol avec u : ${c.id}`);
    }
    if (c.kind === 'rack') assert.ok(c.capacityU >= 22, `capacité de baie invalide : ${c.id}`);
    if (c.category === 'server') assert.ok(c.capacity > 0, `serveur sans capacité : ${c.id}`);
    if (c.category === 'cooling' && c.kind !== 'sensor') assert.ok(c.coolingKw > 0, `refroidissement sans capacité : ${c.id}`);
    const portIds = new Set();
    for (const p of c.ports || []) {
      assert.ok(p.id && !portIds.has(p.id), `port dupliqué sur ${c.id} : ${p.id}`);
      portIds.add(p.id);
      assert.ok(PORT_LABELS[p.type], `type de port inconnu sur ${c.id} : ${p.type}`);
      assert.ok(typeof p.label === 'string' && p.label.length > 0);
    }
  }
  // Tous les types d'équipements réseau clés exposent des ports.
  for (const id of ['patch_24', 'sw_8', 'sw_24', 'sw_core', 'rt_soho', 'rt_pro', 'fw_edge', 'fw_ngfw', 'wan_uplink']) {
    const c = CATALOG_BY_ID[id];
    assert.ok(c, `équipement réseau manquant : ${id}`);
    assert.ok(c.ports.length > 0, `${id} devrait avoir des ports`);
  }
  // Le switch cœur propose bien des ports fibre SFP.
  assert.ok(CATALOG_BY_ID.sw_core.ports.some((p) => p.type === 'sfp'));
  assert.ok(CATALOG_BY_ID.wan_uplink.ports.some((p) => p.type === 'wan'));
});

test('catalogue : salles, tarifs, services, paliers et personnel valides', () => {
  for (const [key, rt] of Object.entries(ROOM_TYPES)) {
    assert.equal(rt.key, key);
    assert.ok(rt.costPerM2 > 0);
    assert.ok(rt.defaultW >= GRID.minRoom && rt.defaultW <= GRID.maxRoom);
    assert.ok(rt.defaultD >= GRID.minRoom && rt.defaultD <= GRID.maxRoom);
    assert.ok(rt.name && rt.icon && rt.desc);
  }
  assert.ok(Object.keys(ROOM_TYPES).length >= 6);
  for (const [k, v] of Object.entries(RATES)) assert.ok(Number.isFinite(v) && v >= 0, `tarif invalide : ${k}`);
  assert.ok(RATES.sellRefund > 0 && RATES.sellRefund < 1);
  assert.equal(SERVICE_LIST.length, Object.keys(SERVICES).length);
  for (const s of SERVICE_LIST) {
    assert.ok(s.name && s.icon && s.capBase > 0 && s.bandwidth > 0 && s.ratePerCap > 0);
    assert.equal(s.duration.length, 2);
    assert.ok(s.duration[0] <= s.duration[1]);
  }
  for (const t of CLIENT_TIERS) {
    assert.equal(TIER_BY_ID[t.id], t);
    assert.ok(t.reputation >= 0 && t.level >= 1 && t.weight > 0);
    assert.ok(t.capRange[0] <= t.capRange[1] && t.bandwidthRange[0] <= t.bandwidthRange[1]);
    assert.ok(t.pricePerCap[0] <= t.pricePerCap[1] && t.uptime > 50 && t.uptime <= 100);
    assert.ok(t.names.length >= 3);
  }
  assert.ok(STAFF_ROLES.technician && STAFF_ROLES.technician.salary > 0);
  assert.ok(CABLE_TYPES.ethernet && CABLE_TYPES.fiber && CABLE_TYPES.wan);
});

test('progression : niveaux et XP cohérents', () => {
  assert.equal(levelFromXp(0), 1);
  assert.equal(levelFromXp(xpForLevel(1)), 1);
  assert.equal(levelFromXp(xpForLevel(2)), 2);
  assert.equal(levelFromXp(xpForLevel(5) + 10), 5);
  assert.ok(xpForLevel(1) === 0);
  for (let lvl = 1; lvl <= 20; lvl++) {
    assert.equal(levelFromXp(xpForLevel(lvl)), lvl, `niveau ${lvl} incohérent`);
    if (lvl > 1) {
      assert.ok(xpForLevel(lvl) > xpForLevel(lvl - 1));
      assert.ok(levelFromXp(xpForLevel(lvl) - 1) < lvl, `un XP de moins ne doit pas suffire pour le niveau ${lvl}`);
    }
  }
  assert.equal(levelFromXp(1e9), 20, 'niveau plafonné à 20');
});

test('réparation : coût croissant avec l’usure et borné', () => {
  const eq = { catalogId: 'srv_1u', durability: 100 };
  const base = repairCostFor(eq);
  const worn = repairCostFor({ ...eq, durability: 10 });
  assert.ok(base > 0 && worn > base);
  assert.equal(repairCostFor({ catalogId: 'inconnu', durability: 0 }), 100);
});
