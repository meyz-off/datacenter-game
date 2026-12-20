// Constructions visuelles de la scène : sol, dalles, salles (murs, sols techniques,
// plafonniers, portes), étiquettes CSS2D, câbles physiques et repères de ports.
import * as THREE from 'three';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { ROOM_TYPES, CABLE_TYPES, CATALOG_BY_ID, GRID, RATES } from '../game/catalog.js';
import {
  M, accentMat, glowMat, std, addLed, plateMat, grilleTexture
} from './kit.js';
import { portWorldPositionFromState, equipmentPose, mountOffsetZ } from './models.js';

export const UNIT_BOX = new THREE.BoxGeometry(1, 1, 1);
const UNIT_SPHERE = new THREE.SphereGeometry(1, 10, 8);
const WALL_H = 3.2;
const WALL_T = 0.12;

export function scaledBox(mat, w, h, d, x, y, z, cast = true, receive = true) {
  const m = new THREE.Mesh(UNIT_BOX, mat);
  m.scale.set(w, h, d);
  m.position.set(x, y, z);
  m.castShadow = cast;
  m.receiveShadow = receive;
  return m;
}

export function escapeHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

/** Libère les matériaux/objets possédés puis vide un groupe. */
export function clearGroup(group) {
  if (!group) return;
  const mats = new Set();
  group.traverse((o) => {
    if (o.isCSS2DObject && o.element) o.element.remove();
    if (o.geometry && o.geometry.userData && o.geometry.userData.dispose) o.geometry.dispose();
    if (o.material) {
      const list = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of list) {
        if (m.userData && (m.userData.disposeMaterial || m.userData.unique || m.userData.ownMaterial)) mats.add(m);
      }
    }
  });
  for (const m of mats) {
    if (m.userData.disposeMap && m.map) m.map.dispose();
    m.dispose();
  }
  while (group.children.length) group.remove(group.children[0]);
}

// ----------------------------------------------------------------------- Sol
export function buildGround() {
  const group = new THREE.Group();
  const groundMat = new THREE.MeshStandardMaterial({ color: '#040810', roughness: 0.96, metalness: 0.12 });
  groundMat.userData.disposeMaterial = true;
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(260, 260), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.255;
  ground.receiveShadow = true;
  group.add(ground);
  const grid = new THREE.GridHelper(200, 200, 0x1e3a5f, 0x0c1a2b);
  grid.position.y = -0.245;
  grid.material.transparent = true;
  grid.material.opacity = 0.42;
  grid.material.depthWrite = false;
  group.add(grid);
  return { group, grid };
}

export function computeSiteBounds(state) {
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (const r of state.rooms) {
    minX = Math.min(minX, r.x - r.w / 2); maxX = Math.max(maxX, r.x + r.w / 2);
    minZ = Math.min(minZ, r.z - r.d / 2); maxZ = Math.max(maxZ, r.z + r.d / 2);
  }
  if (!isFinite(minX)) return { minX: -5, maxX: 5, minZ: -4, maxZ: 4, cx: 0, cz: 0, spanX: 10, spanZ: 8 };
  return { minX, maxX, minZ, maxZ, cx: (minX + maxX) / 2, cz: (minZ + maxZ) / 2, spanX: maxX - minX, spanZ: maxZ - minZ };
}

export function buildSiteSlab(state) {
  const group = new THREE.Group();
  const b = computeSiteBounds(state);
  const pad = 2.4;
  const cx = b.cx, cz = b.cz, sw = b.spanX + pad * 2, sd = b.spanZ + pad * 2;
  const slabMat = new THREE.MeshStandardMaterial({ color: '#0b1220', roughness: 0.8, metalness: 0.35 });
  slabMat.userData.disposeMaterial = true;
  group.add(scaledBox(slabMat, sw, 0.18, sd, cx, -0.185, cz, false, true));
  // Bordure lumineuse et plots d'angle.
  const edgeMat = glowMat('#2563eb', 0.55);
  for (const sz of [-1, 1]) group.add(scaledBox(edgeMat, sw - 0.25, 0.02, 0.035, cx, -0.09, cz + sz * (sd / 2 - 0.12), false, false));
  for (const sx of [-1, 1]) group.add(scaledBox(edgeMat, 0.035, 0.02, sd - 0.25, cx + sx * (sw / 2 - 0.12), -0.09, cz, false, false));
  // Marquages au sol devant le site.
  const stripeMat = new THREE.MeshBasicMaterial({ color: '#f59e0b', transparent: true, opacity: 0.55, depthWrite: false });
  stripeMat.userData.disposeMaterial = true;
  for (let i = 0; i < 5; i++) {
    group.add(scaledBox(stripeMat, 0.42, 0.006, 0.14, cx - 1.1 + i * 0.55, -0.241, b.maxZ + pad + 0.35, false, false));
  }
  return { group, bounds: b };
}

