#!/usr/bin/env node
// Vérifications statiques rapides : architecture, sécurité Electron, reproductibilité.
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const failures = [];
const check = (ok, label) => { console.log(`${ok ? 'OK  ' : 'FAIL'} ${label}`); if (!ok) failures.push(label); };

const modules = ['utils', 'catalog', 'state', 'network', 'economy', 'realtime', 'engine', 'accounts', 'ui'];
const html = read('index.html');
check(modules.every((m) => fs.existsSync(path.join(ROOT, 'js', m + '.js'))), 'modules JavaScript présents');
check(fs.existsSync(path.join(ROOT, 'js', 'update-core.js')), 'module update-core présent');
check(fs.existsSync(path.join(ROOT, 'desktop', 'preload.js')), 'preload Electron présent');
check(fs.existsSync(path.join(ROOT, 'android', 'AndroidManifest.xml')), 'manifest Android présent');
const androidManifest = read('android/AndroidManifest.xml');
check(androidManifest.includes('REQUEST_INSTALL_PACKAGES'), 'permission install demandée');
check(fs.existsSync(path.join(ROOT, 'android', 'java', 'com', 'antigem', 'datacenterfalix', 'MainActivity.java')), 'MainActivity Android présent');
check(fs.existsSync(path.join(ROOT, 'android', 'java', 'com', 'antigem', 'datacenterfalix', 'UpdateBridge.java')), 'UpdateBridge Android présent');
const positions = modules.map((m) => html.indexOf(`js/${m}.js`));
check(positions.every((p, i) => p > 0 && (i === 0 || p > positions[i - 1])), 'ordre de chargement des modules correct');
check(html.indexOf('js/ui.js') < html.indexOf('game.js') && html.indexOf('game.js') > 0, 'game.js chargé après les modules');

const sharedFiles = [
  'game.js', 'index.html', 'style.css', 'manifest.json', 'update.json',
  ...modules.map((m) => `js/${m}.js`),
  'js/update-core.js', 'js/update.js'
];
const desktopDrift = sharedFiles.filter((file) => {
  const desktopFile = path.join(ROOT, 'desktop', 'public', file);
  return !fs.existsSync(desktopFile) || read(file) !== fs.readFileSync(desktopFile, 'utf8');
});
check(desktopDrift.length === 0, 'client desktop synchronisé avec la source racine');
if (desktopDrift.length) console.log(`   Divergences : ${desktopDrift.join(', ')}`);

const sandbox = { console };
sandbox.globalThis = sandbox;
vm.createContext(sandbox);
vm.runInContext(read('js/catalog.js'), sandbox);
check(sandbox.DCG.catalog.length === 43, '43 équipements dans le catalogue');
check(sandbox.DCG.wikiEntries.length === 43, '43 fiches Wiki');

const main = read(path.join('desktop', 'main.js'));
check(main.includes('preload: path.join(__dirname, \'preload.js\')'), 'Electron : preload configuré');
check(!/webSecurity\s*:\s*false/.test(main), 'Electron : webSecurity activé');
check(/contextIsolation\s*:\s*true/.test(main), 'Electron : contextIsolation activé');
check(/nodeIntegration\s*:\s*false/.test(main), 'Electron : nodeIntegration désactivé');
check(/will-navigate/.test(main) && /new-window|setWindowOpenHandler/.test(main), 'Electron : navigation externe filtrée');
check(/ALLOWED_EXTERNAL/.test(main), 'Electron : liste blanche de liens définie');

const workflow = read(path.join('.github', 'workflows', 'build-desktop.yml'));
check(!/v1\.5\.\d/.test(workflow), 'workflow : aucun tag figé');
check(!/overwrite_files/.test(workflow), 'workflow : aucune écrasement de release');
check(/desktop\/package\.json/.test(workflow), 'workflow : version lue depuis desktop/package.json');
check(/upload-artifact/.test(workflow), 'workflow : artefacts publiés sans créer de release');

console.log(`\n${failures.length} échec(s)`);
process.exit(failures.length ? 1 : 0);
