// Boîte à outils de modélisation procédurale Three.js : matériaux, géométries,
// ports, LED, ventilateurs et écrans. Aucun modèle générique « cube » n'est utilisé
// comme équipement final : chaque famille possède son propre assemblage détaillé.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const geoCache = new Map();
const matCache = new Map();
const texCache = new Map();

export const M = {
  dark: std('#0d121b', 0.85, 0.42),
  chassis: std('#1d2533', 0.8, 0.36),
  panel: std('#0a0f17', 0.55, 0.52),
  metal: std('#8492a6', 0.92, 0.3),
  silver: std('#c7d2e0', 0.92, 0.24),
  black: std('#030508', 0.25, 0.82),
  rubber: std('#090b0f', 0.05, 0.95),
  copper: std('#b96a35', 0.9, 0.32),
  brass: std('#d4a53a', 0.88, 0.3),
  white: std('#dbe3ee', 0.18, 0.52),
  ceramic: std('#9fb0c3', 0.1, 0.42),
  red: std('#e11d48', 0.4, 0.42),
  yellow: std('#eab308', 0.45, 0.42),
  orange: std('#f97316', 0.45, 0.42),
  green: std('#22c55e', 0.4, 0.45),
  blue: std('#3b82f6', 0.45, 0.4),
  cyan: std('#22d3ee', 0.4, 0.38),
  concrete: std('#3a4250', 0.08, 0.88),
  wallDark: std('#161c27', 0.55, 0.62),
  glass: new THREE.MeshPhysicalMaterial({
    color: '#8fd8ff', metalness: 0.15, roughness: 0.06, transparent: true, opacity: 0.15,
    side: THREE.DoubleSide, depthWrite: false
  }),
  glassPanel: new THREE.MeshPhysicalMaterial({
    color: '#0a1420', metalness: 0.35, roughness: 0.12, transparent: true, opacity: 0.55,
    side: THREE.DoubleSide
  })
};

export function std(color, metalness = 0.5, roughness = 0.5, extra = {}) {
  const key = `${color}|${metalness}|${roughness}|${JSON.stringify(extra)}`;
  if (matCache.has(key)) return matCache.get(key);
  const m = new THREE.MeshStandardMaterial({ color, metalness, roughness, ...extra });
  matCache.set(key, m);
  return m;
}

export function accentMat(hex, intensity = 0.35) {
  return std(hex, 0.55, 0.35, { emissive: hex, emissiveIntensity: intensity });
}

export function glowMat(hex, intensity = 1.6) {
  return std(hex, 0.3, 0.35, { emissive: hex, emissiveIntensity: intensity });
}

export function roundedBoxGeo(w, h, d, r = 0.008) {
  const W = Math.max(0.001, w), H = Math.max(0.001, h), D = Math.max(0.001, d);
  const rad = Math.max(0.0005, Math.min(r, W / 2 - 1e-4, H / 2 - 1e-4, D / 2 - 1e-4));
  const key = `rb|${W.toFixed(4)}|${H.toFixed(4)}|${D.toFixed(4)}|${rad.toFixed(4)}`;
  if (!geoCache.has(key)) geoCache.set(key, new RoundedBoxGeometry(W, H, D, 2, rad));
  return geoCache.get(key);
}

export function boxGeo(w, h, d) {
  const key = `b|${w.toFixed(4)}|${h.toFixed(4)}|${d.toFixed(4)}`;
  if (!geoCache.has(key)) geoCache.set(key, new THREE.BoxGeometry(w, h, d));
  return geoCache.get(key);
}

export function cylGeo(rTop, rBot, h, seg = 16) {
  const key = `c|${rTop.toFixed(4)}|${rBot.toFixed(4)}|${h.toFixed(4)}|${seg}`;
  if (!geoCache.has(key)) geoCache.set(key, new THREE.CylinderGeometry(rTop, rBot, h, seg));
  return geoCache.get(key);
}

export function addBox(parent, mat, w, h, d, x, y, z, r = 0.006) {
  const geo = r > 0 ? roundedBoxGeo(w, h, d, r) : boxGeo(w, h, d);
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  const vol = w * h * d;
  m.castShadow = vol > 0.00035;
  m.receiveShadow = vol > 0.002;
  parent.add(m);
  return m;
}

