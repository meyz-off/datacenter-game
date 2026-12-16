#!/usr/bin/env node
// Serveur de développement local, sans dépendance.
// - sert les fichiers du dépôt (interface + modules JS)
// - fournit une API minimale en mémoire pour pouvoir jouer sans le serveur Falix
// - DCT_API_BASE peut être surchargé : DCT_API_BASE=https://datacenter-game.falix.org npm start
'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT = path.resolve(__dirname, '..');
const PORT = Number(process.env.PORT || 8080);
const API_BASE = process.env.DCT_API_BASE || '';
const DATA_FILE = path.join(ROOT, '.dev-data.json');
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.png': 'image/png', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json'
};

function readDb() {
  try { return JSON.parse(fs.readFileSync(DATA_FILE, 'utf8')); }
  catch (_) { return { users: [], games: {} }; }
}
function writeDb(db) { fs.writeFileSync(DATA_FILE, JSON.stringify(db, null, 2)); }
function hash(password) { return crypto.createHash('sha256').update(String(password)).digest('hex'); }
function defaultGame(company) {
  return {
    company: company || 'Mon entreprise', money: 6500, reputation: 48, month: 0,
    items: [], cables: [], offers: [], upgrades: [], clients: [], history: [],
    lastLedger: null, technician: false, version: 4,
    advent: { year: new Date().getFullYear(), claimed: {} }
  };
}
function body(req) {
  return new Promise((resolve) => {
    let raw = '';
    req.on('data', (c) => { raw += c; });
    req.on('end', () => { try { resolve(raw ? JSON.parse(raw) : {}); } catch (_) { resolve({}); } });
  });
}
function send(res, status, data) {
  const payload = JSON.stringify(data);
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Content-Length': Buffer.byteLength(payload) });
  res.end(payload);
}
function userFrom(req, db) {
  const token = String(req.headers.authorization || '').replace(/^Bearer\s+/, '');
  const user = db.users.find((u) => u.token === token);
  return user || null;
}
function score(game) {
  const items = Array.isArray(game.items) ? game.items : [];
  return Math.round(Number(game.money || 0) + items.reduce((s, i) => s + Number(i.cost || 0) * 0.4, 0));
}

async function handleApi(req, res, url) {
  const db = readDb();
  const payload = req.method === 'POST' ? await body(req) : {};
  if (url.pathname === '/api/register' || url.pathname === '/api/login') {
    const username = String(payload.username || '').trim();
    if (!username || !payload.password) return send(res, 400, { error: 'Identifiants manquants.' });
    let user = db.users.find((u) => u.username === username);
    if (url.pathname === '/api/login') {
      if (!user || user.password !== hash(payload.password)) return send(res, 401, { error: 'Identifiants incorrects.' });
    } else {
      if (user) return send(res, 409, { error: 'Ce nom d’utilisateur existe déjà.' });
      user = {
        username, password: hash(payload.password),
        company: String(payload.company || '').trim() || 'Mon entreprise',
        token: crypto.randomBytes(24).toString('hex')
      };
      db.users.push(user);
      db.games[username] = defaultGame(user.company);
      writeDb(db);
    }
    return send(res, 200, { ok: true, token: user.token, user: { username: user.username, company: user.company }, game: db.games[username] });
  }
  const user = userFrom(req, db);
  if (!user) return send(res, 401, { error: 'Session expirée. Reconnecte-toi.' });
  if (url.pathname === '/api/me') return send(res, 200, { user: { username: user.username, company: user.company }, game: db.games[user.username] });
  if (url.pathname === '/api/save') {
    if (!payload.game || typeof payload.game !== 'object') return send(res, 400, { error: 'Sauvegarde invalide.' });
    db.games[user.username] = payload.game;
    writeDb(db);
    return send(res, 200, { ok: true, savedAt: Date.now() });
  }
  if (url.pathname === '/api/logout') { user.token = crypto.randomBytes(24).toString('hex'); writeDb(db); return send(res, 200, { ok: true }); }
  if (url.pathname === '/api/leaderboard') {
    const ranking = db.users.map((u) => {
      const g = db.games[u.username] || defaultGame(u.company);
      return { username: u.username, company: g.company || u.company, reputation: Number(g.reputation) || 0, month: Number(g.month) || 0, score: score(g) };
    }).sort((a, b) => b.score - a.score);
    return send(res, 200, { ranking });
  }
  if (url.pathname === '/api/stats') {
    const games = Object.values(db.games);
    return send(res, 200, { players: games.length, topScore: games.reduce((m, g) => Math.max(m, score(g)), 0), version: '4.1.0-dev' });
  }
  return send(res, 404, { error: 'Route inconnue.' });
}

function serveFile(res, filePath) {
  let content;
  try { content = fs.readFileSync(filePath); }
  catch (_) { send(res, 404, { error: 'Fichier introuvable.' }); return; }
  const ext = path.extname(filePath).toLowerCase();
  const headers = { 'Content-Type': TYPES[ext] || 'application/octet-stream', 'Cache-Control': 'no-store' };
  if (path.basename(filePath) === 'config.js') {
    content = Buffer.from(`// Généré par npm start (${new Date().toISOString()})\nwindow.DCT_CONFIG = { API_BASE: ${JSON.stringify(API_BASE)} };\n`);
  }
  res.writeHead(200, headers);
  res.end(content);
}

http.createServer((req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);
  if (url.pathname.startsWith('/api/')) { handleApi(req, res, url).catch((e) => send(res, 500, { error: e.message })); return; }
  const relative = decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname).replace(/^\/+/, '');
  const filePath = path.resolve(ROOT, relative);
  if (!filePath.startsWith(ROOT + path.sep)) { send(res, 403, { error: 'Accès refusé.' }); return; }
  serveFile(res, filePath);
}).listen(PORT, () => {
  console.log(`DataCenter Game (développement) : http://localhost:${PORT}`);
  console.log(`API_BASE : ${API_BASE || '(same-origin, API locale intégrée)'}`);
  console.log(`Données locales : ${DATA_FILE}`);
});
