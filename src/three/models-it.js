// Modèles 3D détaillés : baies 19", serveurs (1U/2U/4U/GPU/NAS/dense/tour),
// équipements réseau et arrivée fibre opérateur.
import * as THREE from 'three';
import { GRID } from '../game/catalog.js';
import {
  M, std, accentMat, glowMat, roundedBoxGeo, boxGeo, addBox, addCyl, addPlane, addTorus,
  screenMat, plateMat, grilleTexture, portLayoutFor, addLed, addFan, addVentSlots, addPortJack,
  addChassisFace
} from './kit.js';

const railTexCache = new Map();
function railMat(U) {
  const key = `rail|${U}`;
  if (railTexCache.has(key)) return railTexCache.get(key);
  const canvas = document.createElement('canvas');
  canvas.width = 64; canvas.height = 512;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#1b2430'; ctx.fillRect(0, 0, 64, 512);
  ctx.fillStyle = '#93a4b8';
  ctx.fillRect(0, 0, 4, 512); ctx.fillRect(60, 0, 4, 512);
  const step = 512 / U;
  for (let i = 0; i <= U; i++) {
    const y = 512 - i * step;
    ctx.fillStyle = i % 5 === 0 ? '#e2e8f0' : '#64748b';
    ctx.fillRect(i % 5 === 0 ? 4 : 8, Math.min(511, y), i % 5 === 0 ? 24 : 14, 1.5);
    ctx.fillStyle = 'rgba(2,6,12,.8)'; ctx.fillRect(28, Math.max(0, y - step), 18, Math.max(1, step - 1.5));
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.45, metalness: 0.7 });
  railTexCache.set(key, mat);
  return mat;
}
let grilleMatCache = null;
function grilleMat() {
  if (grilleMatCache) return grilleMatCache;
  grilleMatCache = new THREE.MeshStandardMaterial({
    map: grilleTexture('#060a10', '#182231', 16, 20), roughness: 0.6, metalness: 0.55
  });
  return grilleMatCache;
}

