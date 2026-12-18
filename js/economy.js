
// Économie et finances : consommations, capacités, factures et revenus.
(function (root) {
  'use strict';
  const DCG = (root.DCG = root.DCG || {});
  const operational = (item) => DCG.state.isOperational(item);

  const DEFAULT_RATES = { electricity: 0.19, water: 0.004, maintenance: 35 };

  function usedPower(game) {
    return (game.items || []).filter(operational).reduce((s, i) => s + (Number(i.power) || 0), 0);
  }

  function waterUse(game) {
    const raw = (game.items || []).filter(operational).reduce((s, i) => s + (Number(i.water) || 0), 0);
    const green = (game.upgrades || []).includes('green');
    return Math.round(raw * (green ? 0.75 : 1));
  }

  function countOperational(game, kind) {
    return (game.items || []).filter((i) => i.kind === kind && operational(i)).length;
  }

  function powerCap(game) {
    const bonus = (game.items || []).filter(operational).reduce((s, i) => s + (Number(i.powerBonus) || 0), 0);
    return 12 + bonus + countOperational(game, 'generator') * 7;
  }

  function storageCapacity(game) {
    return (game.items || []).filter(operational).reduce((s, i) => s + (Number(i.storage) || 0), 0);
  }

  // Seuls les racks opérationnels augmentent la capacité.
  function maxSlots(game) {
    return 24 + countOperational(game, 'rack') * 6;
  }

  function clientRevenue(game) {
    return (game.clients || []).reduce((s, c) => s + (Number(c.price) || 0), 0);
  }

  function expenses(game, rates) {
    const r = { ...DEFAULT_RATES, ...(rates || {}) };
    const electricity = usedPower(game) * r.electricity * ((game.upgrades || []).includes('power') ? 0.85 : 1);
    const water = waterUse(game) * r.water;
    const maintenance = countOperational(game, 'server') * r.maintenance + (game.technician ? 220 : 0);
    return { electricity, water, maintenance, total: electricity + water + maintenance };
  }

  DCG.economy = {
    DEFAULT_RATES,
    usedPower,
    waterUse,
    countOperational,
    powerCap,
    storageCapacity,
    maxSlots,
    clientRevenue,
    expenses
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);

