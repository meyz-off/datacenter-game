// Comptes et API : base d'URL configurable, jeton local et appels HTTP.
// `API_BASE` est fourni par config.js ('' en web, URL du serveur en APK/Electron).
(function (root) {
  'use strict';
  const DCG = (root.DCG = root.DCG || {});
  const API_BASE = String((root.DCT_CONFIG && root.DCT_CONFIG.API_BASE) || '').replace(/\/$/, '');

  function getToken() {
    try { return root.localStorage ? root.localStorage.getItem('dct_token') : null; }
    catch (_) { return null; }
  }
  function setToken(token) {
    try { if (root.localStorage) root.localStorage.setItem('dct_token', token); }
    catch (_) { /* stockage indisponible : session non persistée */ }
  }

  async function api(url, body) {
    const headers = {};
    if (body) headers['Content-Type'] = 'application/json';
    const token = getToken();
    if (token) headers.Authorization = 'Bearer ' + token;
    let r;
    try {
      r = await fetch(`${API_BASE}${url}`, {
        method: body ? 'POST' : 'GET',
        headers,
        body: body ? JSON.stringify(body) : undefined
      });
    } catch (e) {
      throw Error('Serveur inaccessible. Vérifie que l’API HTTP est démarrée et accessible. Détail : ' + e.message);
    }
    let d;
    try { d = await r.json(); }
    catch (_) { throw Error('Réponse API invalide (HTTP ' + r.status + ')'); }
    if (!r.ok) throw Error(d.error || 'Erreur HTTP ' + r.status);
    if (d.token) setToken(d.token);
    return d;
  }

  DCG.accounts = { API_BASE, api, getToken, setToken };
})(typeof globalThis !== 'undefined' ? globalThis : window);