// ---------------------------------------------------------------------- Baie
export function buildRack(c) {
  const g = new THREE.Group();
  const w = c.w, d = c.d, h = c.h, U = c.capacityU || 42;
  const unit = GRID.rackUnit;
  const railH = U * unit;
  const railBaseY = -U * unit / 2 + 0.01;
  const railCenterY = railBaseY + railH / 2;
  const innerW = c.rackInnerWidth || 0.4826;
  const faceZ = d / 2;

  // Pieds et plinthe.
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    addCyl(g, M.rubber, 0.028, 0.034, 0.03, sx * (w / 2 - 0.07), -h / 2 + 0.012, sz * (d / 2 - 0.08), 12);
  }
  addBox(g, M.dark, w * 1.01, 0.07, d * 1.01, 0, -h / 2 + 0.07, 0, 0.012);
  // Chapiteau et fond.
  addBox(g, M.chassis, w * 1.02, 0.05, d * 1.02, 0, h / 2 - 0.035, 0, 0.016);
  addBox(g, M.panel, w * 0.86, 0.012, d * 0.62, 0, h / 2 - 0.008, -0.09, 0.004);

  // Montants de structure.
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    addBox(g, M.chassis, 0.045, h - 0.12, 0.045, sx * (w / 2 - 0.028), 0.005, sz * (faceZ - 0.03), 0.009);
  }
  // Joues latérales ajourées.
  for (const sx of [-1, 1]) {
    addBox(g, M.dark, 0.016, h - 0.15, d - 0.11, sx * (w / 2 - 0.006), 0.0, -0.015, 0.006);
    for (let i = 0; i < 9; i++) {
      addBox(g, M.black, 0.01, 0.018, d * 0.56, sx * (w / 2 + 0.002), -h * 0.30 + i * h * 0.072, -0.06, 0.002);
    }
    addBox(g, std('#334b66', 0.6, 0.35), 0.018, 0.02, d * 0.78, sx * (w / 2 + 0.001), h * 0.36, -0.02, 0.003);
  }
  // Panneau arrière.
  addBox(g, M.dark, w - 0.075, h - 0.14, 0.024, 0, 0.005, -faceZ + 0.018, 0.008);
  addBox(g, M.black, w - 0.11, h - 0.17, 0.016, 0, 0.005, -faceZ + 0.075, 0.004);
  // Passage de câbles et ventilateurs de toit.
  addVentSlots(g, M.black, 6, w * 0.52, 0.018, 0.055, 0, -h / 2 + 0.13, -faceZ + 0.032, 0.008);
  addFan(g, { x: -0.17, y: h / 2 - 0.004, z: -0.11, radius: 0.07, axis: 'y', speed: 5, frame: M.dark, bladeMat: M.metal });
  addFan(g, { x: 0.17, y: h / 2 - 0.004, z: -0.11, radius: 0.07, axis: 'y', speed: 5, frame: M.dark, bladeMat: M.metal });

  // Rails 19" gradués et rails de montage.
  for (const sx of [-1, 1]) {
    addBox(g, M.metal, 0.032, railH, 0.02, sx * (innerW / 2 + 0.04), railCenterY, faceZ - 0.09, 0.002);
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(0.028, railH), railMat(U));
    plane.position.set(sx * (innerW / 2 + 0.024), railCenterY, faceZ - 0.078);
    g.add(plane);
  }
  // Fond de baie et montants internes.
  addBox(g, M.panel, innerW + 0.13, railH + 0.05, 0.02, 0, railCenterY, faceZ - 0.19, 0.004);

  // Bandeau supérieur : voyants et plaque de capacité.
  const headY = h / 2 - 0.058;
  addBox(g, M.panel, w - 0.085, 0.048, 0.03, 0, headY, faceZ - 0.012, 0.006);
  addLed(g, -0.30, headY, faceZ + 0.006, '#22c55e', 0.0048, 'power');
  addLed(g, -0.265, headY, faceZ + 0.006, '#38bdf8', 0.0042, 'activity');
  addLed(g, -0.235, headY, faceZ + 0.006, '#f59e0b', 0.0042, 'fault');
  addPlane(g, plateMat(`${c.short.toUpperCase()} · ${U}U`, '#e2e8f0', '#0a111d', 256, 48), 0.20, 0.032, 0.19, headY, faceZ + 0.005);
  // Logo latéral et prises de terre.
  addCyl(g, M.silver, 0.007, 0.007, 0.012, w / 2 - 0.037, headY, faceZ + 0.006, 8, 'z');

  // Porte vitrée entrouverte (charnière à gauche).
  const door = new THREE.Group();
  door.position.set(-w / 2 + 0.04, 0, faceZ + 0.004);
  door.rotation.y = -1.06;
  g.add(door);
  const dw = w - 0.085, dh = h - 0.155;
  addBox(door, M.glass, dw - 0.03, dh - 0.035, 0.0035, dw / 2, 0, 0.014, 0.001);
  addBox(door, M.chassis, dw, 0.032, 0.026, dw / 2, dh / 2 - 0.016, 0.006, 0.006);
  addBox(door, M.chassis, dw, 0.032, 0.026, dw / 2, -dh / 2 + 0.016, 0.006, 0.006);
  addBox(door, M.chassis, 0.032, dh, 0.026, 0.016, 0, 0.006, 0.006);
  addBox(door, M.chassis, 0.032, dh, 0.026, dw - 0.016, 0, 0.006, 0.006);
  addBox(door, M.black, 0.012, dh - 0.05, 0.022, dw * 0.36, 0, 0.006, 0.003);
  addBox(door, M.silver, 0.018, 0.16, 0.03, dw - 0.036, 0, 0.02, 0.005);
  addCyl(door, M.metal, 0.008, 0.008, 0.04, 0.006, dh * 0.32, 0.004, 8);
  addCyl(door, M.metal, 0.008, 0.008, 0.04, 0.006, -dh * 0.32, 0.004, 8);
  addLed(door, dw - 0.07, -0.12, 0.024, '#38bdf8', 0.0038, 'lock');

  // Bandeau de protection anti-choc en bas de porte.
  addBox(g, std('#334155', 0.5, 0.55), w * 0.68, 0.014, 0.012, 0, -h / 2 + 0.115, faceZ - 0.022, 0.003);
  g.userData.kind = 'rack';
  return g;
}

