// Vérifie update.json et affiche une bannière si une version plus récente existe.
(function () {
  'use strict';
  const banner = document.getElementById('updateBanner');
  const versionEl = document.getElementById('updateVersion');
  const btn = document.getElementById('updateNowBtn');
  if (!banner || !versionEl || !btn) return;
  fetch('update.json')
    .then((r) => (r.ok ? r.json() : Promise.reject(new Error('bad'))))
    .then((data) => {
      if (data && data.latestVersion && data.latestVersion !== data.currentVersion) {
        versionEl.textContent = 'v' + data.latestVersion;
        banner.classList.remove('hidden');
        btn.onclick = () => { window.open(data.releaseUrl, '_blank'); };
      }
    })
    .catch(() => {});
})();
