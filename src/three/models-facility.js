// Modèles 3D détaillés : électricité (PDU, arrivée, transformateur, UPS,
// batteries, groupe électrogène) et refroidissement (CRAC, CDU liquide,
// ventilation, capteur thermique).
import * as THREE from 'three';
import {
  M, std, accentMat, glowMat, addBox, addCyl, addPlane, addTorus,
  screenMat, plateMat, addLed, addFan, addVentSlots, addChassisFace
} from './kit.js';

function hazardTriangle(g, x, y, z, size = 0.075) {
  const tri = new THREE.Mesh(new THREE.CylinderGeometry(size, size, 0.008, 3), M.yellow);
  tri.rotation.x = Math.PI / 2;
  tri.rotation.z = Math.PI / 6;
  tri.position.set(x, y, z);
  g.add(tri);
  addBox(g, M.black, 0.012, size * 0.52, 0.004, x, y - size * 0.02, z + 0.008, 0.002);
  addBox(g, M.black, 0.012, 0.012, 0.004, x, y - size * 0.40, z + 0.008, 0.002);
}
function hazardStripes(g, w, y, z, count = 10, h = 0.055) {
  const cw = w / count;
  for (let i = 0; i < count; i++) {
    addBox(g, i % 2 === 0 ? M.yellow : M.black, cw, h, 0.008, -w / 2 + cw * (i + 0.5), y, z, 0.001);
  }
}
function cabinetFeet(g, w, d, bottomY, n = 4) {
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    if (n === 2 && sz > 0) continue;
    addCyl(g, M.rubber, 0.03, 0.035, 0.035, sx * (w / 2 - 0.07), bottomY + 0.017, sz * (d / 2 - 0.07), 10);
  }
}

export function buildPdu(c) {
  const g = new THREE.Group();
  const H = c.h, z = c.d / 2;
  addChassisFace(g, { ...c, h: H }, { accent: c.accent });
  const accent = '#fb923c';
  // Interrupteur général et voyants.
  addBox(g, M.red, 0.018, H * 0.60, 0.012, -0.208, 0, z + 0.003, 0.003);
  addLed(g, -0.208, H * 0.24, z + 0.010, '#f97316', 0.0032, 'power');
  // 8 prises PDU détaillées.
  for (let i = 0; i < 8; i++) {
    const x = -0.148 + i * 0.037;
    addBox(g, M.dark, 0.031, H * 0.66, 0.010, x, 0, z + 0.002, 0.003);
    addBox(g, M.black, 0.020, H * 0.34, 0.006, x, -H * 0.06, z + 0.007, 0.002);
    for (const sx of [-1, 1]) addBox(g, M.brass, 0.003, 0.006, 0.006, x + sx * 0.006, H * 0.09, z + 0.009, 0.0005);
    addLed(g, x + 0.011, H * 0.24, z + 0.008, '#22c55e', 0.0018, 'link');
  }
  addBox(g, M.black, 0.085, H * 0.68, 0.01, 0.178, 0, z + 0.002, 0.003);
  addPlane(g, screenMat('7.4 kW', accent, 'PDU'), 0.075, H * 0.58, 0.178, 0, z + 0.009);
  return g;
}

export function buildPowerFloor(c) {
  if (c.id === 'grid_entry') return buildGridEntry(c);
  if (c.id === 'transformer') return buildTransformer(c);
  if (c.id === 'ups') return buildUps(c);
  if (c.id === 'battery') return buildBatteryCabinet(c);
  if (c.id === 'generator') return buildGenerator(c);
  return new THREE.Group();
}

