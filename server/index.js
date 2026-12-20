// Serveur Node.js de DataCenter Simulator 3D :
// - API REST de sauvegarde persistante (/api/health, GET/POST/DELETE /api/save)
// - stockage SQLite via node:sqlite (repli fichier JSON si indisponible)
// - service des fichiers statiques du build Vite (dist/) avec fallback SPA.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DIST = path.join(ROOT, 'dist');
const DATA_DIR = process.env.DATA_DIR ? path.resolve(process.env.DATA_DIR) : path.join(ROOT, 'data');
const PORT = Number(process.env.PORT) || 8787;
const HOST = process.env.HOST || '0.0.0.0';
const MAX_BODY_BYTES = 4 * 1024 * 1024;

fs.mkdirSync(DATA_DIR, { recursive: true });

// ------------------------------------------------------------- Stockage
let db = null;
try {
  db = new DatabaseSync(path.join(DATA_DIR, 'datacenter.sqlite'));
  db.exec(`
    CREATE TABLE IF NOT EXISTS saves (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      saved_at TEXT NOT NULL,
      payload TEXT NOT NULL
    )
  `);
} catch (err) {
  console.warn(`[db] SQLite indisponible (${err?.message || err}) — repli sur stockage fichier.`);
  db = null;
}
const FALLBACK_FILE = path.join(DATA_DIR, 'save.json');

function readSave() {
  let row = null;
  if (db) {
    const stmt = db.prepare('SELECT payload, saved_at FROM saves WHERE id = 1');
    row = stmt.get();
  } else if (fs.existsSync(FALLBACK_FILE)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(FALLBACK_FILE, 'utf8'));
      row = { payload: JSON.stringify(parsed.save), saved_at: parsed.savedAt };
    } catch { row = null; }
  }
  if (!row) return null;
  let save = null;
  try { save = JSON.parse(row.payload); } catch { save = null; }
  return { save, savedAt: row.saved_at };
}

function writeSave(payload, savedAt) {
  if (db) {
    const stmt = db.prepare(`
      INSERT INTO saves (id, saved_at, payload) VALUES (1, ?, ?)
      ON CONFLICT(id) DO UPDATE SET saved_at = excluded.saved_at, payload = excluded.payload
    `);
    stmt.run(savedAt, payload);
  } else {
    const save = JSON.parse(payload);
    fs.writeFileSync(FALLBACK_FILE, JSON.stringify({ savedAt, save }), 'utf8');
  }
}

function deleteSave() {
  if (db) {
    db.prepare('DELETE FROM saves WHERE id = 1').run();
  } else if (fs.existsSync(FALLBACK_FILE)) {
    fs.rmSync(FALLBACK_FILE, { force: true });
  }
}

// --------------------------------------------------------------- Helpers
function sendJson(res, status, data) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET,POST,DELETE,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type'
  });
  res.end(body);
}

