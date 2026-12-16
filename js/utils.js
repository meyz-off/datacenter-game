// Utilitaires partagés, sans dépendance vers le DOM ni vers l'état du jeu.
(function (root) {
  'use strict';
  const DCG = (root.DCG = root.DCG || {});

  function fmt(n) { return Math.round(n).toLocaleString('fr-FR'); }
  function normalizeSearch(value) {
    return String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('fr-FR').trim();
  }
  function uid() { return Math.random().toString(36).slice(2, 10); }

  DCG.utils = { fmt, normalizeSearch, uid };
})(typeof globalThis !== 'undefined' ? globalThis : window);
