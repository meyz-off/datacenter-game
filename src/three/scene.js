// Gestionnaire de la scène 3D : rendu, caméra orbitale libre, construction avec
// aperçu, sélection, câblage, murs en coupe, qualité graphique et animations.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CSS2DRenderer } from 'three/addons/renderers/CSS2DRenderer.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { CATALOG_BY_ID, ROOM_TYPES, GRID, getCatalogItem } from '../game/catalog.js';
import { canPlaceEquipment, normRot, rotatedFootprint, isEqOperational } from '../game/state.js';
import {
  buildEquipmentModel, equipmentPose, applyGhostMaterial, makeGhostMaterial, portWorldPositionFromState
} from './models.js';
import {
  UNIT_BOX, buildGround, buildSiteSlab, computeSiteBounds, buildRoomVisual, updateRoomLabel,
  clearGroup, buildCablesVisual, buildPortMarkersVisual, disposeObjectTree
} from './world.js';

const LED_RED = new THREE.Color('#ef4444');
const LED_AMBER = new THREE.Color('#f59e0b');
const LED_ORANGE = new THREE.Color('#fb923c');
const TMP_V1 = new THREE.Vector3();
const TMP_V2 = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

export class SceneManager {
  constructor(container, handlers = {}) {
    this.container = container;
    this.handlers = handlers;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#050912');
    this.scene.fog = new THREE.Fog('#050912', 40, 110);

    const w = Math.max(1, container.clientWidth), h = Math.max(1, container.clientHeight);
    this.camera = new THREE.PerspectiveCamera(46, w / h, 0.1, 260);
    this.camera.position.set(6.5, 13.5, 11.5);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance', alpha: false });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    this.renderer.setSize(w, h, false);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.domElement.id = 'scene-canvas';
    this.renderer.domElement.setAttribute('aria-label', 'Vue 3D du datacenter');
    container.appendChild(this.renderer.domElement);

    this.labelRenderer = new CSS2DRenderer();
    this.labelRenderer.setSize(w, h);
    this.labelRenderer.domElement.className = 'label-layer';
    this.labelRenderer.domElement.style.pointerEvents = 'none';
    container.appendChild(this.labelRenderer.domElement);

    // Contrôles orbitaux : rotation 360°, zoom, panoramique.
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.085;
    this.controls.target.set(0, 0.9, 0);
    this.controls.minDistance = 1.6;
    this.controls.maxDistance = 58;
    this.controls.minPolarAngle = 0.04;
    this.controls.maxPolarAngle = Math.PI * 0.492;
    this.controls.screenSpacePanning = true;
    this.controls.panSpeed = 0.95;
    this.controls.rotateSpeed = 0.72;
    this.controls.zoomSpeed = 0.9;
    this.controls.mouseButtons = { LEFT: THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.PAN };
    this.controls.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN };
    this.controls.update();

    this._setupLights();
    this._setupEnvironment();

    // Racines de scène.
    this.ground = buildGround();
    this.scene.add(this.ground.group);
    this.slabGroup = new THREE.Group();
    this.roomsGroup = new THREE.Group();
    this.equipmentGroup = new THREE.Group();
    this.cablesGroup = new THREE.Group();
    this.overlayGroup = new THREE.Group();
    this.ghostGroup = new THREE.Group();
    this.markersGroup = new THREE.Group();
    this.scene.add(this.slabGroup, this.roomsGroup, this.equipmentGroup, this.cablesGroup, this.overlayGroup, this.ghostGroup, this.markersGroup);

    this.roomCtrls = new Map();
    this.equipmentRoots = new Map();
    this.equipmentRuntime = [];
    this.runtimeLeds = [];
    this.selectionHelper = null;
    this.selectedId = null;
    this.placement = null;
    this._placementSig = '';
    this.lastState = null;
    this.lastMetrics = null;
    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2(-9, -9);
    this.hoverEqId = null;
    this.portPick = null;
    this.hoverPort = null;
    this.keys = new Set();
    this.camTween = null;
    this._down = null;
    this._activePointers = new Set();
    this._multiTouch = false;
    this._lastHoverAt = 0;
    this.quality = 'high';
    this.elapsed = 0;
    this._lastFrameTime = 0;
    this._running = false;