function buildGridEntry(c) {
  const g = new THREE.Group();
  const w = c.w, d = c.d, h = c.h;
  const bottom = -h / 2, top = h / 2, z = d / 2;
  cabinetFeet(g, w, d, bottom);
  const bodyH = h - 0.14;
  addBox(g, M.chassis, w * 0.95, bodyH, d * 0.90, 0, bottom + 0.07 + bodyH / 2, 0, 0.022);
  addBox(g, M.dark, w * 0.99, 0.055, d * 0.94, 0, top - 0.04, 0, 0.014);
  addBox(g, M.panel, w * 0.82, bodyH * 0.82, 0.028, 0, bottom + 0.08 + bodyH * 0.5, z * 0.90, 0.012);
  // Hublot de sectionnement et disjoncteur.
  addBox(g, M.glassPanel, w * 0.38, h * 0.24, 0.012, -w * 0.17, h * 0.08, z * 0.90 + 0.018, 0.008);
  addBox(g, M.brass, 0.035, h * 0.15, 0.02, -w * 0.22, h * 0.08, z * 0.90 + 0.03, 0.005);
  addBox(g, M.black, 0.045, 0.085, 0.028, -w * 0.11, h * 0.08, z * 0.90 + 0.03, 0.006);
  addBox(g, M.red, 0.06, 0.025, 0.05, -w * 0.11, h * 0.08 + 0.01, z * 0.90 + 0.045, 0.005);
  // Écran de supervision et signalétique.
  addBox(g, M.black, w * 0.30, h * 0.115, 0.014, w * 0.19, h * 0.16, z * 0.90 + 0.012, 0.006);
  addPlane(g, screenMat('10 kW', '#fde047', 'RÉSEAU 400 V'), w * 0.27, h * 0.095, w * 0.19, h * 0.16, z * 0.90 + 0.021);
  addPlane(g, plateMat('ARRIVÉE ÉLECTRIQUE', '#fde68a', '#171204', 256, 36), w * 0.55, 0.042, -w * 0.09, h * 0.28, z * 0.90 + 0.017);
  hazardTriangle(g, -w * 0.26, -h * 0.09, z * 0.90 + 0.02, 0.085);
  addLed(g, w * 0.31, -h * 0.04, z * 0.90 + 0.022, '#22c55e', 0.007, 'power');
  addLed(g, w * 0.31, -h * 0.10, z * 0.90 + 0.022, '#f59e0b', 0.007, 'fault');
  addVentSlots(g, M.black, 7, w * 0.48, 0.018, 0.036, -w * 0.12, -h * 0.19, z * 0.90 + 0.018, 0.008);
  // Poignée et serrure.
  addBox(g, M.silver, 0.022, 0.18, 0.036, w * 0.34, -h * 0.06, z * 0.90 + 0.03, 0.006);
  addCyl(g, M.metal, 0.02, 0.02, 0.014, w * 0.34, h * 0.02, z * 0.90 + 0.02, 12, 'z');
  // Bandes de danger et arrivées de câbles en haut.
  hazardStripes(g, w * 0.82, bottom + 0.115, z * 0.90 + 0.022, 12, 0.034);
  for (let i = -1; i <= 1; i++) {
    addCyl(g, i === 0 ? M.orange : M.dark, 0.037, 0.045, 0.10, i * 0.20, top - 0.015, -0.04, 12);
    addTorus(g, M.metal, 0.043, 0.008, i * 0.20, top + 0.015, -0.04, 'y');
  }
  addBox(g, M.metal, w * 0.92, 0.018, 0.035, 0, top - 0.10, -z * 0.86, 0.003);
  return g;
}

function buildTransformer(c) {
  const g = new THREE.Group();
  const w = c.w, d = c.d, h = c.h;
  const bottom = -h / 2, top = h / 2, z = d / 2;
  // Châssis et patins.
  addBox(g, M.dark, w * 0.98, 0.10, d * 0.96, 0, bottom + 0.06, 0, 0.018);
  addBox(g, M.chassis, w * 0.86, 0.07, d * 0.62, 0, bottom + 0.16, -0.02, 0.012);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    addBox(g, M.chassis, 0.055, h * 0.80, 0.055, sx * (w / 2 - 0.07), 0.06, sz * (d / 2 - 0.08), 0.01);
  }
  // Culasses magnétiques supérieure et inférieure.
  const yokeY0 = bottom + 0.34, yokeY1 = bottom + 0.94;
  addBox(g, M.chassis, w * 0.72, 0.07, d * 0.52, 0, yokeY0, -0.02, 0.012);
  addBox(g, M.chassis, w * 0.72, 0.07, d * 0.52, 0, yokeY1, -0.02, 0.012);
  // Trois enroulements avec disques céramique et spires cuivre.
  const coilX = [-0.33, 0, 0.33];
  for (const cx of coilX) {
    addCyl(g, std('#8a4b22', 0.85, 0.4), 0.135, 0.135, 0.44, cx, (yokeY0 + yokeY1) / 2, -0.02, 20);
    for (let k = 0; k < 7; k++) {
      addCyl(g, M.ceramic, 0.175, 0.175, 0.022, cx, yokeY0 + 0.085 + k * 0.093, -0.02, 22);
    }
    addCyl(g, M.copper, 0.15, 0.15, 0.025, cx, (yokeY0 + yokeY1) / 2, -0.02, 22);
    // Traversées isolantes haute tension.
    for (let k = 0; k < 4; k++) addCyl(g, M.ceramic, 0.048 - k * 0.004, 0.058, 0.028, cx, yokeY1 + 0.11 + k * 0.07, -0.02, 14);
    addCyl(g, M.brass, 0.018, 0.022, 0.11, cx, yokeY1 + 0.44, -0.02, 10);
    addTorus(g, M.copper, 0.032, 0.009, cx, yokeY1 + 0.44, -0.02, 'y');
  }
  // Ailettes de refroidissement latérales.
  for (const sx of [-1, 1]) for (let i = 0; i < 9; i++) {
    addBox(g, std('#334155', 0.7, 0.42), 0.02, 0.52, d * 0.46, sx * (w / 2 - 0.26 + i * 0.052), (yokeY0 + yokeY1) / 2, -0.03, 0.004);
  }
  // Armoire de contrôle frontale droite.
  addBox(g, M.panel, 0.25, 0.46, 0.13, w * 0.31, bottom + 0.50, d / 2 - 0.07, 0.016);
  addPlane(g, screenMat('16 kW', '#facc15', 'TRANSFORMATEUR'), 0.19, 0.085, w * 0.31, bottom + 0.60, d / 2 - 0.002);
  hazardTriangle(g, w * 0.31, bottom + 0.43, d / 2 + 0.002, 0.06);
  addLed(g, w * 0.38, bottom + 0.74, d / 2 + 0.001, '#22c55e', 0.006, 'power');
  addLed(g, w * 0.34, bottom + 0.74, d / 2 + 0.001, '#f59e0b', 0.006, 'temp');
  addVentSlots(g, M.black, 5, 0.15, 0.008, 0.016, w * 0.31, bottom + 0.35, d / 2 - 0.005, 0.006);
  // Jeu de barres apparent et mise à la terre.
  for (const cx of coilX) addBox(g, M.copper, 0.025, 0.32, 0.018, cx, yokeY1 + 0.05, -d * 0.22, 0.004);
  addBox(g, M.metal, w * 0.66, 0.018, 0.03, 0, yokeY1 + 0.13, -d * 0.22, 0.004);
  hazardStripes(g, w * 0.94, bottom + 0.055, z * 0.955, 14, 0.04);
  return g;
}

