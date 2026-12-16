// Réseau et câblage : ports, liaisons, connectivité jusqu'au routeur, capacité.
(function (root) {
  'use strict';
  const DCG = (root.DCG = root.DCG || {});
  const operational = (item) => DCG.state.isOperational(item);

  function portLimit(item) {
    const explicit = Number(item && item.ports);
    if (Number.isFinite(explicit) && explicit > 0) return explicit;
    const kind = item && item.kind;
    if (kind === 'switch') return 24;
    if (kind === 'router') return 4;
    if (kind === 'firewall') return 4;
    if (kind === 'server' || kind === 'nas') return 2;
    return 1;
  }
  function portUsed(game, id) { return (game.cables || []).filter((c) => c.a === id || c.b === id).length; }
  function linked(game, a, b) {
    return (game.cables || []).some((c) => (c.a === a && c.b === b) || (c.a === b && c.b === a));
  }

  // Parcours le graphe de câbles depuis un serveur jusqu'à un routeur opérationnel.
  function isConnected(game, server) {
    if (!server || !operational(server)) return false;
    const routers = (game.items || []).filter((i) => i.kind === 'router' && operational(i));
    if (!routers.length) return false;
    const allowed = new Set(['server', 'nas', 'switch', 'firewall', 'loadbalancer', 'router']);
    const seen = new Set([server.id]);
    const queue = [server.id];
    while (queue.length) {
      const current = queue.shift();
      if (routers.some((r) => r.id === current)) return true;
      for (const cable of (game.cables || [])) {
        const next = cable.a === current ? cable.b : (cable.b === current ? cable.a : null);
        if (!next || seen.has(next)) continue;
        const item = (game.items || []).find((i) => i.id === next);
        if (!item || !operational(item) || !allowed.has(item.kind)) continue;
        if (item.kind === 'server' && item.id !== server.id) continue;
        seen.add(next);
        queue.push(next);
      }
    }
    return false;
  }

  function displayStatus(game, item) {
    if (!operational(item)) return 'En panne';
    const health = DCG.state.machineStatus(item);
    if (health !== 'Opérationnel') return health;
    if (item.kind === 'server' && !isConnected(game, item)) return 'Hors ligne';
    if (item.kind === 'nas') {
      const hasSwitch = (game.items || []).some((sw) => sw.kind === 'switch' && operational(sw) && linked(game, item.id, sw.id));
      if (!hasSwitch) return 'Hors ligne';
    }
    return health;
  }

  function onlineCapacity(game) {
    return (game.items || []).filter((i) => i.kind === 'server' && isConnected(game, i))
      .reduce((total, i) => total + (Number(i.capacity) || 0), 0);
  }

  DCG.network = { portLimit, portUsed, linked, isConnected, displayStatus, onlineCapacity };
})(typeof globalThis !== 'undefined' ? globalThis : window);