// ------------------------------------------------------------------- Serveurs
function driveBay(g, x, y, w, h, z, accent = '#22c55e') {
  addBox(g, M.dark, w, h, 0.016, x, y, z + 0.001, 0.002);
  addBox(g, M.black, w * 0.84, h * 0.70, 0.008, x, y, z + 0.010, 0.0015);
  addBox(g, M.metal, w * 0.84, Math.max(0.003, h * 0.07), 0.008, x, y + h * 0.20, z + 0.015, 0.001);
  addBox(g, M.silver, w * 0.17, h * 0.52, 0.011, x - w * 0.31, y, z + 0.017, 0.0018);
  addLed(g, x + w * 0.30, y, z + 0.013, accent, Math.min(0.0019, h * 0.09), 'drive');
}
function serverRightPanel(g, c, rx, rw, H, z, text, accent) {
  const cy = Math.max(H * 0.13, 0.006);
  const sw = Math.min(0.105, rw * 0.62), sh = Math.min(0.036, H * 0.36);
  addBox(g, M.black, sw + 0.012, sh + 0.010, 0.006, rx - rw * 0.13, cy, z + 0.002, 0.002);
  addPlane(g, screenMat(text, accent), sw, sh, rx - rw * 0.13, cy, z + 0.0065);
  const ledR = Math.min(0.0036, H * 0.075);
  addLed(g, rx + rw * 0.24, H * 0.18, z + 0.006, '#22c55e', ledR, 'power');
  addLed(g, rx + rw * 0.33, H * 0.18, z + 0.006, accent, ledR, 'activity');
  addLed(g, rx + rw * 0.42, H * 0.18, z + 0.006, '#f59e0b', ledR, 'temp');
  addCyl(g, M.silver, 0.007, 0.007, 0.008, rx + rw * 0.32, -H * 0.20, z + 0.006, 14, 'z');
  addCyl(g, glowMat(accent, 0.9), 0.0036, 0.0036, 0.009, rx + rw * 0.32, -H * 0.20, z + 0.008, 10, 'z');
  if (rw > 0.10) addVentSlots(g, M.black, 3, rw * 0.20, Math.min(0.0045, H * 0.055), Math.min(0.010, H * 0.14), rx + rw * 0.13, -H * 0.20, z + 0.003, 0.004);
}
function addServerHandles(g, c, H, z) {
  if ((c.u || 1) < 2) return;
  for (const sx of [-1, 1]) {
    addBox(g, M.silver, 0.013, H * 0.56, 0.022, sx * (c.w / 2 - 0.020), 0, z + 0.016, 0.004);
    addBox(g, M.silver, 0.016, 0.014, 0.036, sx * (c.w / 2 - 0.020), H * 0.30, z + 0.010, 0.004);
    addBox(g, M.silver, 0.016, 0.014, 0.036, sx * (c.w / 2 - 0.020), -H * 0.30, z + 0.010, 0.004);
  }
}