function buildUps(c) {
  const g = new THREE.Group();
  const w = c.w, d = c.d, h = c.h;
  const bottom = -h / 2, top = h / 2, z = d / 2, accent = '#a3e635';
  addBox(g, M.dark, w * 0.94, 0.065, d * 0.92, 0, bottom + 0.035, 0, 0.014);
  const bodyH = h - 0.11;
  const cy = bottom + 0.065 + bodyH / 2;
  addBox(g, M.chassis, w * 0.96, bodyH, d * 0.88, 0, cy, 0, 0.028);
  addBox(g, M.panel, w * 0.90, bodyH * 0.94, 0.03, 0, cy, d * 0.44, 0.02);
  const fz = d * 0.44 + 0.018;
  // Écran principal.
  addBox(g, M.black, w * 0.62, 0.17, 0.018, 0, top - 0.25, fz + 0.008, 0.01);
  addPlane(g, screenMat('UPS', accent, '6 kW · 1,2 kWh'), w * 0.56, 0.145, 0, top - 0.25, fz + 0.02);
  // Barres de charge batterie.
  for (let i = 0; i < 6; i++) {
    addBox(g, i < 4 ? glowMat('#84cc16', 0.9) : M.dark, w * 0.065, 0.035, 0.012, -w * 0.29 + i * w * 0.105, top - 0.40, fz + 0.012, 0.004);
  }
  // Voyants et boutons.
  const ledY = top - 0.50;
  addLed(g, -w * 0.28, ledY, fz + 0.012, '#22c55e', 0.008, 'power');
  addLed(g, -w * 0.14, ledY, fz + 0.012, '#a3e635', 0.008, 'battery');
  addLed(g, 0, ledY, fz + 0.012, '#f59e0b', 0.008, 'fault');
  addLed(g, w * 0.14, ledY, fz + 0.012, '#38bdf8', 0.008, 'activity');
  addCyl(g, M.silver, 0.026, 0.026, 0.016, w * 0.30, ledY, fz + 0.01, 16, 'z');
  addCyl(g, glowMat(accent, 0.6), 0.014, 0.014, 0.018, w * 0.30, ledY, fz + 0.014, 12, 'z');
  // Ouïes d'aération inférieures et latérales.
  addVentSlots(g, M.black, 9, w * 0.74, 0.022, 0.044, 0, bottom + 0.42, fz + 0.006, 0.008);
  addVentSlots(g, M.black, 7, w * 0.74, 0.010, 0.022, 0, bottom + 0.16, fz + 0.006, 0.006);
  addBox(g, accentMat(accent, 0.5), w * 0.035, bodyH * 0.82, 0.012, -w * 0.435, cy, fz + 0.002, 0.004);
  addBox(g, accentMat(accent, 0.5), w * 0.035, bodyH * 0.82, 0.012, w * 0.435, cy, fz + 0.002, 0.004);
  addBox(g, M.dark, w * 0.82, 0.035, d * 0.82, 0, top - 0.02, 0, 0.01);
  addVentSlots(g, M.black, 5, w * 0.62, 0.012, 0.035, 0, top + 0.002, -0.08, 0.008);
  // Poignées latérales.
  for (const sx of [-1, 1]) addBox(g, M.metal, 0.024, 0.34, 0.035, sx * (w * 0.48 + 0.012), cy + 0.15, 0.02, 0.008);
  cabinetFeet(g, w * 0.92, d * 0.85, bottom, 4);
  return g;
}