function readBody(req, limit = MAX_BODY_BYTES) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > limit) {
        reject(Object.assign(new Error('Corps de requête trop volumineux'), { status: 413 }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

function validateSave(raw) {
  if (!raw || typeof raw !== 'object') return 'Sauvegarde vide ou invalide';
  const state = raw.state && typeof raw.state === 'object' ? raw.state : raw;
  if (!Array.isArray(state.rooms) || state.rooms.length === 0) return 'La sauvegarde ne contient aucune salle';
  if (!Array.isArray(state.equipment)) return 'La sauvegarde ne contient pas de parc matériel';
  return null;
}

// ------------------------------------------------------------ API REST
async function handleApi(req, res, url) {
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET,POST,DELETE,OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type'
    });
    res.end();
    return;
  }
  if (url.pathname === '/api/health' && req.method === 'GET') {
    return sendJson(res, 200, {
      ok: true, service: 'datacenter-simulator-3d', storage: db ? 'sqlite' : 'file',
      time: new Date().toISOString()
    });
  }
  if (url.pathname === '/api/save') {
    if (req.method === 'GET') {
      try {
        const row = readSave();
        if (!row) return sendJson(res, 200, { ok: true, save: null });
        return sendJson(res, 200, { ok: true, save: row.save, savedAt: row.savedAt });
      } catch (err) {
        return sendJson(res, 500, { ok: false, error: `Lecture impossible : ${err?.message || err}` });
      }
    }
    if (req.method === 'POST' || req.method === 'PUT') {
      try {
        const text = await readBody(req);
        let parsed;
        try { parsed = JSON.parse(text); } catch { return sendJson(res, 400, { ok: false, error: 'JSON invalide' }); }
        const problem = validateSave(parsed);
        if (problem) return sendJson(res, 400, { ok: false, error: problem });
        const savedAt = new Date().toISOString();
        const payload = JSON.stringify(parsed);
        writeSave(payload, savedAt);
        return sendJson(res, 200, { ok: true, savedAt });
      } catch (err) {
        const status = err?.status || 500;
        return sendJson(res, status, { ok: false, error: `Écriture impossible : ${err?.message || err}` });
      }
    }
    if (req.method === 'DELETE') {
      try {
        deleteSave();
        return sendJson(res, 200, { ok: true });
      } catch (err) {
        return sendJson(res, 500, { ok: false, error: `Suppression impossible : ${err?.message || err}` });
      }
    }
    return sendJson(res, 405, { ok: false, error: 'Méthode non autorisée' });
  }
  return sendJson(res, 404, { ok: false, error: 'Route API inconnue' });
}

// -------------------------------------------------------- Fichiers statiques
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp',
  '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf',
  '.wasm': 'application/wasm', '.txt': 'text/plain; charset=utf-8', '.map': 'application/json'
};

function serveStatic(req, res, url) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Méthode non autorisée');
    return;
  }
  let pathname;
  try { pathname = decodeURIComponent(url.pathname); } catch { pathname = '/'; }
  if (pathname === '/') pathname = '/index.html';
  const target = path.resolve(DIST, `.${pathname}`);
  if (!target.startsWith(DIST + path.sep) && target !== DIST) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Accès refusé');
    return;
  }
  let file = target;
  if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    // Fallback SPA : toute route inconnue sans extension renvoie index.html.
    if (!path.extname(pathname)) file = path.join(DIST, 'index.html');
  }
  if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    if (!fs.existsSync(path.join(DIST, 'index.html'))) {
      res.writeHead(503, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Build introuvable : exécutez « npm run build » puis relancez le serveur.');
      return;
    }
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Introuvable');
    return;
  }
  const ext = path.extname(file).toLowerCase();
  const stat = fs.statSync(file);
  const isAsset = file.startsWith(path.join(DIST, 'assets') + path.sep);
  res.writeHead(200, {
    'Content-Type': MIME[ext] || 'application/octet-stream',
    'Content-Length': stat.size,
    'Cache-Control': isAsset ? 'public, max-age=31536000, immutable' : 'no-cache'
  });
  if (req.method === 'HEAD') { res.end(); return; }
  fs.createReadStream(file).pipe(res);
}

// ---------------------------------------------------------------- Serveur
const server = http.createServer(async (req, res) => {
  let url;
  try { url = new URL(req.url, `http://${req.headers.host || 'localhost'}`); } catch {
    res.writeHead(400); res.end('Requête invalide'); return;
  }
  try {
    if (url.pathname.startsWith('/api/')) await handleApi(req, res, url);
    else serveStatic(req, res, url);
  } catch (err) {
    console.error('[server] Erreur non gérée', err);
    if (!res.headersSent) sendJson(res, 500, { ok: false, error: 'Erreur interne' });
    else res.end();
  }
});

server.listen(PORT, HOST, () => {
  console.log(`DataCenter Simulator 3D — serveur prêt sur http://localhost:${PORT} (stockage : ${db ? 'SQLite' : 'fichier JSON'})`);
});

function shutdown() {
  server.close(() => {
    try { db?.close(); } catch { /* ignore */ }
    process.exit(0);
  });
  setTimeout(() => process.exit(0), 1500).unref();
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
