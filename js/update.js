// Détection de mise à jour et lancement de l'installation selon la plateforme.
// Les clients natifs exposent window.dcgUpdater (Electron preload / bridge Android).
(function () {
  'use strict';

  var core = window.DCGUpdateCore;
  var banner = document.getElementById('updateBanner');
  var versionEl = document.getElementById('updateVersion');
  var btn = document.getElementById('updateNowBtn');
  if (!core || !banner || !versionEl || !btn) return;

  function platform() {
    var ua = navigator.userAgent || '';
    if (/Android/i.test(ua)) return 'android';
    if (/Windows/i.test(ua)) return 'windows';
    if (/Linux|X11/i.test(ua)) return 'linux';
    return 'web';
  }

  function hasBridge() {
    return !!(window.dcgUpdater && typeof window.dcgUpdater.check === 'function' &&
      typeof window.dcgUpdater.install === 'function');
  }

  function loadManifest() {
    if (hasBridge()) {
      return Promise.resolve()
        .then(function () { return window.dcgUpdater.check(); })
        .then(function (value) { return typeof value === 'string' ? JSON.parse(value) : value; });
    }
    return fetch('update.json')
      .then(function (r) { return r.ok ? r.json() : Promise.reject(new Error('bad response')); });
  }

  function resolveCurrentVersion(manifest) {
    if (window.dcgUpdater && typeof window.dcgUpdater.version === 'function') {
      try {
        return Promise.resolve(window.dcgUpdater.version()).then(function (v) {
          return v || (manifest && manifest.currentVersion) || '0.0.0';
        });
      } catch (e) { /* repli */ }
    }
    return Promise.resolve((manifest && manifest.currentVersion) || '0.0.0');
  }

  function show(manifest) {
    if (!manifest) return;
    if (typeof manifest.available === 'boolean' && !manifest.available) {
      banner.classList.add('hidden');
      return;
    }
    resolveCurrentVersion(manifest).then(function (current) {
      if (!core.isNewer(manifest.latestVersion, current)) {
        banner.classList.add('hidden');
        return;
      }
      versionEl.textContent = 'v' + manifest.latestVersion;
      banner.classList.remove('hidden');
      btn.onclick = function () {
        if (hasBridge()) {
          try { window.dcgUpdater.install(JSON.stringify(manifest)); } catch (e) { /* ignoré */ }
          return;
        }
        var url = core.assetFor(manifest, platform()) || manifest.releaseUrl;
        if (url) window.open(url, '_blank');
      };
    });
  }

  // Les clients Android appellent ce callback quand le manifeste est prêt.
  window.dcgOnUpdateInfo = function (json) {
    try { show(typeof json === 'string' ? JSON.parse(json) : json); } catch (e) { /* ignoré */ }
  };

  loadManifest().then(show).catch(function () { /* hors ligne : rien à afficher */ });
})();