function buildBatteryCabinet(c) {
  const g = new THREE.Group();
  const w = c.w, d = c.d, h = c.h;
  const bottom = -h / 2, top = h / 2, z = d / 2, accent = '#84cc16';
  cabinetFeet(g, w, d, bottom);
  addBox(g, M.dark, w * 0.97, 0.055, d * 0.95, 0, bottom + 0.065, 0, 0.012);
  addBox(g, M.chassis, w * 0.96, h - 0.16, d * 0.86, 0, 0.01, 0, 0.02);
  addBox(g, M.panel, w * 0.88, h - 0.27, 0.025, 0, 0.01, d * 0.43, 0.015);
  const fz = d * 0.43 + 0.016;
  addBox(g, M.black, w * 0.66, 0.10, 0.014, 0, top - 0.15, fz + 0.006, 0.008);
  addPlane(g, screenMat('BATTERIE', accent, '2,4 kWh · 48 V'), w * 0.60, 0.086, 0, top - 0.15, fz + 0.016);
  addLed(g, -w * 0.32, top - 0.25, fz + 0.01, '#22c55e', 0.0065, 'power');
  addLed(g, -w * 0.24, top - 0.25, fz + 0.01, '#84cc16', 0.0065, 'battery');
  addLed(g, -w * 0.16, top - 0.25, fz + 0.01, '#f59e0b', 0.0065, 'fault');
  // Armoires de batteries : 4 étagères × 2 cellules.
  const rows = 4, cols = 2;
  const cellW = w * 0.36, cellH = (h - 0.62) / rows - 0.035, depth = 0.075;
  for (let r = 0; r < rows; r++) {
    const y = bottom + 0.34 + r * ((h - 0.62) / rows) + cellH * 0.2;
    addBox(g, M.chassis, w * 0.80, 0.018, 0.12, 0, y - cellH * 0.58, fz + 0.02, 0.004);
    for (let k = 0; k < cols; k++) {
      const x = -w * 0.20 + k * w * 0.40;
      addBox(g, std('#27364a', 0.35, 0.5), cellW, cellH, depth, x, y, fz + 0.035, 0.018);
      addBox(g, M.black, cellW * 0.78, cellH * 0.16, 0.012, x, y + cellH * 0.20, fz + 0.078, 0.004);
      addCyl(g, M.red, 0.02, 0.022, 0.026, x - cellW * 0.28, y + cellH * 0.34, fz + 0.07, 12);
      addCyl(g, M.black, 0.02, 0.022, 0.026, x + cellW * 0.28, y + cellH * 0.34, fz + 0.07, 12);
      addBox(g, M.silver, cellW * 0.5, 0.018, 0.03, x, y - cellH * 0.20, fz + 0.10, 0.008);
      addLed(g, x + cellW * 0.32, y - cellH * 0.04, fz + 0.082, '#84cc16', 0.004, 'battery');
    }
  }
  addPlane(g, plateMat('ARMOIRE BATTERIES', '#d9f99d', '#0f1a08', 256, 34), w * 0.62, 0.03, 0, bottom + 0.26, fz + 0.012);
  addBox(g, accentMat(accent, 0.4), w * 0.035, h * 0.72, 0.012, -w * 0.435, 0.02, fz + 0.002, 0.004);
  addBox(g, accentMat(accent, 0.4), w * 0.035, h * 0.72, 0.012, w * 0.435, 0.02, fz + 0.002, 0.004);
  addVentSlots(g, M.black, 4, w * 0.55, 0.012, 0.028, 0, top - 0.035, 0.02, 0.008);
  addBox(g, M.black, w * 0.95, 0.05, d * 0.92, 0, top - 0.035, 0, 0.01);
  for (const sx of [-1, 1]) addBox(g, M.silver, 0.018, 0.22, 0.03, sx * (w * 0.445), -bottom * 0.25, fz + 0.02, 0.006);
  return g;
}