export function addCyl(parent, mat, rTop, rBot, h, x, y, z, seg = 16, axis = 'y') {
  const m = new THREE.Mesh(cylGeo(rTop, rBot, h, seg), mat);
  m.position.set(x, y, z);
  if (axis === 'z') m.rotation.x = Math.PI / 2;
  else if (axis === 'x') m.rotation.z = Math.PI / 2;
  m.castShadow = h > 0.03;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

export function addPlane(parent, mat, w, h, x, y, z, rotY = 0) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  m.position.set(x, y, z);
  m.rotation.y = rotY;
  parent.add(m);
  return m;
}

export function addTorus(parent, mat, radius, tube, x, y, z, axis = 'z', arc = Math.PI * 2) {
  const key = `t|${radius.toFixed(4)}|${tube.toFixed(4)}|${arc.toFixed(3)}`;
  if (!geoCache.has(key)) geoCache.set(key, new THREE.TorusGeometry(radius, tube, 8, 28, arc));
  const m = new THREE.Mesh(geoCache.get(key), mat);
  m.position.set(x, y, z);
  if (axis === 'y') m.rotation.x = Math.PI / 2;
  else if (axis === 'x') m.rotation.y = Math.PI / 2;
  m.castShadow = radius > 0.03;
  parent.add(m);
  return m;
}

// ------------------------------------------------------------- Textures canvas
function canvasTex(key, w, h, draw) {
  if (texCache.has(key)) return texCache.get(key);
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext('2d');
  draw(ctx, w, h);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  texCache.set(key, tex);
  return tex;
}

export function screenTexture(text, accent = '#38bdf8', sub = '') {
  return canvasTex(`screen|${text}|${accent}|${sub}`, 256, 128, (ctx, w, h) => {
    ctx.fillStyle = '#030b12'; ctx.fillRect(0, 0, w, h);
    const g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, accent + '33'); g.addColorStop(1, '#00000000');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = accent; ctx.lineWidth = 4; ctx.strokeRect(4, 4, w - 8, h - 8);
    ctx.fillStyle = accent;
    ctx.font = `700 ${text.length > 8 ? 34 : 44}px ui-monospace, monospace`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(text, w / 2, sub ? h * 0.42 : h * 0.52);
    if (sub) {
      ctx.font = '600 20px ui-monospace, monospace'; ctx.fillStyle = '#dbeafe';
      ctx.fillText(sub, w / 2, h * 0.76);
    }
    // petites barres de télémétrie décoratives
    ctx.fillStyle = accent + '99';
    for (let i = 0; i < 7; i++) ctx.fillRect(22 + i * 31, h - 18, 20, 6);
  });
}

export function screenMat(text, accent = '#38bdf8', sub = '') {
  const m = new THREE.MeshBasicMaterial({ map: screenTexture(text, accent, sub), toneMapped: false });
  m.userData.ownMaterial = true; // la texture canvas est mise en cache, pas le matériau
  return m;
}