export function buildServer(c) {
  if (c.mount === 'floor') return buildTowerServer(c);
  const g = new THREE.Group();
  const w = c.w, H = c.h - 0.004, d = c.d, z = d / 2, u = c.u || 1;
  addChassisFace(g, { ...c, h: H }, { accent: c.accent });
  // Couvercle supérieur et vis.
  addBox(g, M.dark, w * 0.94, 0.006, d * 0.86, 0, H / 2 - 0.002, -0.02, 0.001);
  for (const sx of [-1, 1]) addCyl(g, M.metal, 0.0022, 0.0022, 0.004, sx * (w / 2 - 0.05), H / 2 + 0.002, z - 0.07, 6);

  const accent = c.accent || '#38bdf8';
  let rightStart = 0.105;
  if (c.id === 'srv_1u') {
    const bayH = H * 0.66;
    driveBay(g, -0.197, 0, 0.046, bayH, z, '#22c55e');
    driveBay(g, -0.144, 0, 0.046, bayH, z, '#22c55e');
    addVentSlots(g, M.black, 5, 0.045, 0.0045, 0.0072, 0.005, 0, z, 0.004);
    rightStart = 0.055;
  } else if (c.id === 'srv_2u') {
    for (let row = 0; row < 2; row++) for (let col = 0; col < 3; col++) {
      driveBay(g, -0.201 + col * 0.053, row === 0 ? H * 0.21 : -H * 0.21, 0.046, H * 0.35, z, '#22c55e');
    }
    addBox(g, M.black, 0.02, H * 0.78, 0.01, -0.064, 0, z + 0.001, 0.003);
  } else if (c.id === 'srv_4u') {
    for (let row = 0; row < 3; row++) for (let col = 0; col < 3; col++) {
      driveBay(g, -0.198 + col * 0.051, -H * 0.30 + row * H * 0.30, 0.045, H * 0.25, z, accent);
    }
    addVentSlots(g, M.black, 5, 0.035, 0.012, 0.027, -0.198 + 2 * 0.051, H * 0.40, z, 0.006);
  } else if (c.id === 'nas_2u') {
    for (let row = 0; row < 2; row++) for (let col = 0; col < 3; col++) {
      driveBay(g, -0.201 + col * 0.053, row === 0 ? H * 0.21 : -H * 0.21, 0.046, H * 0.35, z, '#34d399');
    }
  } else if (c.id === 'gpu_4u') {
    for (let row = 0; row < 2; row++) for (let col = 0; col < 3; col++) {
      driveBay(g, -0.198 + col * 0.051, -H * 0.28 + row * H * 0.50, 0.045, H * 0.22, z, '#f472b6');
    }
    // Quatre accélérateurs GPU visibles avec chambres à vapeur et caloducs.
    for (let row = 0; row < 2; row++) for (let col = 0; col < 2; col++) {
      const gx = 0.072 + col * 0.073, gy = -H * 0.22 + row * H * 0.45;
      addBox(g, M.chassis, 0.068, H * 0.38, 0.028, gx, gy, z + 0.002, 0.005);
      addBox(g, M.copper, 0.052, H * 0.29, 0.01, gx, gy, z + 0.018, 0.003);
      addBox(g, glowMat('#fb7185', 1.25), 0.040, 0.006, 0.012, gx, gy + H * 0.09, z + 0.022, 0.0015);
      addBox(g, glowMat('#f472b6', 0.9), 0.040, 0.005, 0.012, gx, gy - H * 0.09, z + 0.022, 0.0015);
      addVentSlots(g, M.black, 3, 0.036, 0.006, 0.018, gx, gy, z + 0.026, 0.006);
    }
    addPlane(g, plateMat('TENSOR G4', '#fbcfe8', '#160a17', 192, 40), 0.092, 0.019, 0.145, H * 0.40, z + 0.006);
  } else if (c.id === 'dense_2u') {
    for (let row = 0; row < 2; row++) for (let col = 0; col < 4; col++) {
      driveBay(g, -0.204 + col * 0.043, row === 0 ? H * 0.21 : -H * 0.21, 0.037, H * 0.35, z, '#fb7185');
    }
  } else {
    driveBay(g, -0.197, 0, 0.046, H * 0.66, z, accent);
    driveBay(g, -0.144, 0, 0.046, H * 0.66, z, accent);
  }
  if (c.id !== 'gpu_4u') {
    const rx = (rightStart + (w / 2 - 0.018)) / 2;
    const rw = (w / 2 - 0.018) - rightStart;
    const labels = { srv_1u: 'EDGE E1', srv_2u: 'PRO P2', srv_4u: 'SCALE S4', nas_2u: 'NAS N2', dense_2u: 'DENSE D2' };
    serverRightPanel(g, c, rx, rw, H, z, labels[c.id] || 'NODE', accent);
  }
  // Ports : connecteurs RJ45 et cages SFP+.
  for (const p of portLayoutFor(c)) {
    const port = (c.ports || []).find((pp) => pp.x === p.x && pp.y === p.y);
    void port;
  }
  const layout = portLayoutFor(c);
  (c.ports || []).forEach((p, i) => addPortJack(g, layout[i], p.type, c));
  addServerHandles(g, c, H, z);

  // Plaque signalétique sur le dessus.
  addPlane(g, plateMat(c.short, '#cbd5e1', '#0b1220', 192, 48), 0.14, 0.028, 0, H / 2 + 0.004, -0.20);
  g.rotation.x = -Math.PI / 2;
  // Remise à plat : la plaque ci-dessus est orientée vers le haut.
  const topPlate = g.children[g.children.length - 1];
  topPlate.rotation.x = 0;
  g.rotation.x = 0;
  topPlate.rotation.x = -Math.PI / 2;
  void u;
  return g;
}