function buildGenerator(c) {
  const g = new THREE.Group();
  const w = c.w, d = c.d, h = c.h;
  const bottom = -h / 2, top = h / 2, accent = '#f97316';
  // Châssis skid et réservoir de carburant.
  addBox(g, M.dark, w * 0.98, 0.16, d * 0.94, 0, bottom + 0.09, 0, 0.02);
  for (const sx of [-1, 1]) addBox(g, M.chassis, 0.09, 0.12, d * 0.98, sx * (w * 0.42), bottom + 0.065, 0, 0.018);
  hazardStripes(g, w * 0.88, bottom + 0.125, d * 0.44 + 0.025, 16, 0.055);
  addBox(g, std('#3b2a16', 0.45, 0.5), w * 0.80, 0.26, d * 0.68, 0.05, bottom + 0.30, -0.02, 0.03);
  addBox(g, M.dark, w * 0.76, 0.035, d * 0.66, 0.05, bottom + 0.44, -0.02, 0.012);
  addCyl(g, M.brass, 0.05, 0.05, 0.045, w * 0.36, bottom + 0.45, 0.10, 14);
  addPlane(g, plateMat('DIESEL · 18 kW', '#fed7aa', '#1b0f05', 256, 36), 0.42, 0.065, 0.05, bottom + 0.30, d * 0.32 + 0.022);
  addBox(g, glowMat('#f97316', 0.6), 0.10, 0.022, 0.012, w * 0.32, bottom + 0.355, d * 0.34 + 0.03, 0.004);

  // Radiateur et ventilateur frontal gauche.
  addBox(g, M.chassis, 0.17, 0.72, d * 0.64, -w * 0.39, bottom + 0.74, -0.04, 0.025);
  addBox(g, M.grille ? M.grille : M.black, 0.10, 0.62, d * 0.58, -w * 0.36, bottom + 0.74, -0.04, 0.01);
  for (let i = 0; i < 7; i++) addBox(g, M.metal, 0.16, 0.014, d * 0.62, -w * 0.39, bottom + 0.47 + i * 0.09, -0.04, 0.004);
  addFan(g, { x: -w * 0.385, y: bottom + 0.74, z: d * 0.31 + 0.01, radius: 0.19, axis: 'z', speed: 12, frame: M.dark, bladeMat: M.metal });
  addCyl(g, std('#475569', 0.8, 0.35), 0.035, 0.035, 0.28, -w * 0.31, bottom + 0.95, d * 0.18, 12, 'x');
  // Moteur diesel : bloc, culasse, 6 chapeaux de soupapes, collecteur.
  const ex = -w * 0.06;
  addBox(g, M.chassis, w * 0.34, 0.40, d * 0.52, ex, bottom + 0.66, -0.02, 0.03);
  addBox(g, std('#2e3a4a', 0.7, 0.38), w * 0.32, 0.12, d * 0.42, ex, bottom + 0.92, -0.02, 0.025);
  for (let i = 0; i < 6; i++) {
    const cx = ex - w * 0.13 + i * w * 0.052;
    addCyl(g, M.silver, 0.045, 0.05, 0.06, cx, bottom + 1.00, -0.02, 12);
    addCyl(g, M.black, 0.02, 0.022, 0.035, cx, bottom + 1.045, -0.02, 10);
  }
  for (let i = 0; i < 5; i++) addBox(g, std('#3f3f46', 0.85, 0.4), 0.08, 0.05, 0.045, ex - w * 0.105 + i * w * 0.052, bottom + 0.80, 0.02, 0.01);
  addBox(g, M.metal, w * 0.30, 0.06, 0.10, ex, bottom + 0.88, -d * 0.28, 0.015);
  addCyl(g, M.metal, 0.035, 0.04, 0.24, ex + w * 0.17, bottom + 0.82, -d * 0.26, 10, 'x');
  addCyl(g, M.blue, 0.045, 0.045, 0.16, ex - w * 0.12, bottom + 0.55, d * 0.25, 12);
  addBox(g, M.copper, 0.05, 0.04, 0.30, ex + w * 0.20, bottom + 0.66, 0.01, 0.008);
  // Volant d'inertie et alternateur.
  addCyl(g, M.dark, 0.26, 0.26, 0.10, w * 0.14, bottom + 0.72, -0.02, 24, 'x');
  addCyl(g, std('#334155', 0.8, 0.32), 0.235, 0.235, 0.46, w * 0.26, bottom + 0.72, -0.02, 24, 'x');
  for (let i = 0; i < 5; i++) addTorus(g, M.metal, 0.24, 0.014, w * 0.14 + 0.06 + i * 0.085, bottom + 0.72, -0.02, 'x');
  addCyl(g, M.chassis, 0.255, 0.255, 0.085, w * 0.39, bottom + 0.72, -0.02, 24, 'x');
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    addCyl(g, M.dark, 0.018, 0.018, 0.04, w * 0.39 + 0.045, bottom + 0.72 + Math.sin(a) * 0.16, -0.02 + Math.cos(a) * 0.16, 8, 'x');
  }
  // Échappement et silencieux vertical.
  addCyl(g, M.metal, 0.055, 0.06, 0.26, w * 0.12, bottom + 1.07, -d * 0.30, 12);
  addCyl(g, std('#64748b', 0.9, 0.32), 0.085, 0.085, 0.38, w * 0.12, bottom + 1.24, -d * 0.30, 16);
  addCyl(g, M.metal, 0.035, 0.035, 0.22, w * 0.12, bottom + 1.47, -d * 0.30, 10);
  addTorus(g, M.metal, 0.04, 0.01, w * 0.12, bottom + 1.565, -d * 0.30, 'y');
  // Armoire de commande et arrêt d'urgence.
  addBox(g, M.panel, 0.28, 0.42, 0.18, w * 0.41, bottom + 0.68, d * 0.28, 0.025);
  addPlane(g, screenMat('GEN 18 kW', accent, 'DÉMARRAGE AUTO'), 0.22, 0.125, w * 0.41, bottom + 0.79, d * 0.28 + 0.095);
  addCyl(g, M.red, 0.032, 0.04, 0.03, w * 0.41 - 0.075, bottom + 0.61, d * 0.28 + 0.105, 14, 'z');
  addCyl(g, M.black, 0.045, 0.045, 0.014, w * 0.41 - 0.075, bottom + 0.61, d * 0.28 + 0.092, 14, 'z');
  addLed(g, w * 0.41, bottom + 0.60, d * 0.28 + 0.096, '#22c55e', 0.007, 'power');
  addLed(g, w * 0.41 + 0.025, bottom + 0.60, d * 0.28 + 0.096, '#f59e0b', 0.007, 'fault');
  addLed(g, w * 0.41 + 0.05, bottom + 0.60, d * 0.28 + 0.096, '#fb923c', 0.007, 'fuel');
  for (let i = 0; i < 3; i++) addBox(g, M.black, 0.14, 0.012, 0.012, w * 0.41, bottom + 0.55 - i * 0.025, d * 0.28 + 0.095, 0.003);
  // Capot supérieur ajouré et crochets de levage.
  addBox(g, M.dark, w * 0.86, 0.035, d * 0.62, 0, bottom + 1.06, -0.10, 0.012);
  addVentSlots(g, M.black, 6, w * 0.55, 0.02, 0.07, ex, bottom + 1.085, -0.12, 0.01);
  for (const sx of [-1, 1]) addTorus(g, M.metal, 0.045, 0.012, sx * w * 0.38, bottom + 1.17, -0.10, 'x');
  return g;
}

export function buildCooling(c) {
  if (c.id === 'crac_8' || c.id === 'crac_15') return buildCrac(c);
  if (c.id === 'cdu_20') return buildCdu(c);
  if (c.id === 'vent_3') return buildVent(c);
  if (c.id === 'sensor_temp') return buildThermalSensor(c);
  return new THREE.Group();
}

