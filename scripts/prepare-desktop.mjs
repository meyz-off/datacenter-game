// Prépare l'application desktop Electron :
// - copie le build web (dist/) dans desktop/web/
// - copie l'icône de l'application dans desktop/build/icon.png
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(ROOT, 'dist');
const DESKTOP = path.join(ROOT, 'desktop');
const WEB = path.join(DESKTOP, 'web');

if (!fs.existsSync(path.join(DIST, 'index.html'))) {
  console.error('✖ Build web introuvable. Lancez « npm run build » avant de préparer le desktop.');
  process.exit(1);
}

fs.rmSync(WEB, { recursive: true, force: true });
fs.mkdirSync(WEB, { recursive: true });
fs.cpSync(DIST, WEB, { recursive: true });

const iconSrc = path.join(ROOT, 'public', 'icons', 'icon-512.png');
const iconDir = path.join(DESKTOP, 'build');
if (fs.existsSync(iconSrc)) {
  fs.mkdirSync(iconDir, { recursive: true });
  fs.copyFileSync(iconSrc, path.join(iconDir, 'icon.png'));
}

const files = fs.readdirSync(WEB).length;
console.log(`✔ Application desktop préparée : ${files} entrées copiées dans desktop/web/`);
