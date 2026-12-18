#!/usr/bin/env node
// Prépare le bundle web reproductible dans dist/web.
// La version est lue depuis desktop/package.json : une seule source de vérité.
'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const version = JSON.parse(fs.readFileSync(path.join(ROOT, 'desktop', 'package.json'), 'utf8')).version;
const out = path.join(ROOT, 'dist', 'web');

function copy(file, dest) {
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.copyFileSync(path.join(ROOT, file), dest);
}

fs.rmSync(out, { recursive: true, force: true });
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const scripts = [...html.matchAll(/<script src="([^"]+)"/g)].map((m) => m[1]);
for (const src of scripts) {
  if (!fs.existsSync(path.join(ROOT, src))) throw new Error(`Script référencé introuvable : ${src}`);
}
copy('index.html', path.join(out, 'index.html'));
copy('style.css', path.join(out, 'style.css'));
copy('manifest.json', path.join(out, 'manifest.json'));
if (fs.existsSync(path.join(ROOT, 'update.json'))) copy('update.json', path.join(out, 'update.json'));
// game.js est à la racine et est référencé directement par index.html.
copy('game.js', path.join(out, 'game.js'));
for (const file of fs.readdirSync(path.join(ROOT, 'js'))) {
  if (file.endsWith('.js')) copy(path.join('js', file), path.join(out, 'js', file));
}
fs.writeFileSync(path.join(out, 'config.js'),
  '// Bundle web : même origine que l’API.\nwindow.DCT_CONFIG = { API_BASE: \'\' };\n');
fs.writeFileSync(path.join(out, 'build.json'), JSON.stringify({
  app: 'DataCenter Game', version, generatedAt: new Date().toISOString(),
  source: 'desktop/package.json', scripts
}, null, 2));

// Évite de produire un bundle incomplet si un script HTML n'a pas été copié.
for (const src of scripts) {
  if (!fs.existsSync(path.join(out, src))) throw new Error(`Script absent du bundle : ${src}`);
}

console.log(`Bundle web v${version} prêt : ${out}`);
console.log(`${scripts.length} scripts vérifiés, ${fs.readdirSync(path.join(out, 'js')).length} modules copiés.`);
console.log('Desktop : npm --prefix desktop run dist');
console.log('Android : reconstruire l’APK depuis le projet de build avec les fichiers de ce dépôt.');