function buildCrac(c) {
  const g = new THREE.Group();
  const w = c.w, d = c.d, h = c.h;
  const bottom = -h / 2, top = h / 2, z = d / 2;
  const accent = c.accent || '#38bdf8';
  const big = c.id === 'crac_15';
  addBox(g, M.dark, w * 0.99, 0.085, d * 0.98, 0, bottom + 0.045, 0, 0.016);
  const bodyH = h - 0.13;
  addBox(g, M.chassis, w * 0.97, bodyH, d * 0.93, 0, bottom + 0.085 + bodyH / 2, 0, 0.022);
  addBox(g, M.dark, w * 1.0, 0.065, d * 0.98, 0, top - 0.032, 0, 0.014);
  const fz = d * 0.465 + 0.006;
  // Cadre de façade.
  addBox(g, M.panel, w * 0.90, bodyH * 0.96, 0.03, 0, bottom + 0.085 + bodyH / 2, fz, 0.014);
  // Deux grands ventilateurs soufflants en partie haute.
  const fanY = top - (big ? 0.52 : 0.47);
  const fanR = big ? 0.205 : 0.185;
  for (const sx of [-1, 1]) {
    addFan(g, { x: sx * w * 0.21, y: fanY, z: fz + 0.026, radius: fanR, axis: 'z', speed: 7.5, frame: M.black, bladeMat: M.silver });
    addBox(g, M.black, fanR * 2.1, fanR * 2.1, 0.016, sx * w * 0.21, fanY, fz + 0.012, 0.02);
  }
  // Grille horizontale devant les ventilateurs.
  for (let i = 0; i < 7; i++) {
    addBox(g, M.dark, w * 0.78, 0.012, 0.018, 0, fanY + fanR - 0.03 - i * (fanR * 2 - 0.06) / 6, fz + 0.054, 0.004);
  }
  // Écran de contrôle, voyants et boutons.
  const screenY = fanY - fanR - 0.16;
  addBox(g, M.black, w * 0.44, 0.155, 0.024, -w * 0.16, screenY, fz + 0.022, 0.01);
  addPlane(g, screenMat(big ? 'CRAC 15 kW' : 'CRAC 8 kW', accent, big ? 'Soufflage 16°C' : 'Soufflage 18°C'), w * 0.40, 0.13, -w * 0.16, screenY, fz + 0.036);
  addCyl(g, M.silver, 0.03, 0.03, 0.02, w * 0.25, screenY + 0.035, fz + 0.026, 16, 'z');
  addCyl(g, glowMat(accent, 0.8), 0.016, 0.016, 0.024, w * 0.25, screenY + 0.035, fz + 0.035, 12, 'z');
  addLed(g, w * 0.20, screenY - 0.025, fz + 0.032, '#22c55e', 0.0075, 'power');
  addLed(g, w * 0.26, screenY - 0.025, fz + 0.032, accent, 0.0075, 'activity');
  addLed(g, w * 0.32, screenY - 0.025, fz + 0.032, '#f59e0b', 0.0075, 'fault');
  // Grille d'aspiration basse.
  addVentSlots(g, M.black, 9, w * 0.70, 0.024, 0.05, 0, bottom + 0.38, fz + 0.02, 0.01);
  addPlane(g, plateMat(big ? 'PRÉCISION 15 kW · R410A' : 'PRÉCISION 8 kW · R410A', '#e0f2fe', '#07131d', 256, 34), w * 0.62, 0.036, 0, bottom + 0.22, fz + 0.024);
  // Bandeau lumineux et pieds.
  addBox(g, glowMat(accent, 0.75), w * 0.92, 0.018, 0.012, 0, top - 0.10, fz + 0.02, 0.004);
  addBox(g, M.black, w * 0.86, 0.03, d * 0.36, 0, top + 0.004, -d * 0.10, 0.01);
  addVentSlots(g, M.black, 5, w * 0.62, 0.012, 0.03, 0, top + 0.022, -d * 0.10, 0.008);
  for (const sx of [-1, 1]) addBox(g, M.silver, 0.025, 0.26, 0.04, sx * (w * 0.455), bottom + 0.42, fz + 0.03, 0.008);
  // Tuyauteries frigorifiques latérales avec calorifuge et vannes.
  for (const sz of [-0.18, 0.12]) {
    addCyl(g, M.copper, 0.022, 0.022, h - 0.24, w / 2 + 0.018, 0.02, sz, 12);
    addCyl(g, std('#0b3a4a', 0.35, 0.55), 0.032, 0.032, 0.42, w / 2 + 0.018, bottom + 0.42, sz, 14);
    addCyl(g, M.brass, 0.034, 0.034, 0.05, w / 2 + 0.018, 0.11, sz, 14);
    addBox(g, M.red, 0.055, 0.018, 0.065, w / 2 + 0.046, 0.11, sz, 0.006);
  }
  // Évacuation des condensats.
  addCyl(g, M.white, 0.016, 0.016, 0.22, -w * 0.28, bottom + 0.10, fz - 0.02, 10);
  return g;
}