// ------------------------------------------------------------ Matériaux salles
const floorBaseCache = new Map();
function hexToRgb(hex) {
  const n = parseInt(hex.replace('#', ''), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function shade(hex, f) {
  const [r, g, b] = hexToRgb(hex);
  return `rgb(${Math.max(0, Math.min(255, Math.round(r * f)))},${Math.max(0, Math.min(255, Math.round(g * f)))},${Math.max(0, Math.min(255, Math.round(b * f)))})`;
}
function floorBaseTexture(typeKey, floorColor) {
  if (floorBaseCache.has(typeKey)) return floorBaseCache.get(typeKey);
  const canvas = document.createElement('canvas');
  canvas.width = 256; canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = floorColor; ctx.fillRect(0, 0, 256, 256);
  const tile = 64;
  for (let ty = 0; ty < 4; ty++) for (let tx = 0; tx < 4; tx++) {
    const seed = (tx * 37 + ty * 91 + tx * ty * 13) % 7;
    ctx.fillStyle = shade(floorColor, 0.94 + seed * 0.022);
    ctx.fillRect(tx * tile + 1.5, ty * tile + 1.5, tile - 3, tile - 3);
    // biseau clair en haut/gauche, sombre en bas/droite
    ctx.fillStyle = 'rgba(255,255,255,0.055)';
    ctx.fillRect(tx * tile + 2, ty * tile + 2, tile - 4, 2);
    ctx.fillRect(tx * tile + 2, ty * tile + 2, 2, tile - 4);
    ctx.fillStyle = 'rgba(0,0,0,0.30)';
    ctx.fillRect(tx * tile + 2, ty * tile + tile - 4, tile - 4, 2);
    ctx.fillRect(tx * tile + tile - 4, ty * tile + 2, 2, tile - 4);
    // pastilles de vérin et micro-perforations
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    for (const [px, py] of [[9, 9], [tile - 9, 9], [9, tile - 9], [tile - 9, tile - 9]]) {
      ctx.beginPath(); ctx.arc(tx * tile + px, ty * tile + py, 2.3, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.035)';
    for (let py = 18; py < tile - 14; py += 8) for (let px = 16; px < tile - 14; px += 8) {
      ctx.beginPath(); ctx.arc(tx * tile + px, ty * tile + py, 1.2, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.strokeStyle = 'rgba(0,0,0,0.55)'; ctx.lineWidth = 3;
  for (let i = 0; i <= 4; i++) {
    ctx.beginPath(); ctx.moveTo(i * tile, 0); ctx.lineTo(i * tile, 256); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, i * tile); ctx.lineTo(256, i * tile); ctx.stroke();
  }
  floorBaseCache.set(typeKey, canvas);
  return canvas;
}
function makeFloorTexture(room, rt) {
  const canvas = floorBaseTexture(room.type, rt.floorColor);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(room.w / 2.4, room.d / 2.4); // 4 dalles de 0,6 m par texture
  tex.anisotropy = 4;
  return tex;
}
let wallMatCache = null;
function wallMaterial() {
  if (wallMatCache) return wallMatCache;
  const canvas = document.createElement('canvas');
  canvas.width = 512; canvas.height = 512;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#1c2534'; ctx.fillRect(0, 0, 512, 512);
  // grands panneaux préfabriqués
  for (let py = 0; py < 2; py++) for (let px = 0; px < 3; px++) {
    const x = px * 171, y = py * 256;
    ctx.fillStyle = (px + py) % 2 === 0 ? '#232e40' : '#1f2939';
    ctx.fillRect(x + 4, y + 4, 163, 248);
    ctx.fillStyle = 'rgba(255,255,255,0.045)';
    ctx.fillRect(x + 4, y + 4, 163, 3); ctx.fillRect(x + 4, y + 4, 3, 248);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(x + 4, y + 249, 163, 4); ctx.fillRect(x + 164, y + 4, 4, 248);
    // petits rivets
    ctx.fillStyle = 'rgba(160,180,205,0.35)';
    for (const [rx, ry] of [[16, 16], [154, 16], [16, 238], [154, 238]]) {
      ctx.beginPath(); ctx.arc(x + rx, y + ry, 3, 0, Math.PI * 2); ctx.fill();
    }
  }
  // trame de béton projeté
  ctx.fillStyle = 'rgba(255,255,255,0.022)';
  for (let i = 0; i < 1400; i++) {
    const x = (i * 197 + 53) % 512, y = (i * 331 + 17) % 512;
    ctx.fillRect(x, y, 2, 2);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 1.25);
  wallMatCache = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7, metalness: 0.28, envMapIntensity: 0.45 });
  return wallMatCache;
}

const lightBarMats = new Map();
function lightBarMat(accent) {
  if (lightBarMats.has(accent)) return lightBarMats.get(accent);
  const m = new THREE.MeshStandardMaterial({ color: '#f8fafc', emissive: '#e0f2fe', emissiveIntensity: 1.5, roughness: 0.3, metalness: 0.1 });
  lightBarMats.set(accent, m);
  return m;
}

function makeWall(room, rt, side, withDoor) {
  const g = new THREE.Group();
  const isX = side === 'east' || side === 'west';
  const len = isX ? room.d : room.w;
  const thick = WALL_T;
  const off = thick / 2 + 0.012 * ((room.id.charCodeAt(room.id.length - 1) || 0) % 3);
  let nx = 0, nz = 0, px = room.x, pz = room.z, ry = 0;
  if (side === 'south') { nz = 1; pz = room.z + room.d / 2 + off; ry = 0; }
  else if (side === 'north') { nz = -1; pz = room.z - room.d / 2 - off; ry = Math.PI; }
  else if (side === 'east') { nx = 1; px = room.x + room.w / 2 + off; ry = Math.PI / 2; }
  else { nx = -1; px = room.x - room.w / 2 - off; ry = -Math.PI / 2; }
  g.position.set(px, 0, pz);
  g.rotation.y = ry;

  // Corps du mur : panneaux préfabriqués.
  const wallMat = wallMaterial();
  const body = new THREE.Mesh(UNIT_BOX, wallMat);
  body.scale.set(len + thick, WALL_H, thick);
  body.position.y = WALL_H / 2;
  body.castShadow = true; body.receiveShadow = true;
  g.add(body);
  // Plinthe technique sombre.
  g.add(scaledBox(M.dark, len + thick + 0.02, 0.22, thick + 0.04, 0, 0.11, 0, false, true));
  // Filet lumineux de la couleur de la salle.
  const accent = accentMat(rt.accent, 0.55);
  g.add(scaledBox(accent, len + thick + 0.015, 0.045, thick + 0.026, 0, WALL_H * 0.72, 0, false, false));
  // Corniche et poteaux métalliques.
  g.add(scaledBox(M.chassis, len + thick + 0.05, 0.07, thick + 0.055, 0, WALL_H - 0.035, 0, false, true));
  for (const sx of [-1, 1]) {
    g.add(scaledBox(M.chassis, 0.075, WALL_H, thick + 0.03, sx * (len / 2 - 0.045), WALL_H / 2, 0, true, true));
  }
  if (room.type === 'power') {
    // Bande de danger jaune/noire sur les murs de la salle électrique.
    const n = Math.max(8, Math.round(len / 0.28));
    for (let i = 0; i < n; i++) {
      g.add(scaledBox(i % 2 === 0 ? M.yellow : M.black, (len - 0.2) / n - 0.01, 0.085, thick + 0.012, -(len - 0.2) / 2 + (i + 0.5) * (len - 0.2) / n, 0.32, 0, false, false));
    }
  }
  // Grilles de ventilation hautes (détail architectural).
  for (const sx of [-1, 1]) {
    const grilleMat = new THREE.MeshStandardMaterial({ map: grilleTexture('#080d16', '#243247', 7, 5), roughness: 0.6, metalness: 0.5 });
    grilleMat.userData.ownMaterial = true;
    const grille = new THREE.Mesh(new THREE.PlaneGeometry(Math.min(0.7, len * 0.16), 0.34), grilleMat);
    grille.geometry.userData.dispose = true;
    grille.position.set(sx * len * 0.27, 2.15, thick / 2 + 0.004);
    g.add(grille);
  }
  if (withDoor) {
    // Porte technique (face sud) encadrée, vitrée et signalée.
    const z = thick / 2 + 0.02;
    for (const sx of [-1, 1]) g.add(scaledBox(M.metal, 0.09, 2.3, 0.10, sx * 0.61, 1.15, z, false, true));
    g.add(scaledBox(M.metal, 1.31, 0.09, 0.10, 0, 2.32, z, false, true));
    g.add(scaledBox(M.dark, 1.13, 2.22, 0.06, 0, 1.13, z + 0.015, false, true));
    g.add(scaledBox(M.glassPanel, 1.0, 0.86, 0.03, 0, 1.65, z + 0.05, false, false));
    g.add(scaledBox(accentMat(rt.accent, 0.7), 0.03, 0.86, 0.035, -0.45, 1.65, z + 0.058, false, false));
    g.add(scaledBox(accentMat(rt.accent, 0.7), 0.03, 0.86, 0.035, 0.45, 1.65, z + 0.058, false, false));
    g.add(scaledBox(M.silver, 0.035, 0.24, 0.075, 0.42, 1.05, z + 0.075, false, true));
    g.add(scaledBox(M.black, 0.96, 0.035, 0.03, 0, 0.34, z + 0.055, false, false));
    // Enseigne de salle au-dessus de la porte.
    const signTex = (() => {
      const c = document.createElement('canvas'); c.width = 512; c.height = 96;
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#070c14'; ctx.fillRect(0, 0, 512, 96);
      ctx.strokeStyle = rt.accent; ctx.lineWidth = 5; ctx.strokeRect(4, 4, 504, 88);
      ctx.fillStyle = rt.accent; ctx.font = '700 34px ui-monospace, monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(String(room.name).toUpperCase().slice(0, 26), 256, 46);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
    })();
    const signMat = new THREE.MeshBasicMaterial({ map: signTex, toneMapped: true });
    signMat.userData.disposeMaterial = true; signMat.userData.disposeMap = true;
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.18), signMat);
    sign.position.set(0, 2.54, thick / 2 + 0.032);
    g.add(sign);
  }
  return { group: g, normal: new THREE.Vector3(nx, 0, nz) };
}

export function buildRoomVisual(state, room, index) {
  const rt = ROOM_TYPES[room.type] || ROOM_TYPES.server;
  const root = new THREE.Group();
  // Sol technique surélevé.
  const floorMat = new THREE.MeshStandardMaterial({
    map: makeFloorTexture(room, rt), roughness: 0.44, metalness: 0.42, envMapIntensity: 0.7
  });
  floorMat.userData.disposeMaterial = true; floorMat.userData.disposeMap = true;
  const floor = scaledBox(floorMat, room.w - 0.03, 0.09, room.d - 0.03, room.x, -0.046, room.z, false, true);
  root.add(floor);
  // Bordure lumineuse au ras du sol.
  const border = accentMat(rt.accent, 0.5);
  for (const sz of [-1, 1]) root.add(scaledBox(border, room.w - 0.10, 0.012, 0.038, room.x, 0.006, room.z + sz * (room.d / 2 - 0.055), false, false));
  for (const sx of [-1, 1]) root.add(scaledBox(border, 0.038, 0.012, room.d - 0.10, room.x + sx * (room.w / 2 - 0.055), 0.006, room.z, false, false));
  // Légers marquages d'allée selon le type de salle.
  if (room.type === 'server' || room.type === 'network') {
    for (const sx of [-1, 0, 1]) {
      root.add(scaledBox(M.black, 0.16, 0.006, room.d * 0.62, room.x + sx * (room.w * 0.26), 0.004, room.z, false, false));
    }
  }
  // Murs avec découpe automatique côté caméra.
  const walls = [];
  for (const side of ['south', 'north', 'east', 'west']) {
    const w = makeWall(room, rt, side, side === 'south');
    w.group.userData.wallSide = side;
    walls.push(w);
    root.add(w.group);
  }
  // Charpente métallique et luminaires suspendus.
  const ceiling = new THREE.Group();
  const lightMat = lightBarMat(rt.accent);
  for (const k of [-1, 1]) {
    const z = room.z + k * room.d * 0.24;
    ceiling.add(scaledBox(M.chassis, room.w - 0.22, 0.05, 0.06, room.x, 2.93, z, true, false));
    ceiling.add(scaledBox(M.chassis, 0.05, 0.05, room.d - 0.22, room.x - room.w / 2 + 0.24, 2.99, room.z, true, false));
    ceiling.add(scaledBox(M.chassis, 0.05, 0.05, room.d - 0.22, room.x + room.w / 2 - 0.24, 2.99, room.z, true, false));
    for (const sx of [-1, 1]) {
      ceiling.add(scaledBox(M.metal, 0.024, 0.24, 0.024, room.x + sx * (room.w / 2 - 0.38), 3.06, z, false, false));
    }
    for (const sx of [-0.27, 0, 0.27]) {
      const lx = room.x + sx * room.w;
      ceiling.add(scaledBox(lightMat, Math.min(0.92, room.w * 0.2), 0.028, 0.095, lx, 2.88, z, false, false));
      ceiling.add(scaledBox(M.dark, Math.min(1.0, room.w * 0.22), 0.022, 0.125, lx, 2.9, z, false, false));
    }
  }
  root.add(ceiling);
  // Lumière d'appoint colorée propre à la salle.
  const light = new THREE.PointLight(new THREE.Color(rt.accent), 4.5, Math.max(room.w, room.d) * 1.15, 2);
  light.position.set(room.x, 2.5, room.z);
  root.add(light);
  // Étiquette de salle.
  const el = document.createElement('div');
  el.className = 'room-label';
  el.innerHTML = `<span class="rl-icon">${rt.icon}</span><span class="rl-name">${escapeHtml(room.name)}</span><span class="rl-temp">--°C</span>`;
  const label = new CSS2DObject(el);
  label.position.set(room.x, 3.62, room.z);
  root.add(label);
  return { group: root, walls, labelEl: el, labelObj: label, room, light };
}

export function updateRoomLabel(ctrl, room, roomMetric) {
  if (!ctrl || !ctrl.labelEl) return;
  const temp = roomMetric ? roomMetric.tempC : (room.tempC ?? 22);
  const alert = temp > 38 ? 'critical' : temp > 30 ? 'hot' : roomMetric?.ratio < 0.55 ? 'cooling' : 'ok';
  ctrl.labelEl.className = `room-label temp-${alert}`;
  const tempEl = ctrl.labelEl.querySelector('.rl-temp');
  if (tempEl) tempEl.textContent = `${temp.toFixed(1)} °C`;
  const nameEl = ctrl.labelEl.querySelector('.rl-name');
  if (nameEl) nameEl.textContent = room.name;
}

// -------------------------------------------------------------------- Câbles
function frontDir(rot) {
  const rad = ((rot || 0) * Math.PI) / 180;
  return new THREE.Vector3(Math.sin(rad), 0, Math.cos(rad));
}

export function buildCablesVisual(state) {
  const group = new THREE.Group();
  const byId = new Map(state.equipment.map((e) => [e.id, e]));
  for (const cab of state.cables) {
    const ea = byId.get(cab.a.equipmentId), eb = byId.get(cab.b.equipmentId);
    if (!ea || !eb) continue;
    const pa = portWorldPositionFromState(state, ea, cab.a.portId);
    const pb = portWorldPositionFromState(state, eb, cab.b.portId);
    if (!pa || !pb) continue;
    const ct = CABLE_TYPES[cab.type] || CABLE_TYPES.ethernet;
    const outA = frontDir(ea.rot), outB = frontDir(eb.rot);
    const dist = pa.distanceTo(pb);
    let pts;
    if (dist < 0.85) {
      // Câble court (baie, brassage) : petit ventre vers l'avant et léger mou.
      const out = outA.clone().add(outB);
      if (out.lengthSq() < 0.01) out.copy(outA);
      out.normalize();
      const mid = pa.clone().lerp(pb, 0.5).addScaledVector(out, 0.13 + dist * 0.05);
      mid.y -= 0.035 + dist * 0.03;
      pts = [pa, pa.clone().addScaledVector(outA, 0.075).add(new THREE.Vector3(0, 0.012, 0)), mid, pb.clone().addScaledVector(outB, 0.075).add(new THREE.Vector3(0, 0.012, 0)), pb];
    } else {
      const mid = pa.clone().lerp(pb, 0.5);
      const lift = Math.min(2.62, Math.max(pa.y, pb.y) + 0.35 + dist * 0.12);
      mid.y = Math.max(mid.y, lift);
      pts = [pa, pa.clone().addScaledVector(outA, 0.2).add(new THREE.Vector3(0, 0.05, 0)), mid, pb.clone().addScaledVector(outB, 0.2).add(new THREE.Vector3(0, 0.05, 0)), pb];
    }
    const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
    const segs = dist > 4 ? 44 : dist > 1.8 ? 30 : dist > 0.85 ? 22 : 14;
    const radius = ct.radius * 1.05;
    const geo = new THREE.TubeGeometry(curve, segs, radius, 6, false);
    geo.userData.dispose = true;
    const mat = new THREE.MeshStandardMaterial({
      color: ct.color, emissive: ct.glow, emissiveIntensity: 0.28, metalness: 0.35, roughness: 0.38
    });
    mat.userData.disposeMaterial = true;
    const tube = new THREE.Mesh(geo, mat);
    tube.castShadow = false; tube.receiveShadow = false;
    tube.userData.cableId = cab.id;
    group.add(tube);
    // Manchons de connecteurs aux deux extrémités.
    const bootMat = std('#0b1119', 0.25, 0.65);
    for (const [p, out] of [[pa, outA], [pb, outB]]) {
      const boot = new THREE.Mesh(UNIT_SPHERE, bootMat);
      boot.scale.set(ct.radius * 1.8, ct.radius * 1.8, ct.radius * 2.6);
      boot.position.copy(p).addScaledVector(out, 0.002);
      group.add(boot);
    }
  }
  return group;
}

// ------------------------------------------------------- Repères de ports 3D
const markerGeo = new THREE.SphereGeometry(0.016, 10, 8);
export function buildPortMarkersVisual(state, eqId, usedPortIds = new Set(), highlightPortId = null) {
  const group = new THREE.Group();
  const eq = state.equipment.find((e) => e.id === eqId);
  if (!eq) return group;
  const c = CATALOG_BY_ID[eq.catalogId];
  if (!c) return group;
  for (const p of c.ports || []) {
    const pos = portWorldPositionFromState(state, eq, p.id);
    if (!pos) continue;
    const used = usedPortIds.has(p.id);
    const hi = highlightPortId === p.id;
    const mat = new THREE.MeshBasicMaterial({ color: hi ? '#f8fafc' : used ? '#475569' : '#22d3ee', transparent: true, opacity: used && !hi ? 0.45 : 0.95, depthTest: false });
    mat.userData.disposeMaterial = true;
    const m = new THREE.Mesh(markerGeo, mat);
    m.position.copy(pos);
    m.scale.setScalar(hi ? 1.5 : used ? 0.75 : 1.05);
    m.renderOrder = 10;
    group.add(m);
    if (hi) {
      const ringMat = new THREE.MeshBasicMaterial({ color: '#f8fafc', transparent: true, opacity: 0.85, depthTest: false });
      ringMat.userData.disposeMaterial = true;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.032, 0.006, 6, 20), ringMat);
      ring.geometry.userData.dispose = true;
      ring.position.copy(pos);
      ring.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), frontDir(eq.rot));
      ring.renderOrder = 11;
      group.add(ring);
    }
  }
  return group;
}

export function disposeObjectTree(obj) {
  if (!obj) return;
  if (obj.geometry && obj.geometry.userData && obj.geometry.userData.dispose) obj.geometry.dispose();
  if (obj.material) {
    const list = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const m of list) if (m.userData && (m.userData.disposeMaterial || m.userData.ownMaterial || m.userData.unique)) m.dispose();
  }
}
