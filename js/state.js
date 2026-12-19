// État du jeu : normalisation des sauvegardes, migration, durabilité et santé.
// Les fonctions sont pures : elles ne touchent ni au DOM ni à l'API.
(function (root) {
  'use strict';
  const DCG = (root.DCG = root.DCG || {});

  const DEFAULTS = {
    company: 'Mon entreprise', money: 6500, reputation: 48, month: 0,
    items: [], cables: [], offers: [], upgrades: [], clients: [], history: [],
    lastLedger: null, technician: false, version: 4,
    advent: { year: new Date().getFullYear(), claimed: {} },
    realtime: {
      lastTickAt: null, lastVisibleAt: null, currentMonthKey: null, monthEventKey: null,
      activeMs: 0, offlineMs: 0, offlineEpisodeMs: 0, monthRevenue: 0, monthElectricity: 0,
      monthWater: 0, monthMaintenance: 0, monthNet: 0, monthHours: 0, pendingWearFrac: 0
    }
  };

  function durability(item) {
    const raw = (item == null) ? undefined : item.durability;
    const n = Number(raw);
    return Number.isFinite(n) ? Math.max(0, Math.min(100, n)) : 100;
  }
  function isOperational(item) { return durability(item) > 0; }
  function machineStatus(item) {
    const d = durability(item);
    if (d <= 0) return 'En panne';
    if (d <= 35) return 'Endommagé';
    if (d <= 70) return 'Usé';
    return 'Opérationnel';
  }

  // Normalise une sauvegarde (ancienne ou nouvelle) avant toute utilisation.
  // Les champs inconnus sont conservés pour rester compatible avec les versions
  // ultérieures et avec les sauvegardes qui contiennent des données supplémentaires.
  function normalizeGame(input) {
    const game = (input && typeof input === 'object') ? { ...input } : {};
    for (const key in DEFAULTS) {
      if (game[key] === undefined) game[key] = JSON.parse(JSON.stringify(DEFAULTS[key]));
    }
    for (const key of ['items', 'cables', 'offers', 'upgrades', 'clients', 'history']) {
      if (!Array.isArray(game[key])) game[key] = [];
    }
    game.items = game.items.map((item) => {
      const copy = (item && typeof item === 'object') ? { ...item } : {};
      copy.durability = durability(copy);
      return copy;
    });
    const year = new Date().getFullYear();
    if (!game.advent || typeof game.advent !== 'object') game.advent = { year, claimed: {} };
    if (game.advent.year !== year) game.advent = { year, claimed: {} };
    if (!game.advent.claimed || typeof game.advent.claimed !== 'object') game.advent.claimed = {};
    if (DCG.realtime && typeof DCG.realtime.ensureRealtime === 'function') {
      DCG.realtime.ensureRealtime(game);
    } else if (!game.realtime || typeof game.realtime !== 'object') {
      game.realtime = JSON.parse(JSON.stringify(DEFAULTS.realtime));
    }
    game.version = 4;
    return game;
  }

  // Accepte soit un objet jeu brut, soit la réponse complète de l'API.
  function migrateSave(raw) {
    if (raw && typeof raw === 'object' && raw.game && typeof raw.game === 'object') {
      return { ...raw, game: normalizeGame(raw.game) };
    }
    return normalizeGame(raw);
  }

  // Envoie l'état normalisé au serveur. Ne gère ni l'indicateur visuel ni les
  // newNotifications : ces responsabilités restent dans le contrôleur UI.
  async function saveGame(api, game) {
    const response = await api('/api/save', { game: normalizeGame(game) });
    return response.savedAt || Date.now();
  }

  DCG.state = { DEFAULTS, durability, isOperational, machineStatus, normalizeGame, migrateSave, saveGame };
})(typeof globalThis !== 'undefined' ? globalThis : window);