function buildCdu(c) {
  const g = new THREE.Group();
  const w = c.w, d = c.d, h = c.h;
  const bottom = -h / 2, top = h / 2, z = d / 2, accent = '#22d3ee';
  // Cadre open-frame.
  addBox(g, M.dark, w * 0.98, 0.08, d * 0.96, 0, bottom + 0.045, 0, 0.015);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    addBox(g, M.chassis, 0.05, h - 0.12, 0.05, sx * (w / 2 - 0.035), 0, sz * (d / 2 - 0.04), 0.01);
  }
  addBox(g, M.chassis, w * 0.96, 0.055, d * 0.92, 0, top - 0.045, 0, 0.012);
  addBox(g, M.dark, w * 0.84, h - 0.23, 0.025, 0, 0, -d / 2 + 0.045, 0.006);
  addBox(g, M.glassPanel, 0.025, h * 0.62, d * 0.52, -w / 2 + 0.05, 0.02, -0.01, 0.006);
  // Échangeur à plaques brasées : empilement de plaques inox/cuivre.
  const hexX = -0.11, hexY = 0.05, hexZ = 0.04;
  for (let i = 0; i < 13; i++) {
    const mat = i % 3 === 1 ? M.copper : (i % 2 === 0 ? M.metal : M.silver);
    addBox(g, mat, 0.5, 0.68, 0.014, hexX, hexY, hexZ - 0.105 + i * 0.0175, 0.003);
  }
  for (const sx of [-1, 1]) {
    addBox(g, M.chassis, 0.045, 0.74, 0.25, hexX + sx * 0.272, hexY, hexZ, 0.01);
    for (const sy of [-0.30, 0, 0.30]) addCyl(g, M.metal, 0.017, 0.017, 0.62, hexX + sx * 0.29, hexY + sy, hexZ, 10);
  }
  // Collecteurs et tuyauteries eau glacée / eau chaude.
  const pipeR = 0.034;
  addCyl(g, glowMat('#22d3ee', 0.45), pipeR, pipeR, 1.05, 0.26, 0.10, z - 0.10, 14);
  addCyl(g, std('#ef4444', 0.5, 0.4, { emissive: '#ef4444', emissiveIntensity: 0.35 }), pipeR, pipeR, 1.05, 0.26, 0.10, z - 0.22, 14);
  addCyl(g, glowMat('#22d3ee', 0.45), 0.026, 0.026, 0.20, 0.18, 0.60, z - 0.10, 12, 'x');
  addCyl(g, std('#ef4444', 0.5, 0.4, { emissive: '#ef4444', emissiveIntensity: 0.35 }), 0.026, 0.026, 0.20, 0.18, 0.60, z - 0.22, 12, 'x');
  for (const yy of [-0.38, 0.0, 0.42]) {
    addCyl(g, M.brass, 0.045, 0.045, 0.035, 0.26, yy, z - 0.10, 14);
    addCyl(g, M.brass, 0.045, 0.045, 0.035, 0.26, yy, z - 0.22, 14);
  }
  // Deux pompes de circulation en partie basse.
  for (const [px, pz, tint] of [[-0.15, z - 0.10, '#22d3ee'], [-0.15, z - 0.23, '#ef4444']]) {
    addCyl(g, M.metal, 0.07, 0.07, 0.07, px, bottom + 0.27, pz, 16, 'x');
    addTorus(g, M.brass, 0.065, 0.016, px, bottom + 0.27, pz, 'x');
    addCyl(g, std('#1e3a8a', 0.6, 0.35), 0.06, 0.06, 0.14, px, bottom + 0.37, pz, 16);
    addCyl(g, glowMat(tint, 0.6), 0.03, 0.03, 0.02, px, bottom + 0.455, pz, 12);
  }
  // Écran de supervision CDU.
  addBox(g, M.black, 0.36, 0.155, 0.025, -0.10, top - 0.22, z - 0.04, 0.01);
  addPlane(g, screenMat('CDU 20 kW', accent, 'GLYCOL 40 % · 18°C'), 0.325, 0.13, -0.10, top - 0.22, z - 0.025);
  addLed(g, -0.27, top - 0.33, z - 0.02, '#22c55e', 0.008, 'power');
  addLed(g, -0.20, top - 0.33, z - 0.02, '#22d3ee', 0.008, 'activity');
  addLed(g, -0.13, top - 0.33, z - 0.02, '#f59e0b', 0.008, 'fault');
  // Manomètres.
  for (const [gy, gz, col] of [[0.28, z - 0.02, '#22d3ee'], [0.16, z - 0.02, '#ef4444']]) {
    addCyl(g, M.silver, 0.055, 0.055, 0.03, 0.17, gy, gz, 18, 'z');
    addCyl(g, M.white, 0.045, 0.045, 0.034, 0.17, gy, gz + 0.003, 18, 'z');
    addBox(g, std(col, 0.3, 0.4), 0.006, 0.038, 0.006, 0.185, gy + 0.012, gz + 0.023, 0.001);
  }
  addBox(g, M.glassPanel, w * 0.86, 0.035, d * 0.88, 0, top - 0.01, 0, 0.008);
  addPlane(g, plateMat('CDU · REFROIDISSEMENT LIQUIDE', '#cffafe', '#07151c', 256, 32), 0.42, 0.03, 0, bottom + 0.11, d / 2 - 0.05);
  return g;
}