function buildTowerServer(c) {
  const g = new THREE.Group();
  const w = c.w, d = c.d, h = c.h;
  const accent = c.accent || '#60a5fa';
  const bodyH = h - 0.05;
  // Pieds.
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    addCyl(g, M.rubber, 0.017, 0.02, 0.03, sx * (w / 2 - 0.045), -h / 2 + 0.015, sz * (d / 2 - 0.06), 10);
  }
  // Châssis principal.
  addBox(g, M.chassis, w * 0.94, bodyH, d * 0.94, 0, 0.012, 0, 0.018);
  addBox(g, M.dark, w * 0.98, bodyH * 0.93, d * 0.10, 0, 0.012, d / 2 - 0.02, 0.012); // façade
  // Panneau vitré latéral et intérieur éclairé.
  addBox(g, M.black, 0.016, bodyH * 0.74, d * 0.70, w / 2 - 0.01, 0.01, -0.02, 0.004);
  addBox(g, M.glass, 0.006, bodyH * 0.72, d * 0.68, w / 2 + 0.006, 0.01, -0.02, 0.002);
  for (let i = 0; i < 3; i++) {
    addBox(g, glowMat(i === 1 ? '#38bdf8' : accent, 1.2), 0.008, bodyH * 0.48, 0.012, w / 2 - 0.002, 0.03, -0.18 + i * 0.14, 0.002);
  }
  // Deux ventilateurs frontaux RGB.
  addFan(g, { x: 0, y: h * 0.15, z: d / 2 + 0.014, radius: 0.072, axis: 'z', speed: 9, frame: M.black, bladeMat: M.panel });
  addFan(g, { x: 0, y: -h * 0.08, z: d / 2 + 0.014, radius: 0.072, axis: 'z', speed: 9, frame: M.black, bladeMat: M.panel });
  addTorus(g, glowMat(accent, 1.0), 0.083, 0.006, 0, h * 0.15, d / 2 + 0.02, 'z');
  addTorus(g, glowMat('#38bdf8', 0.9), 0.083, 0.006, 0, -h * 0.08, d / 2 + 0.02, 'z');
  // Façade ajourée et bandeau supérieur.
  addBox(g, M.black, w * 0.66, h * 0.055, 0.014, 0, h / 2 - 0.085, d / 2 + 0.018, 0.005);
  addBox(g, accentMat(accent, 0.6), w * 0.08, h * 0.60, 0.008, -w / 2 + 0.035, 0.01, d / 2 + 0.012, 0.003);
  addPlane(g, screenMat('TOUR T1', accent, ''), 0.08, 0.026, 0.03, h / 2 - 0.085, d / 2 + 0.027);
  addCyl(g, M.silver, 0.011, 0.011, 0.012, -0.085, h / 2 - 0.085, d / 2 + 0.022, 14, 'z');
  addLed(g, 0.095, h / 2 - 0.085, d / 2 + 0.026, '#22c55e', 0.004, 'power');
  addLed(g, 0.112, h / 2 - 0.085, d / 2 + 0.026, accent, 0.004, 'activity');
  // Grille d'aération supérieure.
  addVentSlots(g, M.black, 6, w * 0.52, 0.012, 0.028, 0, h / 2 - 0.018, -0.05, 0.008);
  addBox(g, accentMat(accent, 0.45), w * 0.95, 0.012, 0.016, 0, h / 2 - 0.032, d / 2 - 0.025, 0.004);
  // Ports.
  const layout = portLayoutFor(c);
  (c.ports || []).forEach((p, i) => addPortJack(g, layout[i], p.type, c));
  return g;
}

// --------------------------------------------------------------------- Réseau
function topFins(g, c, count = 6) {
  const H = c.h;
  for (let i = 0; i < count; i++) {
    const z = -c.d * 0.30 + (i / Math.max(1, count - 1)) * c.d * 0.46;
    addBox(g, std('#2b3645', 0.75, 0.38), c.w * 0.72, 0.007, 0.011, 0, H / 2 + 0.003, z, 0.0015);
  }
}
function faceScrews(g, c, z) {
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
    addCyl(g, M.metal, 0.0032, 0.0032, 0.006, sx * (c.w / 2 - 0.012), sy * (c.h * 0.27), z + 0.003, 8, 'z');
  }
}

