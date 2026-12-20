// Vérification statique du projet : syntaxe JS, imports/exports nommés,
// chargement des modules de simulation, équilibre des accolades CSS et
// références de base dans index.html. Aucune dépendance externe.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const errors = [];
const warnings = [];
let checks = 0;

const rel = (p) => path.relative(ROOT, p);
const fail = (msg) => errors.push(msg);

function walk(dir, filter, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === 'node_modules' || entry.name === 'dist' || entry.name === '.git' || entry.name === 'data') continue;
      walk(full, filter, out);
    } else if (filter(full)) out.push(full);
  }
  return out;
}

// ---------------------------------------------------------------- 1. Syntaxe
const jsFiles = [
  ...walk(path.join(ROOT, 'src'), (f) => f.endsWith('.js')),
  ...walk(path.join(ROOT, 'server'), (f) => f.endsWith('.js')),
  ...walk(path.join(ROOT, 'tests'), (f) => f.endsWith('.js'))
];
for (const extra of ['vite.config.js', 'scripts/check.js']) {
  const p = path.join(ROOT, extra);
  if (fs.existsSync(p)) jsFiles.push(p);
}
for (const file of jsFiles) {
  checks++;
  const res = spawnSync(process.execPath, ['--check', file], { encoding: 'utf8' });
  if (res.status !== 0) fail(`Syntaxe invalide dans ${rel(file)} :\n${(res.stderr || '').trim()}`);
}

// ------------------------------------------------- 2. Exports / imports nommés
const exportCache = new Map();
const exportRe = {
  decl: /export\s+(?:async\s+)?(?:function|class|const|let|var)\s+([A-Za-z_$][\w$]*)/g,
  list: /export\s*\{([^}]*)\}(?:\s*from\s*['"]([^'"]+)['"])?/g,
  star: /export\s+\*\s+from\s+['"]([^'"]+)['"]/g,
  default: /export\s+default\b/g
};

function resolveModule(fromFile, spec) {
  if (!spec.startsWith('.')) return null;
  let target = path.resolve(path.dirname(fromFile), spec);
  if (!fs.existsSync(target) && fs.existsSync(`${target}.js`)) target = `${target}.js`;
  if (fs.existsSync(target) && fs.statSync(target).isDirectory()) target = path.join(target, 'index.js');
  return target;
}

function parseExportList(body) {
  const names = [];
  for (const part of body.split(',')) {
    const clean = part.trim().replace(/^type\s+/, '');
    if (!clean) continue;
    const m = /^([A-Za-z_$][\w$]*)(?:\s+as\s+([A-Za-z_$][\w$]*))?$/.exec(clean);
    if (m) names.push(m[2] || m[1]);
  }
  return names;
}

function exportsOf(file, seen = new Set()) {
  if (exportCache.has(file)) return exportCache.get(file);
  if (seen.has(file)) return new Set();
  seen.add(file);
  const names = new Set();
  const src = fs.readFileSync(file, 'utf8');
  let m;
  exportRe.decl.lastIndex = 0;
  while ((m = exportRe.decl.exec(src))) names.add(m[1]);
  exportRe.default.lastIndex = 0;
  if (exportRe.default.test(src)) names.add('default');
  exportRe.list.lastIndex = 0;
  while ((m = exportRe.list.exec(src))) {
    const body = m[1].trim();
    const source = m[2];
    if (source) {
      const target = resolveModule(file, source);
      const targetExports = target ? exportsOf(target, seen) : new Set();
      // `export { a as b } from` : le nom exporté est l'alias (ou le nom si pas d'alias).
      let inner;
      const listRe = /([A-Za-z_$][\w$]*)(?:\s+as\s+([A-Za-z_$][\w$]*))?/g;
      while ((inner = listRe.exec(body))) names.add(inner[2] || inner[1]);
      if (target) for (const n of targetExports) void n;
    } else {
      for (const n of parseExportList(body)) names.add(n);
    }
  }
  exportRe.star.lastIndex = 0;
  while ((m = exportRe.star.exec(src))) {
    const target = resolveModule(file, m[1]);
    if (target) for (const n of exportsOf(target, seen)) if (n !== 'default') names.add(n);
  }
  exportCache.set(file, names);
  return names;
}