function buildVent(c) {
  const g = new THREE.Group();
  const w = c.w, d = c.d, h = c.h;
  const bottom = -h / 2, top = h / 2, accent = '#7dd3fc';
  addBox(g, M.dark, w * 0.98, 0.055, d * 0.96, 0, bottom + 0.035, 0, 0.012);
  // Caisse de ventilation basse avec ventilateur hélicoïde.
  const lowY = bottom + 0.28, boxD = d * 0.94;
  addBox(g, M.chassis, w * 0.95, 0.46, boxD, 0, lowY, 0, 0.025);
  const fz = boxD / 2 + 0.008;
  addFan(g, { x: 0, y: lowY, z: fz + 0.02, radius: 0.175, axis: 'z', speed: 11, frame: M.dark, bladeMat: M.silver });
  for (let i = 0; i < 5; i++) addBox(g, M.dark, 0.36, 0.012, 0.016, 0, lowY - 0.13 + i * 0.065, fz + 0.045, 0.004);
  addBox(g, M.black, 0.40, 0.40, 0.014, 0, lowY, fz + 0.004, 0.02);
  // Caisson de gaine supérieur et manchette de raccordement.
  addBox(g, M.chassis, w * 0.72, 0.44, boxD * 0.78, 0, bottom + 0.72, -0.01, 0.03);
  addBox(g, M.dark, w * 0.60, 0.16, boxD * 0.64, 0, top - 0.16, -0.01, 0.025);
  addCyl(g, M.metal, 0.175, 0.195, 0.15, 0, top - 0.04, -0.01, 22);
  addTorus(g, M.silver, 0.18, 0.014, 0, top + 0.035, -0.01, 'y');
  addTorus(g, glowMat(accent, 0.6), 0.185, 0.008, 0, top - 0.005, -0.01, 'y');
  // Ouïes latérales, poignée, étiquette, voyant.
  for (const sx of [-1, 1]) addVentSlots(g, M.black, 5, 0.016, 0.26, 0.06, sx * (w * 0.72 / 2 + 0.006), bottom + 0.72, 0, 0.006);
  addBox(g, M.silver, 0.14, 0.022, 0.03, 0, bottom + 0.72, boxD * 0.39 + 0.02, 0.007);
  addPlane(g, plateMat('VENTILATION 3 kW', '#e0f2fe', '#08141f', 256, 36), 0.30, 0.045, 0, bottom + 0.55, boxD * 0.39 + 0.022);
  addCyl(g, M.silver, 0.03, 0.03, 0.018, w * 0.24, bottom + 0.55, boxD * 0.39 + 0.018, 14, 'z');
  addLed(g, w * 0.24 + 0.055, bottom + 0.55, boxD * 0.39 + 0.022, '#22c55e', 0.007, 'power');
  addLed(g, w * 0.24 + 0.08, bottom + 0.55, boxD * 0.39 + 0.022, accent, 0.007, 'activity');
  addBox(g, M.copper, 0.024, 0.30, 0.024, -w * 0.26, bottom + 0.72, boxD * 0.39 + 0.01, 0.006);
  return g;
}

function buildThermalSensor(c) {
  const g = new THREE.Group();
  const w = c.w, h = c.h, accent = '#a5f3fc';
  const bottom = -h / 2, top = h / 2;
  addCyl(g, M.dark, 0.085, 0.095, 0.03, 0, bottom + 0.015, 0, 22);
  addCyl(g, M.metal, 0.075, 0.085, 0.018, 0, bottom + 0.038, 0, 22);
  addCyl(g, M.silver, 0.013, 0.016, 0.30, 0, bottom + 0.19, 0, 14);
  addCyl(g, M.dark, 0.021, 0.021, 0.035, 0, bottom + 0.36, 0, 14);
  // Tête de mesure avec écran et coupelle anti-rayonnement.
  addBox(g, M.white, 0.12, 0.095, 0.08, 0, top - 0.115, 0.012, 0.018);
  addBox(g, M.panel, 0.092, 0.056, 0.012, 0, top - 0.112, 0.056, 0.008);
  addPlane(g, screenMat('TEMP', accent, '°C · HR %'), 0.082, 0.046, 0, top - 0.112, 0.064);
  for (let i = 0; i < 3; i++) addCyl(g, M.white, 0.062 - i * 0.009, 0.07 - i * 0.009, 0.008, 0, top - 0.055 - i * 0.016, 0.008, 22);
  addCyl(g, M.ceramic, 0.02, 0.022, 0.055, 0, top - 0.022, 0.008, 16);
  addCyl(g, glowMat(accent, 0.7), 0.01, 0.01, 0.012, 0, top + 0.008, 0.008, 12);
  addLed(g, 0.045, top - 0.15, 0.054, '#22c55e', 0.005, 'power');
  addLed(g, -0.045, top - 0.15, 0.054, accent, 0.0045, 'activity');
  // Câble capteur en spirale autour du mât.
  for (let i = 0; i < 3; i++) addTorus(g, M.black, 0.026, 0.004, 0, bottom + 0.10 + i * 0.035, 0, 'y');
  addCyl(g, M.orange, 0.006, 0.006, 0.12, 0.032, bottom + 0.19, 0.03, 8);
  void w;
  return g;
}