export function plateMat(text, fg = '#dbeafe', bg = '#0d1522', w = 256, h = 64) {
  const tex = canvasTex(`plate|${text}|${fg}|${bg}|${w}|${h}`, w, h, (ctx, cw, ch) => {
    ctx.fillStyle = bg; ctx.fillRect(0, 0, cw, ch);
    ctx.strokeStyle = '#334155'; ctx.lineWidth = 3; ctx.strokeRect(2, 2, cw - 4, ch - 4);
    ctx.fillStyle = fg; ctx.font = `700 ${Math.floor(ch * 0.44)}px ui-sans-serif, system-ui, sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(text, cw / 2, ch / 2 + 1);
  });
  const m = new THREE.MeshBasicMaterial({ map: tex, toneMapped: true });
  m.userData.ownMaterial = true;
  return m;
}

export function grilleTexture(color = '#0a0f18', line = '#1e293b', cols = 14, rows = 18) {
  const tex = canvasTex(`grille|${color}|${line}|${cols}|${rows}`, 256, 256, (ctx, w, h) => {
    ctx.fillStyle = color; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = line;
    const cw = w / cols, rh = h / rows;
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      const ox = (y % 2) * cw * 0.5;
      ctx.beginPath(); ctx.arc(ox + x * cw, y * rh + rh * 0.5, Math.min(cw, rh) * 0.26, 0, Math.PI * 2); ctx.fill();
    }
  });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

// ------------------------------------------------------------------- Ports
/** Disposition locale des ports sur la face avant (+Z) de chaque équipement. */
export function portLayoutFor(c) {
  const ports = c?.ports || [];
  const n = ports.length;
  const z = (c?.d || 0.3) / 2;
  const w = c?.w || 0.4826;
  const out = [];
  if (!n) return out;
  const add = (x, y) => out.push({ x, y, z });
  if (c.id === 'wan_uplink') { add(0.045, 0.025); return out; }
  if (c.id === 'patch_24') {
    const span = w * 0.80;
    for (let i = 0; i < n; i++) {
      const col = i % 12, row = Math.floor(i / 12);
      add(-span / 2 + (col * span) / 11, 0.0085 - row * 0.017);
    }
    return out;
  }
  if (c.id === 'sw_8') {
    for (let i = 0; i < n; i++) add(-w * 0.32 + (i * w * 0.64) / (n - 1), 0);
    return out;
  }
  if (c.id === 'sw_24') {
    const span = w * 0.60;
    for (let i = 0; i < n; i++) {
      if (ports[i].type === 'sfp') add(w * 0.20 + (i - 24) * w * 0.17, 0.001);
      else {
        const idx = i;
        add(-w * 0.44 + ((idx % 12) * span) / 11, 0.0085 - Math.floor(idx / 12) * 0.017);
      }
    }
    return out;
  }
  if (c.id === 'sw_core') {
    let s = 0, r = 0;
    for (const p of ports) {
      if (p.type === 'sfp') {
        add(-w * 0.43 + ((s % 8) * w * 0.50) / 7, 0.0095 - Math.floor(s / 8) * 0.019);
        s++;
      } else {
        add(w * 0.13 + r * w * 0.044, 0);
        r++;
      }
    }
    return out;
  }
  // Serveurs, routeurs, pare-feux, arrivée opérateur : répartition centrée.
  const usable = c.category === 'server' ? w * 0.64 : w * 0.80;
  const spacing = n > 1 ? Math.min(0.055, usable / (n - 1)) : 0;
  const yBase = c.category === 'server' && c.mount === 'floor' ? -(c.h || 0.6) * 0.10 : 0;
  for (let i = 0; i < n; i++) add(-spacing * (n - 1) / 2 + i * spacing, yBase);
  return out;
}

export function portWorldPosition(c, worldMatrix) {
  const p = new THREE.Vector3(c.x, c.y, c.z + 0.016);
  return p.applyMatrix4(worldMatrix);
}

// ------------------------------------------------------------------- LED / fans
export function addLed(parent, x, y, z, color = '#22c55e', radius = 0.004, role = 'power') {
  const mat = new THREE.MeshStandardMaterial({
    color: '#0b0f14', emissive: color, emissiveIntensity: 2.2, roughness: 0.3, metalness: 0.1
  });
  mat.userData.unique = true;
  mat.userData.baseColor = new THREE.Color(color);
  mat.userData.baseIntensity = 2.2;
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 8, 6), mat);
  mesh.position.set(x, y, z);
  parent.add(mesh);
  if (!parent.userData.leds) parent.userData.leds = [];
  parent.userData.leds.push({ mesh, mat, role });
  return mesh;
}

export function addFan(parent, opts) {
  const { x, y, z, radius = 0.08, axis = 'z', speed = 8, frame = M.dark, bladeMat = M.silver } = opts;
  const holder = new THREE.Group();
  holder.position.set(x, y, z);
  if (axis === 'y') holder.rotation.x = Math.PI / 2;
  parent.add(holder);
  // cadre annulaire
  const ring = new THREE.Mesh(new THREE.TorusGeometry(radius, radius * 0.12, 8, 24), frame);
  ring.castShadow = false;
  holder.add(ring);
  const back = new THREE.Mesh(new THREE.CircleGeometry(radius * 0.92, 20), M.black);
  back.position.z = -0.006; back.castShadow = false; holder.add(back);
  // rotor
  const rotor = new THREE.Group();
  for (let i = 0; i < 7; i++) {
    const blade = new THREE.Mesh(boxGeo(radius * 0.34, radius * 0.14, 0.004), bladeMat);
    const a = (i / 7) * Math.PI * 2;
    blade.position.set(Math.cos(a) * radius * 0.48, Math.sin(a) * radius * 0.48, 0.003);
    blade.rotation.z = a + 0.55;
    holder.add(rotor); rotor.add(blade);
  }
  const hub = new THREE.Mesh(cylGeo(radius * 0.18, radius * 0.18, 0.01, 12), bladeMat);
  hub.rotation.x = Math.PI / 2; hub.position.z = 0.004; rotor.add(hub);
  const rotorHolder = new THREE.Group(); holder.add(rotorHolder); rotorHolder.add(rotor);
  // grille de protection
  for (let i = 1; i <= 2; i++) {
    const g = new THREE.Mesh(new THREE.TorusGeometry(radius * (0.35 + i * 0.24), radius * 0.022, 5, 20), frame);
    g.position.z = 0.012; holder.add(g);
  }
  if (!parent.userData.fans) parent.userData.fans = [];
  parent.userData.fans.push({ obj: rotor, axis: axis === 'y' ? 'y' : 'z', speed });
  return holder;
}

export function addVentSlots(parent, mat, count, w, h, gap, x, y, z, depth = 0.01) {
  const group = new THREE.Group();
  for (let i = 0; i < count; i++) {
    const m = addBox(group, mat, w, h, depth, 0, (i - (count - 1) / 2) * gap, 0, Math.min(h, depth) * 0.3);
    m.castShadow = false;
  }
  group.position.set(x, y, z);
  parent.add(group);
  return group;
}

export function addPortJack(parent, p, type, c, zOffset = 0.003) {
  const z = p.z + zOffset;
  if (type === 'rj45') {
    addBox(parent, M.metal, 0.016, 0.014, 0.004, p.x, p.y, z - 0.001, 0.001);
    addBox(parent, M.black, 0.012, 0.010, 0.004, p.x, p.y, z + 0.001, 0.001);
    addBox(parent, M.brass, 0.008, 0.002, 0.002, p.x, p.y - 0.004, z + 0.0032, 0);
    addLed(parent, p.x - 0.006, p.y + 0.0065, z + 0.002, '#22c55e', 0.0018, 'link');
  } else if (type === 'sfp') {
    addBox(parent, M.silver, 0.024, 0.013, 0.006, p.x, p.y, z - 0.001, 0.0015);
    addBox(parent, M.black, 0.019, 0.009, 0.004, p.x, p.y, z + 0.002, 0.001);
    addLed(parent, p.x - 0.010, p.y + 0.007, z + 0.002, '#facc15', 0.0018, 'link');
    addLed(parent, p.x + 0.010, p.y + 0.007, z + 0.002, '#38bdf8', 0.0018, 'activity');
  } else if (type === 'wan') {
    addBox(parent, M.orange, 0.022, 0.015, 0.006, p.x, p.y, z - 0.001, 0.002);
    addBox(parent, M.black, 0.016, 0.010, 0.004, p.x, p.y, z + 0.002, 0.001);
    addLed(parent, p.x - 0.007, p.y + 0.008, z + 0.002, '#fb923c', 0.002, 'wan');
  }
}

export function addChassisFace(parent, c, opts = {}) {
  const { accent, h, rounded = true } = opts;
  const w = c.w, d = c.d, H = h ?? c.h;
  const body = addBox(parent, M.chassis, w * 0.99, H * 0.96, d * 0.93, 0, 0, -d * 0.035, rounded ? 0.008 : 0);
  addBox(parent, M.panel, w, Math.min(H * 0.94, H - 0.004), 0.028, 0, 0, d / 2 - 0.014, 0.006);
  if (accent) addBox(parent, accentMat(accent), w * 0.022, H * 0.82, 0.008, -w / 2 + 0.014, 0, d / 2 + 0.003, 0.002);
  // oreilles de montage 19"
  addBox(parent, M.dark, 0.022, H * 0.94, 0.03, -w / 2 - 0.008, 0, d / 2 - 0.03, 0.002);
  addBox(parent, M.dark, 0.022, H * 0.94, 0.03, w / 2 + 0.008, 0, d / 2 - 0.03, 0.002);
  return body;
}
