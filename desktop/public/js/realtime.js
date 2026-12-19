
// Temps réel IRL : mois calendaire réel, facturation horaire, paye à 50 % hors-ligne (plafonné à 24 h).
(function (root) {
  'use strict';
  const DCG = (root.DCG = root.DCG || {});

  const HOUR_MS = 3600 * 1000;
  const MAX_OFFLINE_HOURS = 24;
  const MAX_OFFLINE_MS = MAX_OFFLINE_HOURS * HOUR_MS;
  const OFFLINE_PAY_RATE = 0.5;
  const MONTH_NAMES_FR = [
    'Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin',
    'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'
  ];
  const CLIENT_NAMES = [
    'Atelier Pixel', 'Studio North', 'BlueFox Games', 'Maison Lumen',
    'Orion Conseil', 'PixelCraft', 'Nova Média', 'CloudWorks',
    'HexaSoft', 'DataForge', 'NeoCloud', 'LumaWeb'
  ];

  function round4(n) {
    return Math.round((Number(n) || 0) * 10000) / 10000;
  }

  function daysInCalendarMonth(nowMs) {
    const d = new Date(Number.isFinite(nowMs) ? nowMs : Date.now());
    return new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  }

  function hoursInCalendarMonth(nowMs) {
    return daysInCalendarMonth(nowMs) * 24;
  }

  function calendarMonthKey(nowMs) {
    const d = new Date(Number.isFinite(nowMs) ? nowMs : Date.now());
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
  }

  function calendarMonthLabel(keyOrMs) {
    if (typeof keyOrMs === 'string' && /^\d{4}-\d{2}$/.test(keyOrMs)) {
      const parts = keyOrMs.split('-');
      const year = Number(parts[0]);
      const monthIdx = Number(parts[1]) - 1;
      return (MONTH_NAMES_FR[monthIdx] || 'Mois') + ' ' + year;
    }
    const d = new Date(Number.isFinite(keyOrMs) ? keyOrMs : Date.now());
    return MONTH_NAMES_FR[d.getMonth()] + ' ' + d.getFullYear();
  }

  function hourlyRates(game, rates, nowMs) {
    const hours = hoursInCalendarMonth(nowMs);
    const revMonth = DCG.economy.clientRevenue(game);
    const expMonth = DCG.economy.expenses(game, rates);
    return {
      hoursInMonth: hours,
      daysInMonth: hours / 24,
      monthKey: calendarMonthKey(nowMs),
      revenue: revMonth / hours,
      electricity: expMonth.electricity / hours,
      water: expMonth.water / hours,
      maintenance: expMonth.maintenance / hours,
      expensesTotal: expMonth.total / hours
    };
  }

  function defaultRandomEvent(game, rng) {
    const roll = rng();
    const fmt = DCG.utils.fmt;
    if (roll < 0.18) {
      const bonus = 200 + Math.floor(rng() * 700);
      return { money: bonus, reputation: 1, text: `Contrat bonus : +${fmt(bonus)} €` };
    }
    if (roll < 0.30) {
      const loss = 120 + Math.floor(rng() * 500);
      return { money: -loss, reputation: -1, text: `Incident électrique : -${fmt(loss)} €` };
    }
    if (roll < 0.40) {
      return { money: 0, reputation: 2, text: 'Audit réussi : +2 réputation' };
    }
    if (roll < 0.48 && game.clients.length > 0) {
      const lost = game.clients.splice(Math.floor(rng() * game.clients.length), 1)[0];
      return { money: 0, reputation: -2, text: `Un client est parti (${lost?.name || 'client'})` };
    }
    if (roll < 0.56) {
      const bonus = 80 + Math.floor(rng() * 260);
      return { money: bonus, reputation: 0, text: `Optimisation énergie : +${fmt(bonus)} € économisés` };
    }
    return { money: 0, reputation: 0, text: 'Mois IRL stable, aucun incident majeur.' };
  }

  function ensureRealtime(game, nowMs) {
    const now = Number.isFinite(nowMs) ? nowMs : Date.now();
    if (!game.realtime || typeof game.realtime !== 'object') game.realtime = {};
    const rt = game.realtime;
    const numOr = (v, fb) => (Number.isFinite(Number(v)) ? Number(v) : fb);
    rt.lastTickAt = (rt.lastTickAt == null || !Number.isFinite(Number(rt.lastTickAt))) ? null : Number(rt.lastTickAt);
    rt.lastVisibleAt = (rt.lastVisibleAt == null || !Number.isFinite(Number(rt.lastVisibleAt))) ? null : Number(rt.lastVisibleAt);
    rt.currentMonthKey = typeof rt.currentMonthKey === 'string' && rt.currentMonthKey ? rt.currentMonthKey : calendarMonthKey(now);
    rt.monthEventKey = typeof rt.monthEventKey === 'string' && rt.monthEventKey ? rt.monthEventKey : null;
    rt.activeMs = Math.max(0, numOr(rt.activeMs, 0));
    rt.offlineMs = Math.max(0, Math.min(MAX_OFFLINE_MS, numOr(rt.offlineMs, 0)));
    rt.offlineEpisodeMs = Math.max(0, Math.min(MAX_OFFLINE_MS, numOr(rt.offlineEpisodeMs, 0)));
    rt.monthRevenue = numOr(rt.monthRevenue, 0);
    rt.monthElectricity = numOr(rt.monthElectricity, 0);
    rt.monthWater = numOr(rt.monthWater, 0);
    rt.monthMaintenance = numOr(rt.monthMaintenance, 0);
    rt.monthNet = numOr(rt.monthNet, 0);
    rt.monthHours = Math.max(0, Math.floor(numOr(rt.monthHours, 0)));
    rt.pendingWearFrac = Math.max(0, numOr(rt.pendingWearFrac, 0));
    return rt;
  }

  function finalizeCalendarMonth(game, rt, nextMonthKey) {
    const prevEvents = Array.isArray(game.lastLedger?.events) ? game.lastLedger.events.slice() : [];
    const totalCosts = rt.monthElectricity + rt.monthWater + rt.monthMaintenance;
    if (rt.monthHours > 0) {
      game.month = (Number(game.month) || 0) + 1;
      game.history.push({
        month: game.month,
        monthKey: rt.currentMonthKey,
        label: calendarMonthLabel(rt.currentMonthKey),
        revenue: round4(rt.monthRevenue),
        costs: round4(totalCosts),
        net: round4(rt.monthNet),
        hours: rt.monthHours,
        events: prevEvents
      });
      if (game.history.length > 60) game.history = game.history.slice(-60);
    }
    if (game.technician) {
      let repaired = 0;
      for (const item of game.items) {
        if (DCG.state.durability(item) < 100) {
          item.durability = 100;
          repaired++;
        }
      }
      if (repaired > 0) {
        prevEvents.push(`${repaired} machine(s) remises à 100 %`);
      }
    }
    rt.currentMonthKey = nextMonthKey;
    rt.monthRevenue = 0;
    rt.monthElectricity = 0;
    rt.monthWater = 0;
    rt.monthMaintenance = 0;
    rt.monthNet = 0;
    rt.monthHours = 0;
    if (game.lastLedger && typeof game.lastLedger === 'object') {
      game.lastLedger = {
        revenue: 0, electricity: 0, water: 0, maintenance: 0, net: 0,
        monthKey: nextMonthKey, hours: 0, events: []
      };
    }
  }

  function advanceRealtime(game, options) {
    const opts = options || {};
    const now = Number.isFinite(opts.now) ? opts.now : Date.now();
    const visible = Boolean(opts.visible);
    const rates = opts.rates || DCG.economy.DEFAULT_RATES;
    const services = opts.services || DCG.services || [];
    const rng = typeof opts.random === 'function' ? opts.random : Math.random;
    const eventFn = typeof opts.eventFn === 'function' ? opts.eventFn : defaultRandomEvent;

    const rt = ensureRealtime(game, now);
    const summary = {
      settledHours: 0,
      activeHours: 0,
      offlineHours: 0,
      revenue: 0,
      costs: 0,
      net: 0,
      cappedOffline: false,
      clockRewound: false,
      monthChanged: false,
      signedClients: 0,
      monthlyEvent: null
    };

    if (rt.lastTickAt == null) {
      rt.lastTickAt = now;
      if (visible) rt.lastVisibleAt = now;
      rt.currentMonthKey = calendarMonthKey(now);
      return summary;
    }

    const delta = now - rt.lastTickAt;
    if (delta < 0) {
      // Anti-farming : si l'horloge système recule, on recale sans versement.
      rt.lastTickAt = now;
      summary.clockRewound = true;
      return summary;
    }

    if (visible) {
      rt.offlineEpisodeMs = 0;
      rt.activeMs += delta;
      rt.lastVisibleAt = now;
    } else {
      const room = Math.max(0, MAX_OFFLINE_MS - rt.offlineEpisodeMs);
      const accepted = Math.min(delta, room);
      if (delta > room) summary.cappedOffline = true;
      rt.offlineEpisodeMs += accepted;
      rt.offlineMs += accepted;
    }

    let totalBucket = rt.activeMs + rt.offlineMs;
    const startCursor = now - totalBucket;
    let settledCursor = startCursor;

    while (rt.activeMs + rt.offlineMs >= HOUR_MS) {
      const activeUsed = Math.min(rt.activeMs, HOUR_MS);
      const offlineUsed = HOUR_MS - activeUsed;
      rt.activeMs -= activeUsed;
      rt.offlineMs -= offlineUsed;
      settledCursor += HOUR_MS;

      const payFactor = (activeUsed + offlineUsed * OFFLINE_PAY_RATE) / HOUR_MS;
      const hourDateMs = Math.min(now, settledCursor);
      const hourMonthKey = calendarMonthKey(hourDateMs);

      if (rt.currentMonthKey && hourMonthKey !== rt.currentMonthKey) {
        finalizeCalendarMonth(game, rt, hourMonthKey);
        summary.monthChanged = true;
      }

      const hr = hourlyRates(game, rates, hourDateMs);
      const rev = hr.revenue * payFactor;
      const elec = hr.electricity;
      const water = hr.water;
      const maint = hr.maintenance;
      const costs = elec + water + maint;
      let net = rev - costs;

      const monthEvents = Array.isArray(game.lastLedger?.events) ? game.lastLedger.events.slice() : [];
      if (rt.monthEventKey !== hourMonthKey && (game.items.length > 0 || game.clients.length > 0)) {
        const ev = eventFn(game, rng);
        rt.monthEventKey = hourMonthKey;
        if (ev) {
          net += Number(ev.money) || 0;
          if (ev.reputation) {
            game.reputation = Math.max(0, Math.min(100, (Number(game.reputation) || 0) + ev.reputation));
          }
          if (ev.text) monthEvents.push(ev.text);
          summary.monthlyEvent = ev;
        }
      }

      // Acquisitions horaires et réputation
      const overloaded = DCG.economy.usedPower(game) > DCG.economy.powerCap(game);
      const hasOnlineServer = game.items.some((i) => i.kind === 'server' && DCG.network.isConnected(game, i));
      const valid = hasOnlineServer && !overloaded;
      const cap = DCG.network.onlineCapacity(game);
      const freeSlots = Math.max(0, cap - game.clients.length);

      if (valid && freeSlots > 0 && game.offers.length > 0 && services.length > 0) {
        const prospects = Math.max(1, Math.floor((Number(game.reputation) || 0) / 22) + (game.upgrades.includes('marketing') ? 1 : 0));
        const signChance = game.clients.length === 0 ? 0.5 : Math.min(0.65, prospects * 0.12);

        if (rng() < signChance) {
          const available = services.filter((s) => game.offers.includes(s.id));

          if (available.length > 0) {
            const offer = available[Math.floor(rng() * available.length)];
            const name = CLIENT_NAMES[Math.floor(rng() * CLIENT_NAMES.length)] + ' ' + (game.clients.length + 1);

            game.clients.push({
              id: DCG.utils.uid(),
              name,
              offer: offer.id,
              price: offer.price,
              since: Number(game.month) || 0,
              sinceKey: hourMonthKey
            });

            summary.signedClients++;
            game.reputation = Math.min(100, (Number(game.reputation) || 0) + 1);
          }
        }
      }

      // Une seule pénalité de réputation maximum par heure.
      // La surcharge électrique est prioritaire sur les autres problèmes.
      const reputationPenaltyChance = overloaded
        ? 0.1
        : (!valid && game.offers.length > 0 ? 0.08 : 0);

      if (reputationPenaltyChance > 0 && rng() < reputationPenaltyChance) {
        game.reputation = Math.max(
          0,
          (Number(game.reputation) || 0) - 1
        );
      }

      // Usure progressive sur le mois réel
      rt.pendingWearFrac += (3.5 + (overloaded ? 2.5 : 0)) / hr.hoursInMonth;

      if (rt.pendingWearFrac >= 1) {
        const wear = Math.floor(rt.pendingWearFrac);
        rt.pendingWearFrac -= wear;
        const failed = [];

        for (const item of game.items) {
          const cur = DCG.state.durability(item);

          if (cur > 0) {
            item.durability = Math.max(0, cur - wear);

            if (item.durability === 0) {
              failed.push(item.code || DCG.equipCode(item));
            }
          }
        }

        if (failed.length) {
          monthEvents.push(`${failed.length} panne(s) : ${failed.slice(0, 2).join(', ')}${failed.length > 2 ? '…' : ''}`);
        }
      }

      game.money = round4((Number(game.money) || 0) + net);
      rt.monthRevenue = round4(rt.monthRevenue + rev);
      rt.monthElectricity = round4(rt.monthElectricity + elec);
      rt.monthWater = round4(rt.monthWater + water);
      rt.monthMaintenance = round4(rt.monthMaintenance + maint);
      rt.monthNet = round4(rt.monthNet + net);
      rt.monthHours += 1;

      game.lastLedger = {
        revenue: rt.monthRevenue,
        electricity: rt.monthElectricity,
        water: rt.monthWater,
        maintenance: rt.monthMaintenance,
        net: rt.monthNet,
        monthKey: rt.currentMonthKey,
        hours: rt.monthHours,
        events: monthEvents.slice(-8)
      };

      summary.settledHours += 1;
      summary.activeHours += activeUsed / HOUR_MS;
      summary.offlineHours += offlineUsed / HOUR_MS;
      summary.revenue = round4(summary.revenue + rev);
      summary.costs = round4(summary.costs + costs);
      summary.net = round4(summary.net + net);
    }

    rt.lastTickAt = now;
    return summary;
  }

  function msUntilNextHour(game) {
    const rt = game && game.realtime;

    if (!rt) return HOUR_MS;

    const elapsed = (Number(rt.activeMs) || 0) + (Number(rt.offlineMs) || 0);
    return Math.max(0, HOUR_MS - (elapsed % HOUR_MS));
  }

  DCG.realtime = {
    HOUR_MS,
    MAX_OFFLINE_HOURS,
    MAX_OFFLINE_MS,
    OFFLINE_PAY_RATE,
    daysInCalendarMonth,
    hoursInCalendarMonth,
    calendarMonthKey,
    calendarMonthLabel,
    hourlyRates,
    ensureRealtime,
    advanceRealtime,
    msUntilNextHour
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