export function buildNetwork(c) {
  const g = new THREE.Group();
  const H = c.h, z = c.d / 2, accent = c.accent || '#22d3ee';
  addChassisFace(g, { ...c, h: H }, { accent });
  const kind = c.kind;
  const isPatch = c.id === 'patch_24';
  if (isPatch) {
    // Panneau de brassage : porte-étiquettes et attaches.
    addBox(g, M.chassis, c.w, H * 0.95, c.d * 0.9, 0, 0, -0.01, 0.004);
    addBox(g, M.panel, c.w, H - 0.004, 0.02, 0, 0, z - 0.01, 0.004);
    addPlane(g, plateMat('PATCH 24 · CAT6A', '#cbd5e1', '#0a111d', 256, 36), 0.22, 0.014, 0, H * 0.365, z + 0.0055);
    for (const p of portLayoutFor(c)) {
      addBox(g, M.dark, 0.026, 0.0155, 0.008, p.x, p.y, p.z + 0.001, 0.002);
    }
    const layout = portLayoutFor(c);
    (c.ports || []).forEach((p, i) => addPortJack(g, layout[i], p.type, c, 0.004));
    // Support de câblage arrière.
    addBox(g, M.metal, c.w * 0.86, 0.012, 0.06, 0, 0.0, -z - 0.045, 0.004);
    for (const sx of [-1, 1]) addBox(g, M.metal, 0.014, 0.018, 0.11, sx * (c.w * 0.40), 0, -z - 0.02, 0.004);
    addLed(g, c.w / 2 - 0.03, H * 0.28, z + 0.004, '#22c55e', 0.003, 'power');
    faceScrews(g, c, z);
    return g;
  }
  const layout = portLayoutFor(c);
  if (c.id === 'sw_8' || c.id === 'rt_soho') {
    // Bandeau écran et emplacement libre à droite des ports.
    const px = c.w / 2 - 0.045;
    addPlane(g, plateMat(c.id === 'sw_8' ? 'SW-8' : 'EDGE R1', '#e2e8f0', '#0a111d', 128, 48), 0.056, 0.021, px, H * 0.12, z + 0.005);
    addLed(g, px - 0.014, -H * 0.15, z + 0.006, '#22c55e', 0.0034, 'power');
    addLed(g, px + 0.004, -H * 0.15, z + 0.006, accent, 0.0034, 'activity');
    addCyl(g, M.silver, 0.005, 0.005, 0.008, px + 0.024, -H * 0.15, z + 0.005, 10, 'z');
  } else if (c.id === 'rt_pro' || c.id === 'fw_ngfw') {
    addPlane(g, plateMat(c.kind === 'router' ? 'RT-PRO 5G' : 'NGFW 10G', '#e2e8f0', '#0a111d', 192, 36), 0.10, 0.0105, 0.06, H * 0.39, z + 0.005);
    addLed(g, c.w / 2 - 0.022, H * 0.35, z + 0.006, '#22c55e', 0.0034, 'power');
    addLed(g, c.w / 2 - 0.037, H * 0.35, z + 0.006, accent, 0.0034, 'activity');
  } else if (c.id === 'fw_edge' || c.id === 'sw_24' || c.id === 'sw_core') {
    addPlane(g, plateMat(c.short.toUpperCase(), '#e2e8f0', '#0a111d', 192, 36), 0.085, 0.009, -0.14, H * 0.39, z + 0.005);
    addLed(g, c.w / 2 - 0.02, H * 0.37, z + 0.006, '#22c55e', 0.003, 'power');
    addLed(g, c.w / 2 - 0.033, H * 0.37, z + 0.006, accent, 0.003, 'activity');
  }
  for (const p of layout) addBox(g, M.panel, 0.018, 0.015, 0.004, p.x, p.y, p.z + 0.001, 0.0015);
  (c.ports || []).forEach((p, i) => addPortJack(g, layout[i], p.type, c, 0.004));
  if (kind === 'router' || kind === 'firewall') {
    // Bandeau de sécurité / routage et micro-ventilation.
    addBox(g, accentMat(accent, 0.25), c.w * 0.16, 0.004, 0.008, -c.w * 0.34, -H * 0.30, z + 0.004, 0.001);
    if (c.id !== 'rt_soho') addVentSlots(g, M.black, 4, 0.07, Math.min(0.003, H * 0.045), Math.min(0.006, H * 0.10), c.w * 0.30, -H * 0.14, z + 0.003, 0.004);
  }
  if (c.id === 'sw_core' || c.id === 'rt_pro' || c.id === 'fw_ngfw' || c.id === 'sw_24') topFins(g, c, c.id === 'rt_pro' || c.id === 'fw_ngfw' ? 8 : 6);
  faceScrews(g, c, z);
  return g;
}