    this._bindEvents();
    this._resizeObserver = new ResizeObserver(() => this.onResize());
    this._resizeObserver.observe(container);
    this.onResize();
  }

  // ------------------------------------------------------------ Initialisation
  _setupLights() {
    this.hemiLight = new THREE.HemisphereLight('#b9d5ff', '#0b1220', 1.05);
    this.scene.add(this.hemiLight);
    this.keyLight = new THREE.DirectionalLight('#fff2df', 2.55);
    this.keyLight.position.set(14, 22, 10);
    this.keyLight.castShadow = true;
    this.keyLight.shadow.mapSize.set(2048, 2048);
    this.keyLight.shadow.camera.near = 0.5;
    this.keyLight.shadow.camera.far = 85;
    this.keyLight.shadow.bias = -0.00035;
    this.keyLight.shadow.normalBias = 0.03;
    this.scene.add(this.keyLight);
    this.scene.add(this.keyLight.target);
    this.fillLight = new THREE.DirectionalLight('#3b82f6', 0.55);
    this.fillLight.position.set(-12, 8, -10);
    this.scene.add(this.fillLight);
    this.rimLight = new THREE.DirectionalLight('#93c5fd', 0.38);
    this.rimLight.position.set(0, 10, -16);
    this.scene.add(this.rimLight);
  }

  _setupEnvironment() {
    try {
      const pmrem = new THREE.PMREMGenerator(this.renderer);
      const envScene = new RoomEnvironment();
      this.envRT = pmrem.fromScene(envScene, 0.04);
      this.scene.environment = this.envRT.texture;
      this.scene.environmentIntensity = 0.62;
      pmrem.dispose();
    } catch (err) {
      console.warn('Environnement PBR indisponible', err);
    }
  }

  _updateKeyLightBounds(state) {
    const b = computeSiteBounds(state);
    const r = Math.max(13, Math.max(b.spanX, b.spanZ) * 0.62 + 7);
    this.keyLight.target.position.set(b.cx, 0, b.cz);
    this.keyLight.position.set(b.cx + r * 0.55, 18 + r * 0.35, b.cz + r * 0.42);
    const cam = this.keyLight.shadow.camera;
    cam.left = -r; cam.right = r; cam.top = r; cam.bottom = -r;
    cam.near = 0.5; cam.far = 40 + r * 2.4;
    cam.updateProjectionMatrix();
    this.keyLight.target.updateMatrixWorld();
  }

  // -------------------------------------------------------- Construction scène
  renderAll(state, opts = {}) {
    this.lastState = state;
    // Dalle et environnement du site.
    clearGroup(this.slabGroup);
    const slab = buildSiteSlab(state);
    this.slabGroup.add(slab.group);
    this._updateKeyLightBounds(state);
    // Salles.
    clearGroup(this.roomsGroup);
    this.roomCtrls.clear();
    state.rooms.forEach((room, i) => {
      const ctrl = buildRoomVisual(state, room, i);
      ctrl.group.userData.roomId = room.id;
      this.roomsGroup.add(ctrl.group);
      this.roomCtrls.set(room.id, ctrl);
    });
    // Équipements.
    clearGroup(this.equipmentGroup);
    this.equipmentRoots.clear();
    this.equipmentRuntime = [];
    this.runtimeLeds = [];
    for (const eq of state.equipment) {
      const c = CATALOG_BY_ID[eq.catalogId];
      if (!c) continue;
      const pose = equipmentPose(state, eq);
      if (!pose) continue;
      let root;
      try { root = buildEquipmentModel(c); }
      catch (err) { console.error('Modèle 3D en erreur', eq.catalogId, err); continue; }
      root.position.set(pose.x, pose.y, pose.z);
      root.rotation.y = (pose.rot * Math.PI) / 180;
      root.userData.eqId = eq.id;
      this.equipmentGroup.add(root);
      this.equipmentRoots.set(eq.id, root);
      const leds = [], fans = [];
      root.traverse((o) => {
        if (o.userData.leds) leds.push(...o.userData.leds);
        if (o.userData.fans) fans.push(...o.userData.fans);
      });
      leds.forEach((l, i) => {
        const base = l.mat.userData.baseColor || new THREE.Color('#22c55e');
        l.base = base.clone();
        l.baseIntensity = l.mat.userData.baseIntensity || 2.1;
        l.phase = (i * 1.73 + (eq.id.charCodeAt(eq.id.length - 1) || 1)) % 6.28;
        l.on = true; l.blink = false; l.color = l.base; l.intensity = l.baseIntensity;
      });
      fans.forEach((f, i) => { f.cur = 0; f.phase = i * 0.7; f.baseSpeed = f.speed || 8; });
      const rec = { eqId: eq.id, root, leds, fans };
      root.userData.runtime = rec;
      this.equipmentRuntime.push(rec);
      this.runtimeLeds.push(...leds);
    }
    // Câbles physiques.
    clearGroup(this.cablesGroup);
    this.cablesGroup.add(buildCablesVisual(state));
    // Repères et sélection.
    clearGroup(this.markersGroup);
    this.setSelected(opts.selectedId || null);
    if (state.settings) this.setLabelsVisible(state.settings.labels !== false);
    if (state.settings) this.ground.grid.visible = state.settings.grid !== false;
    this.setQuality(state.settings?.quality || this.quality);
    if (this.placement) this.refreshPlacement(state);
  }

  setLabelsVisible(visible) {
    this.labelRenderer.domElement.style.display = visible ? '' : 'none';
  }

  setQuality(q) {
    this.quality = ['low', 'medium', 'high', 'ultra'].includes(q) ? q : 'high';
    const cfg = {
      low: { dpr: 1, shadows: false, size: 512, env: 0.35, hemi: 1.3, fan: 0.55, points: false },
      medium: { dpr: 1.25, shadows: true, size: 1024, env: 0.5, hemi: 1.15, fan: 0.8, points: true },
      high: { dpr: 1.75, shadows: true, size: 2048, env: 0.62, hemi: 1.05, fan: 1, points: true },
      ultra: { dpr: 2.2, shadows: true, size: 4096, env: 0.7, hemi: 1.0, fan: 1.15, points: true }
    }[this.quality];
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, cfg.dpr));
    this.renderer.shadowMap.enabled = cfg.shadows;
    this.keyLight.castShadow = cfg.shadows;
    if (cfg.shadows && this.keyLight.shadow.mapSize.x !== cfg.size) {
      this.keyLight.shadow.mapSize.set(cfg.size, cfg.size);
      if (this.keyLight.shadow.map) { this.keyLight.shadow.map.dispose(); this.keyLight.shadow.map = null; }
    }
    this.scene.environmentIntensity = cfg.env;
    this.hemiLight.intensity = cfg.hemi;
    this.fanDetail = cfg.fan;
    for (const ctrl of this.roomCtrls.values()) if (ctrl.light) ctrl.light.visible = cfg.points;
    this.keyLight.shadow.needsUpdate = true;
    this.onResize();
  }

  setSelected(eqId) {
    if (this.selectionHelper) {
      this.overlayGroup.remove(this.selectionHelper);
      disposeObjectTree(this.selectionHelper);
      this.selectionHelper = null;
    }
    this.selectedId = eqId || null;
    if (!eqId) return;
    const root = this.equipmentRoots.get(eqId);
    if (!root) return;
    const box = new THREE.Box3().setFromObject(root);
    box.expandByScalar(0.025);
    const helper = new THREE.Box3Helper(box, 0x38bdf8);
    helper.material.depthTest = false;
    helper.material.transparent = true;
    helper.material.opacity = 0.95;
    helper.material.userData.disposeMaterial = true;
    helper.renderOrder = 6;
    this.overlayGroup.add(helper);
    this.selectionHelper = helper;
  }

  focusEquipment(state, eqId) {
    const eq = state.equipment.find((e) => e.id === eqId);
    if (!eq) return;
    const c = CATALOG_BY_ID[eq.catalogId];
    const pose = equipmentPose(state, eq);
    if (!c || !pose) return;
    const isRack = c.kind === 'rack';
    const dist = isRack ? 4.8 : clamp(Math.max(c.w, c.d, c.h) * 2.7 + 1.3, 2.3, 6.0);
    const rad = ((pose.rot || 0) * Math.PI) / 180;
    const fx = Math.sin(rad), fz = Math.cos(rad);
    const target = new THREE.Vector3(pose.x, Math.max(0.45, Math.min(1.6, pose.y)), pose.z);
    const pos = new THREE.Vector3(
      pose.x + fx * dist + fx * 0.3,
      target.y + (isRack ? 1.1 : clamp(dist * 0.36, 0.7, 2.0)) + (isRack ? 0.7 : 0),
      pose.z + fz * dist + fz * 0.3 + 0.15
    );
    // Pour un équipement monté, viser le centre de la baie.
    if (eq.rackId) {
      const rack = state.equipment.find((e) => e.id === eq.rackId);
      if (rack) { target.set(rack.x, 1.1, rack.z); }
    }
    this._animateCamera(pos, target, 0.7);
  }

  resetView(state) {
    const b = computeSiteBounds(state);
    const r = Math.max(b.spanX, b.spanZ, 8);
    const pos = new THREE.Vector3(b.cx + r * 0.44, 6.6 + r * 0.66, b.cz + r * 0.86);
    this._animateCamera(pos, new THREE.Vector3(b.cx, 0.85, b.cz), 0.65);
  }

  topView(state) {
    const b = computeSiteBounds(state);
    const r = Math.max(b.spanX, b.spanZ, 8);
    this._animateCamera(new THREE.Vector3(b.cx, 7 + r * 1.62, b.cz + 0.02), new THREE.Vector3(b.cx, 0, b.cz), 0.65);
  }

  _animateCamera(pos, target, dur = 0.65) {
    this.camTween = {
      p0: this.camera.position.clone(), p1: pos.clone(),
      t0: this.controls.target.clone(), t1: target.clone(),
      t: 0, dur
    };
    this.controls.enabled = false;
    this.renderer.domElement.style.cursor = '';
  }

  _cancelTween() {
    if (this.camTween) {
      this.camTween = null;
      this.controls.enabled = !this.placement;
    }
  }

  // ------------------------------------------------------ Aperçu de placement
  startPlacement(state, catalogId) {
    const c = getCatalogItem(catalogId);
    if (!c) return { ok: false, reason: 'Équipement inconnu' };
    this.cancelPlacement(true);
    this.lastState = state;
    this._cancelTween();
    const ghostMat = makeGhostMaterial();
    ghostMat.userData.ownMaterial = true;
    const ghost = buildEquipmentModel(c);
    applyGhostMaterial(ghost, ghostMat);
    this.ghostGroup.add(ghost);
    let footprint = null;
    if (c.mount !== 'rack') {
      const fpMat = new THREE.MeshBasicMaterial({ color: '#34d399', transparent: true, opacity: 0.25, depthWrite: false, side: THREE.DoubleSide });
      fpMat.userData.disposeMaterial = true;
      footprint = new THREE.Mesh(UNIT_BOX, fpMat);
      footprint.scale.set(c.w, 0.01, c.d);
      footprint.position.y = 0.012;
      this.ghostGroup.add(footprint);
    }
    this.placement = {
      catalog: c, catalogId: c.id, rot: 0, ghost, ghostMat, footprint,
      lastPoint: null, valid: false, result: null, candidate: null,
      reason: 'Déplacez le pointeur sur le sol', targetRackId: null, slotU: null
    };
    this.controls.enabled = false;
    this.renderer.domElement.style.cursor = 'crosshair';
    this.setSelected(null);
    this._setHover(null);
    // Point de départ : projection de la cible caméra dans une salle.
    const t = this.controls.target;
    let initRoom = state.rooms.find((r) => Math.abs(t.x - r.x) <= r.w / 2 && Math.abs(t.z - r.z) <= r.d / 2) || state.rooms[0];
    if (initRoom) {
      const x = clamp(t.x, initRoom.x - initRoom.w / 2 + 0.8, initRoom.x + initRoom.w / 2 - 0.8);
      const z = clamp(t.z, initRoom.z - initRoom.d / 2 + 0.8, initRoom.z + initRoom.d / 2 - 0.8);
      this.placement.lastPoint = new THREE.Vector3(x, 0, z);
    }
    this._evaluatePlacement();
    this._notifyPlacement(true);
    return { ok: true, placement: this.getPlacementPayload() };
  }

  _evaluatePlacement() {
    const pl = this.placement;
    const state = this.lastState;
    if (!pl || !state) return;
    const c = pl.catalog;
    let valid = false, reason = '', result = null;
    pl.targetRackId = null; pl.slotU = null;
    if (!pl.lastPoint) {
      pl.ghost.visible = false;
      if (pl.footprint) pl.footprint.visible = false;
      reason = 'Déplacez le pointeur dans la scène';
    } else if (c.mount === 'rack') {
      let best = null, bestD = Infinity;
      for (const eq of state.equipment) {
        const rc = CATALOG_BY_ID[eq.catalogId];
        if (!rc || rc.kind !== 'rack' || eq.status === 'failed') continue;
        const d = (eq.x - pl.lastPoint.x) ** 2 + (eq.z - pl.lastPoint.z) ** 2;
        if (d < bestD) { bestD = d; best = eq; }
      }
      if (!best) {
        pl.ghost.visible = false;
        if (pl.footprint) pl.footprint.visible = false;
        reason = 'Aucune baie 19" : construisez d’abord une baie dans la Boutique.';
      } else {
        const res = canPlaceEquipment(state, { catalogId: c.id, rackId: best.id });
        const slot = res.ok ? res.slotU : 1;
        const pose = equipmentPose(state, { catalogId: c.id, rackId: best.id, slotU: slot, rot: best.rot });
        if (pose) {
          pl.ghost.visible = true;
          pl.ghost.position.set(pose.x, pose.y, pose.z);
          pl.ghost.rotation.set(0, (pose.rot * Math.PI) / 180, 0);
        } else pl.ghost.visible = false;
        if (pl.footprint) pl.footprint.visible = false;
        valid = !!res.ok;
        reason = res.reason || '';
        result = res;
        pl.targetRackId = best.id;
        pl.slotU = res.ok ? res.slotU : null;
        if (valid) reason = `Baie ${best.x.toFixed(1)} ; ${best.z.toFixed(1)} — emplacement U${res.slotU}`;
      }
    } else {
      const cell = GRID.cell || 0.5;
      const x = Math.round(pl.lastPoint.x / cell) * cell;
      const z = Math.round(pl.lastPoint.z / cell) * cell;
      let room = state.rooms.find((r) => Math.abs(x - r.x) <= r.w / 2 && Math.abs(z - r.z) <= r.d / 2);
      if (!room) {
        let bestD = Infinity;
        for (const r of state.rooms) {
          const dx = Math.max(0, Math.abs(x - r.x) - r.w / 2);
          const dz = Math.max(0, Math.abs(z - r.z) - r.d / 2);
          const d = dx * dx + dz * dz;
          if (d < bestD) { bestD = d; room = r; }
        }
      }
      if (!room) {
        pl.ghost.visible = false;
        if (pl.footprint) pl.footprint.visible = false;
        reason = 'Aucune salle disponible';
      } else {
        const res = canPlaceEquipment(state, { catalogId: c.id, roomId: room.id, x, z, rot: pl.rot });
        pl.ghost.visible = true;
        pl.ghost.position.set(x, c.h / 2 + 0.005, z);
        pl.ghost.rotation.set(0, (pl.rot * Math.PI) / 180, 0);
        const fp = rotatedFootprint(c.w, c.d, pl.rot);
        if (pl.footprint) {
          pl.footprint.visible = true;
          pl.footprint.scale.set(fp.w + 0.06, 0.01, fp.d + 0.06);
          pl.footprint.position.set(x, 0.014, z);
        }
        valid = !!res.ok;
        reason = res.reason || '';
        result = res;
        pl.candidate = { ...res, x, z, roomId: room.id };
        if (valid) reason = `${room.name} — x ${x.toFixed(1)} · z ${z.toFixed(1)}`;
      }
    }
    pl.valid = valid;
    pl.result = valid ? result : null;
    pl.reason = reason || (valid ? 'Emplacement valide' : 'Placement impossible');
    const tint = valid ? '#34d399' : '#fb7185';
    pl.ghostMat.color.set(tint);
    pl.ghostMat.emissive.set(tint);
    pl.ghostMat.opacity = valid ? 0.6 : 0.42;
    if (pl.footprint) pl.footprint.material.color.set(tint);
  }

  _notifyPlacement(force = false) {
    if (!this.placement) {
      if (force) this.handlers.onPlacementChange?.(null);
      return;
    }
    const payload = this.getPlacementPayload();
    const sig = JSON.stringify(payload);
    if (force || sig !== this._placementSig) {
      this._placementSig = sig;
      this.handlers.onPlacementChange?.(payload);
    }
  }

  getPlacementPayload() {
    const pl = this.placement;
    if (!pl) return null;
    return {
      catalogId: pl.catalogId, name: pl.catalog.name, mount: pl.catalog.mount, cost: pl.catalog.price,
      valid: pl.valid, reason: pl.reason, rot: pl.rot, targetRackId: pl.targetRackId, slotU: pl.slotU
    };
  }

  refreshPlacement(state) {
    if (!this.placement) return;
    this.lastState = state || this.lastState;
    this._evaluatePlacement();
    this._notifyPlacement(false);
  }

  rotateGhost() {
    const pl = this.placement;
    if (!pl) return { ok: false, reason: 'Aucun placement en cours' };
    if (pl.catalog.mount === 'rack') return { ok: false, reason: 'L’orientation suit celle de la baie' };
    pl.rot = normRot(pl.rot + 90);
    this._evaluatePlacement();
    this._notifyPlacement(true);
    return { ok: true, rot: pl.rot };
  }

  confirmPlacement() {
    const pl = this.placement;
    if (!pl) return { ok: false, reason: 'Aucun placement en cours' };
    if (!pl.valid || !pl.result) return { ok: false, reason: pl.reason };
    const res = { ...pl.result, catalogId: pl.catalogId };
    if (pl.catalog.mount !== 'rack') res.rot = pl.rot;
    return res;
  }

  cancelPlacement(silent = false) {
    if (!this.placement) return;
    const pl = this.placement;
    this.placement = null;
    this._placementSig = '';
    clearGroup(this.ghostGroup);
    disposeObjectTree(pl.ghost);
    pl.ghostMat.dispose();
    this.controls.enabled = !this.camTween;
    this.renderer.domElement.style.cursor = '';
    if (!silent) this.handlers.onPlacementChange?.(null);
    if (this.lastState) this.refreshPlacement(this.lastState);
  }

  // ----------------------------------------------------------- Repères de ports
  showPortMarkers(state, eqId, usedPortIds = new Set(), highlightPortId = null) {
    clearGroup(this.markersGroup);
    const visual = buildPortMarkersVisual(state, eqId, usedPortIds, highlightPortId);
    this.markersGroup.add(visual);
  }

  clearPortMarkers() {
    clearGroup(this.markersGroup);
    this.portPick = null;
    this.hoverPort = null;
    this.renderer.domElement.style.cursor = this.placement ? 'crosshair' : '';
  }

  /** Active le clic sur les ports d'un équipement (câblage). */
  setPortPick(state, eqId) {
    this.portPick = eqId ? { state, eqId } : null;
    this.hoverPort = null;
    this.renderer.domElement.style.cursor = eqId ? 'default' : '';
  }

  /** Port le plus proche du pointeur (en pixels écran), ou null. */
  findPortNearPointer(clientX, clientY, pointerType = 'mouse') {
    if (!this.portPick) return null;
    const { state, eqId } = this.portPick;
    const eq = state.equipment.find((e) => e.id === eqId);
    const c = eq ? CATALOG_BY_ID[eq.catalogId] : null;
    if (!c) return null;
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    const px = clientX - rect.left, py = clientY - rect.top;
    const maxR = pointerType === 'mouse' ? 22 : 36;
    this.camera.updateMatrixWorld();
    let best = null, bestD = maxR;
    for (const port of c.ports || []) {
      const pos = portWorldPositionFromState(state, eq, port.id);
      if (!pos) continue;
      pos.project(this.camera);
      if (pos.z < -1 || pos.z > 1) continue;
      const sx = (pos.x * 0.5 + 0.5) * rect.width;
      const sy = (-pos.y * 0.5 + 0.5) * rect.height;
      const d = Math.hypot(sx - px, sy - py);
      if (d < bestD) { bestD = d; best = port.id; }
    }
    return best;
  }

  // ------------------------------------------------------- Mise à jour dynamique
  updateDynamic(state, metrics) {
    this.lastState = state;
    this.lastMetrics = metrics;
    if (!metrics) return;
    const eqMap = new Map(state.equipment.map((e) => [e.id, e]));
    if (state.settings) {
      this.setLabelsVisible(state.settings.labels !== false);
      this.ground.grid.visible = state.settings.grid !== false;
    }
    for (const [roomId, ctrl] of this.roomCtrls) {
      const room = state.rooms.find((r) => r.id === roomId);
      if (room) updateRoomLabel(ctrl, room, metrics.rooms[roomId]);
    }
    for (const rec of this.equipmentRuntime) {
      const eq = eqMap.get(rec.eqId);
      const em = metrics.equipment[rec.eqId];
      const c = eq ? CATALOG_BY_ID[eq.catalogId] : null;
      if (!eq || !c) continue;
      const failed = eq.status === 'failed' || (eq.durability ?? 100) <= 0;
      const powered = !failed && eq.on !== false && !!em?.operational;
      const hot = em && em.tempC > 38;
      const overloaded = em && em.rackFactor < 0.999;
      for (const led of rec.leds) {
        const role = led.role || 'power';
        let on = powered, color = led.base, intensity = led.baseIntensity, blink = false;
        if (failed) {
          on = role === 'fault';
          color = LED_RED; intensity = 2.6; blink = on;
        } else if (!powered) {
          on = false;
        } else {
          if (role === 'fault') {
            on = overloaded || hot;
            if (on) { color = LED_AMBER; intensity = 2.4; blink = true; }
          } else if (role === 'temp' && hot) {
            color = LED_ORANGE; intensity = 2.3; blink = true;
          } else if (role === 'activity' || role === 'link' || role === 'drive' || role === 'wan') {
            blink = true;
          } else if (role === 'battery') {
            blink = (em?.loadFactor ?? 1) > 0.7;
          }
        }
        led.on = on; led.blink = blink; led.color = color; led.intensity = intensity;
        led.mat.color.set('#080c12');
        led.mat.emissive.copy(color);
        led.mat.emissiveIntensity = on ? intensity : 0.035;
      }
      for (const fan of rec.fans) {
        fan.active = powered;
      }
    }
    if (this.placement) this.refreshPlacement(state);
  }

  // ------------------------------------------------------------ Boucle de rendu
  start() {
    if (this._running) return;
    this._running = true;
    this._lastFrameTime = performance.now();
    const loop = () => {
      if (!this._running) return;
      this._raf = requestAnimationFrame(loop);
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0, (now - this._lastFrameTime) / 1000));
      this._lastFrameTime = now;
      this.elapsed += dt;
      this._frame(dt);
    };
    this._raf = requestAnimationFrame(loop);
  }

  stop() {
    this._running = false;
    if (this._raf) cancelAnimationFrame(this._raf);
  }

  _frame(dt) {
    if (this.camTween) {
      this._updateCameraTween(dt);
    } else {
      if (this.keys.size && !this.placement) this._updateKeys(dt);
      this.controls.update();
    }
    this._updateWallCutaway(dt);
    this._updateFansAndLeds(dt);
    this.renderer.render(this.scene, this.camera);
    this.labelRenderer.render(this.scene, this.camera);
  }

  _updateCameraTween(dt) {
    const tw = this.camTween;
    if (!tw) return;
    tw.t = Math.min(1, tw.t + dt / Math.max(0.05, tw.dur));
    const e = tw.t * tw.t * (3 - 2 * tw.t);
    this.camera.position.lerpVectors(tw.p0, tw.p1, e);
    this.controls.target.lerpVectors(tw.t0, tw.t1, e);
    this.camera.lookAt(this.controls.target);
    if (tw.t >= 1) {
      this.camTween = null;
      this.controls.enabled = !this.placement;
      this.controls.update();
    }
  }

  _updateWallCutaway(dt) {
    if (!this.roomCtrls.size) return;
    const cam = this.camera.position;
    for (const ctrl of this.roomCtrls.values()) {
      const room = ctrl.room;
      TMP_V1.set(cam.x - room.x, 0, cam.z - room.z);
      const len = TMP_V1.length();
      if (len > 0.001) TMP_V1.multiplyScalar(1 / len);
      for (const wall of ctrl.walls) {
        const facing = wall.normal.dot(TMP_V1);
        // Abaisse les murs situés entre la caméra et l'intérieur de la salle.
        const near = len < Math.max(room.w, room.d) * 1.25;
        const target = facing > 0.22 && near ? 0.075 : 1;
        const cur = wall.group.scale.y;
        wall.group.scale.y = cur + (target - cur) * Math.min(1, dt * 9);
      }
    }
  }

  _updateFansAndLeds(dt) {
    if (!this.equipmentRuntime.length) return;
    const detail = this.fanDetail ?? 1;
    for (const rec of this.equipmentRuntime) {
      for (const fan of rec.fans) {
        const target = fan.active ? fan.baseSpeed * detail : 0;
        fan.cur += (target - fan.cur) * Math.min(1, dt * 4);
        if (Math.abs(fan.cur) > 0.01) fan.obj.rotation[fan.axis] -= fan.cur * dt;
      }
    }
    const t = this.elapsed;
    for (const led of this.runtimeLeds) {
      if (!led.on || !led.blink) continue;
      const wave = 0.5 + 0.5 * Math.sin(t * 6.5 + (led.phase || 0));
      led.mat.emissiveIntensity = led.intensity * (0.32 + 0.68 * wave);
    }
  }

  // ------------------------------------------------------- Déplacement clavier
  _isTyping() {
    const el = document.activeElement;
    if (!el) return false;
    const tag = el.tagName;
    return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable;
  }

  _bindKeys() {
    this._onKeyDown = (e) => {
      if (this._isTyping()) return;
      const code = e.code;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code)) e.preventDefault();
      this.keys.add(code);
      if (this.camTween) this._cancelTween();
    };
    this._onKeyUp = (e) => { this.keys.delete(e.code); };
    this._onBlur = () => { this.keys.clear(); };
    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    window.addEventListener('blur', this._onBlur);
  }

  _updateKeys(dt) {
    if (this._isTyping()) return;
    const k = this.keys;
    const fwd = ((k.has('KeyW') || k.has('KeyZ') || k.has('ArrowUp')) ? 1 : 0) - ((k.has('KeyS') || k.has('ArrowDown')) ? 1 : 0);
    const strafe = ((k.has('KeyD') || k.has('ArrowRight')) ? 1 : 0) - ((k.has('KeyA') || k.has('KeyQ') || k.has('ArrowLeft')) ? 1 : 0);
    const rotDir = (k.has('KeyE') ? 1 : 0) - (k.has('KeyC') ? 1 : 0);
    if (!fwd && !strafe && !rotDir) return;
    const target = this.controls.target;
    const dist = this.camera.position.distanceTo(target);
    const speed = clamp(3.5 + dist * 0.5, 4, 17) * dt;
    if (fwd || strafe) {
      TMP_V1.subVectors(target, this.camera.position); TMP_V1.y = 0;
      if (TMP_V1.lengthSq() < 1e-6) TMP_V1.set(0, 0, -1);
      TMP_V1.normalize();
      TMP_V2.copy(TMP_V1).cross(UP).normalize(); // droite
      const move = new THREE.Vector3().addScaledVector(TMP_V1, fwd).addScaledVector(TMP_V2, strafe);
      if (move.lengthSq() > 1) move.normalize();
      move.multiplyScalar(speed);
      this.camera.position.add(move);
      target.add(move);
      // Garde la cible dans une zone raisonnable autour du site.
      target.x = clamp(target.x, -65, 65);
      target.z = clamp(target.z, -65, 65);
    }
    if (rotDir) {
      const angle = rotDir * 1.35 * dt;
      const off = TMP_V1.copy(this.camera.position).sub(target);
      off.applyAxisAngle(UP, angle);
      this.camera.position.copy(target).add(off);
    }
    this.camera.lookAt(target);
  }

  // ------------------------------------------------------------- Événements UI
  _setPointer(e) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  }

  _floorPointFromPointer() {
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const ray = this.raycaster.ray;
    if (Math.abs(ray.direction.y) < 1e-4) return null;
    const t = (0.02 - ray.origin.y) / ray.direction.y;
    if (t <= 0 || !isFinite(t)) return null;
    return ray.origin.clone().addScaledVector(ray.direction, t);
  }

  _raycastEquipment() {
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.equipmentGroup.children, true);
    for (const hit of hits) {
      let o = hit.object;
      while (o && !o.userData.eqId) o = o.parent;
      if (o && o.userData.eqId) {
        return { eqId: o.userData.eqId, point: hit.point.clone(), distance: hit.distance };
      }
    }
    return null;
  }

  _setHover(eqId, e) {
    const prev = this.hoverEqId;
    if (prev !== eqId) {
      this.hoverEqId = eqId;
      this.renderer.domElement.style.cursor = this.placement ? 'crosshair' : (eqId ? 'pointer' : '');
      this.handlers.onHover?.(eqId, e?.clientX ?? 0, e?.clientY ?? 0);
    } else if (eqId && e) {
      this.handlers.onHoverMove?.(e.clientX, e.clientY);
    }
  }

  _updatePlacementFromEvent(e) {
    if (!this.placement) return;
    this._setPointer(e);
    const pt = this._floorPointFromPointer();
    if (pt) {
      this.placement.lastPoint = pt;
      this._evaluatePlacement();
      this._notifyPlacement(false);
    }
  }

  _onPointerDown(e) {
    this._cancelTween();
    this._activePointers.add(e.pointerId);
    if (this._activePointers.size > 1) this._multiTouch = true;
    this._down = { x: e.clientX, y: e.clientY, button: e.button, pointerId: e.pointerId };
    if (e.button === 0) {
      this._setPointer(e);
      if (this.placement) this._updatePlacementFromEvent(e);
    }
  }

  _onPointerMove(e) {
    if (this.placement) {
      if (this._activePointers.size === 0 || (this._down && e.buttons !== 0) || e.pointerType !== 'mouse' || true) {
        this._updatePlacementFromEvent(e);
      }
      return;
    }
    if (this._activePointers.size > 1) return; // geste tactile multipoint
    const now = performance.now();
    if (now - this._lastHoverAt < 45) return;
    this._lastHoverAt = now;
    if (this.portPick && !this._down) {
      const portId = this.findPortNearPointer(e.clientX, e.clientY, e.pointerType);
      this.renderer.domElement.style.cursor = portId ? 'pointer' : 'default';
      if (portId !== this.hoverPort) {
        this.hoverPort = portId;
        this.handlers.onPortHover?.(portId);
      }
      return;
    }
    this._setPointer(e);
    if (this.camTween) { this._setHover(null, e); return; }
    const hit = this._raycastEquipment();
    this._setHover(hit ? hit.eqId : null, e);
  }

  _onPointerUp(e) {
    const d = this._down;
    this._activePointers.delete(e.pointerId);
    this._down = null;
    const wasMulti = this._multiTouch;
    if (this._activePointers.size === 0) this._multiTouch = false;
    if (!d || d.pointerId !== e.pointerId) return;
    if (wasMulti || this._multiTouch) return;
    const moved = Math.hypot(e.clientX - d.x, e.clientY - d.y);
    if (d.button !== 0 || e.button !== 0 || moved > 7) return;
    this._setPointer(e);
    if (this.placement) {
      this._updatePlacementFromEvent(e);
      this.handlers.onClick?.({ eqId: null, placement: true, ndc: { x: this.pointer.x, y: this.pointer.y } });
      return;
    }
    if (this.portPick) {
      const portId = this.findPortNearPointer(e.clientX, e.clientY, e.pointerType);
      if (portId) {
        this.handlers.onPortClick?.({ eqId: this.portPick.eqId, portId, clientX: e.clientX, clientY: e.clientY });
        return;
      }
    }
    const hit = this._raycastEquipment();
    this.handlers.onClick?.({ eqId: hit?.eqId || null, hit, ndc: { x: this.pointer.x, y: this.pointer.y } });
  }

  _onPointerCancel(e) {
    this._activePointers.delete(e.pointerId);
    this._down = null;
    if (this._activePointers.size === 0) this._multiTouch = false;
  }

  _onPointerLeave() {
    if (!this.placement) this._setHover(null);
  }

  _bindEvents() {
    const dom = this.renderer.domElement;
    this._handlers = {
      down: (e) => this._onPointerDown(e),
      move: (e) => this._onPointerMove(e),
      up: (e) => this._onPointerUp(e),
      cancel: (e) => this._onPointerCancel(e),
      leave: () => this._onPointerLeave(),
      contextmenu: (e) => e.preventDefault(),
      wheel: () => { if (this.camTween) this._cancelTween(); }
    };
    dom.addEventListener('pointerdown', this._handlers.down);
    dom.addEventListener('pointermove', this._handlers.move);
    dom.addEventListener('pointerup', this._handlers.up);
    dom.addEventListener('pointercancel', this._handlers.cancel);
    dom.addEventListener('pointerleave', this._handlers.leave);
    dom.addEventListener('contextmenu', this._handlers.contextmenu);
    dom.addEventListener('wheel', this._handlers.wheel, { passive: true });
    this._bindKeys();
  }

  onResize() {
    const w = Math.max(1, this.container.clientWidth), h = Math.max(1, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
    this.labelRenderer.setSize(w, h);
  }
}
