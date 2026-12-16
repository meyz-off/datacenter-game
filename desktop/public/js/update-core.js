// Comparaison de versions et sélection de l'asset de mise à jour.
// Compatible navigateur (window.DCGUpdateCore) et Node (module.exports).
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.DCGUpdateCore = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function parts(v) {
    var raw = String(v == null ? '' : v).replace(/^v/i, '').split(/[.+-]/);
    var out = [];
    for (var i = 0; i < 3; i++) out.push(parseInt(raw[i], 10) || 0);
    return out;
  }

  // -1 si a < b, 0 si égales, 1 si a > b.
  function compare(a, b) {
    var x = parts(a);
    var y = parts(b);
    for (var i = 0; i < 3; i++) {
      if (x[i] > y[i]) return 1;
      if (x[i] < y[i]) return -1;
    }
    return 0;
  }

  function isNewer(latest, current) {
    return compare(latest, current) > 0;
  }

  function assetFor(manifest, platform) {
    if (!manifest || !manifest.assets || !platform) return null;
    var url = manifest.assets[platform];
    return typeof url === 'string' && url.length ? url : null;
  }

  return { compare: compare, isNewer: isNewer, assetFor: assetFor };
});