const importFromRe = /import\s+([\s\S]*?)\s+from\s+['"]([^'"]+)['"]\s*;?/g;
for (const file of jsFiles) {
  if (file.includes(`${path.sep}tests${path.sep}`) && false) continue;
  const src = fs.readFileSync(file, 'utf8');
  // Retire les commentaires de bloc pour éviter les faux positifs.
  const clean = src.replace(/\/\*[\s\S]*?\*\//g, '');
  importFromRe.lastIndex = 0;
  let m;
  while ((m = importFromRe.exec(clean))) {
    const clause = m[1].trim();
    const spec = m[2];
    const target = resolveModule(file, spec);
    if (target && !target.endsWith('.css')) {
      if (!fs.existsSync(target)) {
        fail(`Import introuvable dans ${rel(file)} : '${spec}'`);
        continue;
      }
      const brace = /\{([\s\S]*?)\}/.exec(clause);
      if (brace) {
        const targetExports = exportsOf(target);
        for (const part of brace[1].split(',')) {
          const cleanPart = part.trim().replace(/^type\s+/, '');
          if (!cleanPart) continue;
          const nm = /^([A-Za-z_$][\w$]*)(?:\s+as\s+[A-Za-z_$][\w$]*)?$/.exec(cleanPart);
          if (!nm) { fail(`Spécification d'import illisible dans ${rel(file)} : « ${cleanPart} »`); continue; }
          checks++;
          if (!targetExports.has(nm[1])) {
            fail(`Import nommé manquant : '${nm[1]}' importé de '${spec}' par ${rel(file)} (exports : ${[...targetExports].join(', ') || 'aucun'})`);
          }
        }
      }
    } else if (target && target.endsWith('.css')) {
      if (!fs.existsSync(target)) fail(`Feuille de style introuvable dans ${rel(file)} : '${spec}'`);
    }
  }
  // Imports dynamiques relatifs.
  const dynRe = /import\(\s*['"](\.[^'"]+)['"]\s*\)/g;
  while ((m = dynRe.exec(clean))) {
    const target = resolveModule(file, m[1]);
    if (!target || !fs.existsSync(target)) fail(`Import dynamique introuvable dans ${rel(file)} : '${m[1]}'`);
  }
}

// ------------------------------------------ 3. Chargement réel des modules purs
const gameDir = path.join(ROOT, 'src', 'game');
for (const file of walk(gameDir, (f) => f.endsWith('.js'))) {
  checks++;
  try {
    const mod = await import(pathToFileURL(file).href);
    if (Object.keys(mod).length === 0) warnings.push(`${rel(file)} n'exporte rien`);
  } catch (err) {
    fail(`Chargement impossible de ${rel(file)} : ${err.message}`);
  }
}
try {
  const game = await import(pathToFileURL(path.join(gameDir, 'index.js')).href);
  const required = ['createInitialState', 'computeMetrics', 'tick', 'serializeSave', 'normalizeState', 'parseSave', 'CATALOG', 'placeEquipment', 'addCable', 'buildRoom', 'repairEquipment', 'hireTechnician'];
  for (const name of required) {
    checks++;
    if (typeof game[name] === 'undefined') fail(`Export attendu absent de src/game/index.js : ${name}`);
  }
  const state = game.createInitialState();
  const metrics = game.computeMetrics(state);
  if (!metrics || !metrics.power || !metrics.finance || !metrics.network) fail('computeMetrics ne retourne pas la structure attendue');
  checks++;
} catch (err) {
  fail(`Modules de simulation non chargeables : ${err.message}`);
}

// ------------------------------------------------------------ 4. Feuille CSS
const cssPath = path.join(ROOT, 'src', 'styles.css');
if (!fs.existsSync(cssPath)) fail('src/styles.css manquant');
else {
  checks++;
  const css = fs.readFileSync(cssPath, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  let depth = 0, line = 1;
  for (const ch of css) {
    if (ch === '\n') line++;
    if (ch === '{') depth++;
    else if (ch === '}') { depth--; if (depth < 0) { fail(`Accolade fermante en trop dans src/styles.css (ligne ${line})`); break; } }
  }
  if (depth !== 0) fail(`Accolades CSS non équilibrées dans src/styles.css (solde ${depth})`);
  if (!/\.room-label\b/.test(css) || !/\.temp-critical\b/.test(css)) fail('Classes d’étiquettes 3D absentes de src/styles.css');
  if (!/@media[^{]*max-width/.test(css)) fail('Aucune media query responsive dans src/styles.css');
}

// --------------------------------------------------------- 5. index.html & co
const htmlPath = path.join(ROOT, 'index.html');
if (!fs.existsSync(htmlPath)) fail('index.html manquant');
else {
  checks++;
  const html = fs.readFileSync(htmlPath, 'utf8');
  const refs = [...html.matchAll(/(?:src|href)="(\/[^"]+)"/g)].map((m) => m[1]);
  for (const ref of refs) {
    if (ref.startsWith('//')) continue;
    const target = path.join(ROOT, ref.slice(1));
    checks++;
    if (!fs.existsSync(target)) fail(`Ressource référencée introuvable dans index.html : ${ref}`);
  }
  for (const id of ['app', 'scene-container', 'panel', 'nav-rail', 'toasts', 'placement-bar', 'cabling-bar']) {
    checks++;
    if (!new RegExp(`id=["']${id}["']`).test(html)) fail(`Élément #${id} absent d'index.html`);
  }
}

for (const [file, label] of [['vite.config.js', 'vite.config.js'], ['capacitor.config.json', 'capacitor.config.json'], ['package.json', 'package.json']]) {
  checks++;
  if (!fs.existsSync(path.join(ROOT, file))) fail(`${label} manquant`);
}
try {
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  for (const script of ['dev', 'build', 'start', 'test', 'check']) {
    checks++;
    if (!pkg.scripts?.[script]) fail(`Script npm manquant : ${script}`);
  }
  const cap = JSON.parse(fs.readFileSync(path.join(ROOT, 'capacitor.config.json'), 'utf8'));
  if (!cap.appId || !cap.webDir) fail('capacitor.config.json incomplet (appId/webDir)');
} catch (err) {
  fail(`JSON invalide : ${err.message}`);
}

// -------------------------------------------------------------------- Bilan
for (const w of warnings) console.warn(`  ⚠ ${w}`);
if (errors.length) {
  console.error(`\n✖ ${errors.length} erreur(s) détectée(s) sur ${checks} vérifications :`);
  for (const e of errors) console.error(`  - ${e}`);
  process.exit(1);
}
console.log(`✔ Vérification statique réussie : ${checks} contrôles, ${jsFiles.length} fichiers JS, 0 erreur.`);