export function buildWanUplink(c) {
  const g = new THREE.Group();
  const w = c.w, h = c.h, d = c.d, accent = c.accent || '#fb923c';
  // Base et mât de support.
  addBox(g, M.dark, w * 0.96, 0.03, d * 0.94, 0, -h / 2 + 0.015, 0, 0.01);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    addCyl(g, M.metal, 0.012, 0.014, 0.012, sx * (w * 0.36), -h / 2 + 0.036, sz * (d * 0.32), 8);
  }
  addCyl(g, M.chassis, 0.038, 0.048, 0.21, 0, -0.21, 0, 14);
  addCyl(g, M.metal, 0.05, 0.05, 0.02, 0, -h / 2 + 0.055, 0, 14);
  // Coffret opérateur principal.
  addBox(g, std('#dfe7f2', 0.25, 0.45), w * 0.95, 0.30, d * 0.86, 0, 0.065, 0, 0.02);
  addBox(g, M.chassis, w * 0.88, 0.25, 0.02, 0, 0.06, d * 0.43 + 0.008, 0.008);
  addBox(g, accentMat(accent, 0.35), w * 0.92, 0.032, 0.03, 0, 0.226, 0.005, 0.008);
  addBox(g, M.metal, w * 0.98, 0.022, d * 0.92, 0, 0.232, -0.005, 0.008); // casquette
  // Hublot et écran opérateur.
  addBox(g, M.glassPanel, w * 0.34, 0.075, 0.006, -0.085, 0.115, d * 0.44 + 0.016, 0.003);
  addPlane(g, screenMat('FIBRE', accent, '1 Gb/s'), 0.105, 0.056, -0.085, 0.112, d * 0.44 + 0.0205);
  addLed(g, 0.095, 0.155, d * 0.44 + 0.022, '#fb923c', 0.005, 'wan');
  addLed(g, 0.118, 0.155, d * 0.44 + 0.022, '#22c55e', 0.004, 'power');
  addLed(g, 0.138, 0.155, d * 0.44 + 0.022, '#38bdf8', 0.004, 'activity');
  addLed(g, 0.158, 0.155, d * 0.44 + 0.022, '#facc15', 0.004, 'link');
  // Ventilation et étiquette.
  addVentSlots(g, M.black, 4, 0.115, 0.008, 0.015, 0.075, 0.048, d * 0.44 + 0.018, 0.006);
  addPlane(g, plateMat('ARRIVÉE FAI · FTTH', '#e2e8f0', '#0a111d', 256, 36), 0.20, 0.022, 0.0, 0.20, d * 0.44 + 0.021);
  // Port WAN et connecteur optique.
  const layout = portLayoutFor(c);
  (c.ports || []).forEach((p, i) => addPortJack(g, layout[i], p.type, c, 0.008));
  // Lovage de fibre orange sur le côté et conduits.
  const coil = new THREE.Group();
  coil.position.set(w / 2 - 0.01, 0.04, d / 2 - 0.01);
  g.add(coil);
  addTorus(coil, std('#f97316', 0.6, 0.35, { emissive: '#f97316', emissiveIntensity: 0.25 }), 0.072, 0.008, 0, 0, 0.03, 'z');
  addTorus(coil, std('#fdba74', 0.5, 0.4, { emissive: '#fb923c', emissiveIntensity: 0.2 }), 0.058, 0.0065, 0.004, 0.002, 0.036, 'z');
  addTorus(coil, std('#f97316', 0.6, 0.35, { emissive: '#f97316', emissiveIntensity: 0.25 }), 0.05, 0.0055, 0.004, 0.0, 0.041, 'z');
  for (const sx of [-1, 1]) addBox(coil, M.metal, 0.018, 0.14, 0.02, sx * 0.075, 0.01, 0.028, 0.004);
  // Tube de protection vertical et colliers.
  addCyl(g, M.metal, 0.022, 0.022, 0.18, -w / 2 + 0.04, -0.22, -d / 2 + 0.055, 12);
  addCyl(g, M.rubber, 0.027, 0.027, 0.025, -w / 2 + 0.04, -0.15, -d / 2 + 0.055, 12);
  addCyl(g, std('#f97316', 0.5, 0.4, { emissive: '#fb923c', emissiveIntensity: 0.25 }), 0.007, 0.007, 0.16, w / 2 - 0.045, 0.29, -d / 2 + 0.07, 8);
  return g;
}
