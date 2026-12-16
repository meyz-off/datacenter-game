// Compatibilité : agrégateur des modules chargés séparément.
// Le jeu historique appelle `DCG.engine.*` ; les nouveaux modules peuvent être
// utilisés directement (DCG.state, DCG.network, DCG.economy, DCG.utils).
(function (root) {
  'use strict';
  const DCG = (root.DCG = root.DCG || {});
  DCG.engine = Object.assign(
    {},
    DCG.utils,
    DCG.state,
    DCG.network,
    DCG.economy,
    DCG.realtime,
    { equipCode: DCG.equipCode, DEFAULT_RATES: DCG.economy.DEFAULT_RATES }
  );
})(typeof globalThis !== 'undefined' ? globalThis : window);
