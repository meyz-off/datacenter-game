// Dispatcher des modèles 3D + calcul de la pose monde des équipements (y compris
// les serveurs montés en baie) et des ancrages de ports pour le câblage.
import * as THREE from 'three';
import { CATALOG_BY_ID, GRID } from '../game/catalog.js';
import { portLayoutFor } from './kit.js';
import { buildRack, buildServer, buildNetwork, buildWanUplink } from './models-it.js';
import { buildPdu, buildPowerFloor, buildCooling } from './models-facility.js';

// Les équipements montés sont avancés pour que leur façade affleure l'avant de la baie.
const MOUNT_FRONT_INSET = 0.018;

export function mountOffsetZ(rackCatalog, childCatalog) {
  return (rackCatalog.d / 2 - MOUNT_FRONT_INSET) - childCatalog.d / 2;
}

export function buildEquipmentModel(c, opts = {}) {
  let root;
  if (!c) root = new THREE.Group();
  else if (c.category === 'rack') root = buildRack(c);
  else if (c.category === 'server') root = buildServer(c);
  else if (c.category === 'network') root = buildNetwork(c);
  else if (c.category === 'cooling') root = buildCooling(c);
  else if (c.category === 'infra' && c.kind === 'wan') root = buildWanUplink(c);
  else if (c.category === 'power') root = c.kind === 'pdu' ? buildPdu(c) : buildPowerFloor(c);
  else {
    root = new THREE.Group();
    const g = new THREE.Mesh(new THREE.BoxGeometry(c.w || 0.5, c.h || 0.5, c.d || 0.5), new THREE.MeshStandardMaterial({ color: '#1e293b', metalness: 0.6, roughness: 0.4 }));
    g.castShadow = true; root.add(g);
  }
  root.userData.catalogId = c?.id || null;
  root.userData.kind = c?.kind || null;
  root.userData.baseFans = (root.userData.fans || []).map((f) => f.speed);
  if (!opts.keepRuntime) { /* les tableaux leds/fans restent attachés au modèle */ }
  return root;
}

/** Pose monde (centre du modèle) d'un équipement, en tenant compte de la baie. */
export function equipmentPose(state, eq) {
  const c = CATALOG_BY_ID[eq.catalogId];
  if (!c) return null;
  if (eq.rackId) {
    const rack = state.equipment.find((e) => e.id === eq.rackId);
    const rc = rack ? CATALOG_BY_ID[rack.catalogId] : null;
    if (rack && rc) {
      const rot = rack.rot || 0;
      const u = Math.max(1, c.u || 1);
      const slot = Math.max(1, Number(eq.slotU) || 1);
      const rad = (rot * Math.PI) / 180;
      const offZ = mountOffsetZ(rc, c);
      const y = 0.09 + (slot - 1 + u / 2) * GRID.rackUnit;
      const x = rack.x + Math.sin(rad) * offZ;
      const z = rack.z + Math.cos(rad) * offZ;
      return { x, y, z, rot, h: c.h, rack, rackCatalog: rc };
    }
  }
  return { x: eq.x, y: c.h / 2, z: eq.z, rot: eq.rot || 0, h: c.h };
}

export function poseMatrix(pose) {
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ((pose.rot || 0) * Math.PI) / 180, 0));
  m.compose(new THREE.Vector3(pose.x, pose.y, pose.z), q, new THREE.Vector3(1, 1, 1));
  return m;
}

/** Position locale d'un port (dans le repère du modèle de l'équipement). */
export function portLocalPosition(c, portIndex) {
  const layout = portLayoutFor(c);
  const p = layout[portIndex];
  if (!p) return null;
  return new THREE.Vector3(p.x, p.y, p.z + 0.016);
}

/** Position monde d'un port à partir de l'état (pour les câbles et la topologie). */
export function portWorldPositionFromState(state, eq, portId) {
  const c = CATALOG_BY_ID[eq.catalogId];
  if (!c) return null;
  const ports = c.ports || [];
  const idx = ports.findIndex((p) => p.id === portId);
  if (idx < 0) return null;
  const local = portLocalPosition(c, idx);
  const pose = equipmentPose(state, eq);
  if (!pose || !local) return null;
  return local.applyMatrix4(poseMatrix(pose));
}

/** Matériau translucide pour l'aperçu de placement. */
export function makeGhostMaterial() {
  return new THREE.MeshStandardMaterial({
    color: '#34d399', emissive: '#10b981', emissiveIntensity: 0.75, metalness: 0.2, roughness: 0.35,
    transparent: true, opacity: 0.58, depthWrite: false
  });
}

export function applyGhostMaterial(root, material) {
  root.traverse((obj) => {
    if (obj.isMesh) {
      obj.material = material;
      obj.castShadow = false;
      obj.receiveShadow = false;
    }
  });
  return root;
}
