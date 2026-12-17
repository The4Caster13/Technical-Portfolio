// One puzzle level: builds the 3D jigsaw, owns the camera, handles picking and
// the lift / tilt / zoom choreography. Rendering is done by the caller:
//   renderer.render(view.scene, view.camera)
import * as THREE from 'three';
import { Emitter } from '../core/emitter.js';
import { Tweener, ease, lerp } from '../core/tween.js';
import { computeGrid, buildLayout } from './jigsaw.js';
import { coverUvRect, extendPastEdges } from './photo.js';
import { createPieceMesh, createRingMesh } from './pieceMesh.js';

const FOV = 35;
const PUZZLE_HEIGHT = 10;          // world units; width = PUZZLE_HEIGHT * aspect
const HOVER_LIFT = 0.06;           // x the smaller side of a piece
const HOVER_MS = 150;
const BOUNCE_LIFT = 0.15;          // inert pieces: tiny bounce height
const BOUNCE_MS = 300;
const DIVE_MS = 700;
const DIVE_VIEW = 0.55;            // part of a piece's smaller side still visible after diveIn()
const AMBIENT_INTENSITY = 0.75;
const KEY_INTENSITY = 1.4;
const KEY_POSITION = [-3, -8, 10]; // key light from the front (-y), so front sides read well
const REDUCED_MOTION_SCALE = 0.3;
const MAX_FRAME_DT = 0.1;          // seconds; avoids jumps after a hidden tab
// The ring of fixed pieces past the grid's edges, in cells: enough that the camera never sees where it ends
const RING_MIN = 1;                // past every edge, at least
const RING_SPARE = 1;              // past the furthest point the camera can show
const RING_MAX = 10;               // cap, for tilt settings steep enough to see the horizon
const REACH_STEPS = [0, 0.25, 0.5, 0.75, 1]; // points sampled along each camera move, rest -> raised

const SETTINGS_DEFAULTS = {
  grid: 'auto',
  minPieces: 10,
  maxPieces: 15,
  thickness: 0.24,
  lift: 0.8,
  tabSize: 1,
  seed: 7,
  tiltDeg: 36,
  zoom: 1.6,
  liftMs: 450,
  cameraMs: 800,
};

const THEME_DEFAULTS = {
  sideColor: '#efe9df',
  sideInk: '#17171a',
  slotColor: '#08080a',
};

const degToRad = THREE.MathUtils.degToRad;

export class PuzzleView extends Emitter {
  constructor({
    renderer = null,
    texture = null,
    imageSize = null,
    items = [],
    settings = {},
    theme = {},
    pieceCount = null,
    width = 1,
    height = 1,
  } = {}) {
    super();
    this.renderer = renderer;
    this.texture = texture;
    this.items = Array.isArray(items) ? items : [];
    this.settings = { ...SETTINGS_DEFAULTS, ...settings };
    this.theme = { ...THEME_DEFAULTS, ...theme };
    this.pieceCount = Number.isInteger(pieceCount) && pieceCount > 0 ? pieceCount : null;
    this.imageSize = {
      width: imageSize?.width || texture?.image?.width || 1,
      height: imageSize?.height || texture?.image?.height || 1,
    };
    this.raisedIndex = -1;
    this.layout = null;

    this._width = width > 0 ? width : 1;
    this._height = height > 0 ? height : 1;
    this._aspect = this._width / this._height;
    this._hoverIndex = -1;
    this._busy = false;          // true from diveIn() until reset()
    this._disposed = false;
    this._pieces = [];           // index -> { index, piece, group, item, inert, peek, bounds }
    this._pickables = [];
    this._tweens = new Tweener();
    this._pieceTweens = new Map();
    this._cameraMove = null;     // { handle, resolve }
    this._raycaster = new THREE.Raycaster();
    this._ndc = new THREE.Vector2();
    this._v = new THREE.Vector3();
    this._camPos = new THREE.Vector3();
    this._camTarget = new THREE.Vector3();
    this._setupMotionPreference();

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(FOV, this._aspect, 0.05, 500);
    this.camera.up.set(0, 1, 0);

    this._ambient = new THREE.AmbientLight(0xffffff, AMBIENT_INTENSITY);
    this._key = new THREE.DirectionalLight(0xffffff, KEY_INTENSITY);
    this._key.position.set(...KEY_POSITION);
    this._key.target.position.set(0, 0, 0);
    this.scene.add(this._ambient, this._key, this._key.target);

    if (texture) {
      const maxAniso = renderer?.capabilities?.getMaxAnisotropy?.() ?? 1;
      if (texture.anisotropy !== maxAniso) {
        texture.anisotropy = maxAniso;
        if (texture.image) texture.needsUpdate = true;
      }
    }
    this._topMaterial = extendPastEdges(new THREE.MeshBasicMaterial({ map: texture || null }));
    this._sideMaterial = new THREE.MeshStandardMaterial({
      color: new THREE.Color(this.theme.sideColor),
      roughness: 0.85,
      metalness: 0,
    });
    this._slotMaterial = new THREE.MeshBasicMaterial({ color: new THREE.Color(this.theme.slotColor) });

    this._root = new THREE.Group();
    this._root.name = 'puzzle';
    this.scene.add(this._root);

    this._build();
    this._snapCameraToRest();
  }

  // ---------------------------------------------------------------- public

  get grid() {
    return this.layout ? { cols: this.layout.cols, rows: this.layout.rows } : null;
  }

  get pieceTotal() {
    return this._pieces.length;
  }

  getItem(index) {
    return this._pieces[index]?.item ?? null;
  }

  update(dt) {
    if (this._disposed) return;
    const step = Math.min(Math.max(Number(dt) || 0, 0), MAX_FRAME_DT);
    this._tweens.update(step);
  }

  resize(width, height) {
    if (this._disposed || !(width > 0) || !(height > 0)) return;
    this._width = width;
    this._height = height;
    const aspect = width / height;
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
    // Same shape: the world framing does not depend on pixel size, nothing to rebuild.
    if (this.layout && Math.abs(aspect - this._aspect) < 1e-4) return;

    const wasRaised = this.raisedIndex;
    this._stopAll();
    this._teardown();
    this._aspect = aspect;
    this._build();
    this.raisedIndex = -1;
    this._hoverIndex = -1;
    this._busy = false;
    this._snapCameraToRest();
    if (wasRaised !== -1) this.emit('drop', wasRaised);
  }

  pick(clientX, clientY, rect) {
    if (this._disposed || !rect || !(rect.width > 0) || !(rect.height > 0)) return -1;
    if (!Number.isFinite(clientX) || !Number.isFinite(clientY)) return -1;
    const nx = ((clientX - rect.left) / rect.width) * 2 - 1;
    const ny = -(((clientY - rect.top) / rect.height) * 2 - 1);
    if (nx < -1 || nx > 1 || ny < -1 || ny > 1) return -1;
    this._ndc.set(nx, ny);
    this.scene.updateMatrixWorld();
    this._raycaster.setFromCamera(this._ndc, this.camera);
    const hits = this._raycaster.intersectObjects(this._pickables, false);
    for (const hit of hits) {
      if (hit.object.userData.ring) return -1; // the ring hides what's behind it and is never clickable
      const index = this._indexFromObject(hit.object);
      if (index !== -1) return index;
    }
    return -1;
  }

  click(clientX, clientY, rect) {
    if (this._busy || this._disposed) return;
    const index = this.pick(clientX, clientY, rect);
    if (index === -1) {
      this.drop();
      return;
    }
    const rec = this._pieces[index];
    if (!rec) return;
    if (rec.inert) {
      this._bounce(rec);
      return;
    }
    if (index === this.raisedIndex) {
      this.drop();
      return;
    }
    this.raise(index);
  }

  // Returns the hovered interactive piece (for a pointer cursor), or -1.
  hover(clientX, clientY, rect) {
    if (this._busy || this._disposed) return -1;
    const index = this.pick(clientX, clientY, rect);
    const rec = index === -1 ? null : this._pieces[index];
    const interactive = !!rec && !rec.inert;
    this._setHover(this.raisedIndex === -1 && interactive ? index : -1);
    return interactive ? index : -1;
  }

  raise(index) {
    if (this._busy || this._disposed) return;
    const rec = this._pieces[index];
    if (!rec) return;
    if (rec.inert) {
      this._bounce(rec);
      return;
    }
    if (this.raisedIndex === index) return;

    if (this.raisedIndex !== -1) this._lower(this._pieces[this.raisedIndex]);
    const hovered = this._hoverIndex;
    this._hoverIndex = -1;
    if (hovered !== -1 && hovered !== index) this._settle(this._pieces[hovered]);

    this.raisedIndex = index;
    if (!rec.peek) {
      rec.group.userData.setPeek?.(true);
      rec.peek = true;
    }
    this._animateZ(rec, this._liftH, this.settings.liftMs, ease.outCubic);
    this._moveCamera(this._raisedPose(rec.piece.center), this.settings.cameraMs, ease.inOutCubic).then((arrived) => {
      if (arrived && this.raisedIndex === index && !this._busy) this.emit('settle', index);
    });
    this.emit('raise', index, rec.item);
  }

  drop() {
    if (this._busy || this._disposed || this.raisedIndex === -1) return;
    this._lower(this._pieces[this.raisedIndex]);
    this._moveCamera(this._restPose(), this.settings.cameraMs, ease.inOutCubic);
  }

  // Bottom-centre just under the raised piece, in CSS px relative to the canvas.
  getRaisedAnchor() {
    if (this.raisedIndex === -1 || this._disposed) return null;
    const rec = this._pieces[this.raisedIndex];
    if (!rec) return null;
    const { minX, maxX, minY, maxY } = rec.bounds;
    const { x: cx, y: cy } = rec.piece.center;
    const z0 = rec.group.position.z;
    const z1 = z0 + this._depth;
    let sMinX = Infinity;
    let sMaxX = -Infinity;
    let sMaxY = -Infinity;
    for (const x of [minX, maxX]) {
      for (const y of [minY, maxY]) {
        for (const z of [z0, z1]) {
          this._v.set(cx + x, cy + y, z).project(this.camera);
          const px = ((this._v.x + 1) / 2) * this._width;
          const py = ((1 - this._v.y) / 2) * this._height;
          if (px < sMinX) sMinX = px;
          if (px > sMaxX) sMaxX = px;
          if (py > sMaxY) sMaxY = py;
        }
      }
    }
    if (!Number.isFinite(sMinX) || !Number.isFinite(sMaxX) || !Number.isFinite(sMaxY)) return null;
    return { x: (sMinX + sMaxX) / 2, y: sMaxY };
  }

  // Flies the camera into the raised piece. The view ignores input until reset().
  diveIn() {
    if (this._disposed || this.raisedIndex === -1) return Promise.resolve();
    const rec = this._pieces[this.raisedIndex];
    this._busy = true;
    this._setHover(-1);
    const { x, y } = rec.piece.center;
    const topZ = this._liftH + this._depth;
    const dist = (this._cellMin * DIVE_VIEW) / (2 * Math.tan(degToRad(FOV) / 2));
    const pose = {
      target: new THREE.Vector3(x, y, topZ),
      pos: new THREE.Vector3(x, y, topZ + dist),
    };
    return this._moveCamera(pose, DIVE_MS, ease.inCubic).then(() => undefined);
  }

  reset() {
    if (this._disposed) return;
    const wasRaised = this.raisedIndex;
    this._stopAll();
    for (const rec of this._pieces) {
      if (!rec) continue;
      rec.group.position.z = 0;
      if (rec.peek) {
        rec.group.userData.setPeek?.(false);
        rec.peek = false;
      }
    }
    this.raisedIndex = -1;
    this._hoverIndex = -1;
    this._busy = false;
    this._snapCameraToRest();
    if (wasRaised !== -1) this.emit('drop', wasRaised);
  }

  dispose() {
    if (this._disposed) return;
    this._stopAll();
    this._teardown();
    this._topMaterial.dispose();
    this._sideMaterial.dispose();
    this._slotMaterial.dispose();
    this.scene.remove(this._ambient, this._key, this._key.target, this._root);
    this._key.dispose?.();
    this._ambient.dispose?.();
    this._teardownMotionPreference();
    this._listeners.clear();
    this.raisedIndex = -1;
    this._disposed = true;
  }

  // --------------------------------------------------------------- building

  _build() {
    const s = this.settings;
    const aspect = this._aspect;
    const gridOptions = { grid: s.grid, minPieces: s.minPieces, maxPieces: s.maxPieces };
    const { cols, rows } = this.pieceCount
      ? computeGrid(aspect, { ...gridOptions, count: this.pieceCount })
      : computeGrid(aspect, gridOptions);
    const height = PUZZLE_HEIGHT;
    const width = PUZZLE_HEIGHT * aspect;
    const cellW = width / cols;
    const cellH = height / rows;
    this._cellMin = Math.min(cellW, cellH);
    this._depth = s.thickness * this._cellMin;
    this._liftH = s.lift * this._cellMin;
    const ring = this._ringSize(cols, rows, width, height);
    const layout = buildLayout({ cols, rows, width, height, seed: s.seed, tabSize: s.tabSize, ring });
    this.layout = layout;

    const uvRect = coverUvRect(this.imageSize.width / this.imageSize.height, width / height);
    const anisotropy = this.renderer?.capabilities?.getMaxAnisotropy?.() ?? 1;

    // Dark floor seen through the hole a raised piece leaves; a cell wider each way for the border tabs
    this._slot = new THREE.Mesh(new THREE.PlaneGeometry(width + 2 * cellW, height + 2 * cellH), this._slotMaterial);
    this._slot.position.z = -0.002;
    this._slot.name = 'slot';
    this._root.add(this._slot);

    this._pieces = [];
    this._pickables = [];
    for (const piece of layout.pieces) {
      const index = piece.index;
      const isFiller = this.pieceCount !== null && index >= this.pieceCount;
      const item = isFiller ? null : this.items[index] ?? null;
      const group = createPieceMesh(piece, {
        depth: this._depth,
        width,
        height,
        uvRect,
        topMaterial: this._topMaterial,
        sideMaterial: this._sideMaterial,
        content: item,
        theme: this.theme,
        anisotropy,
      });
      if (!Number.isInteger(group.userData.index)) group.userData.index = index;
      let pickables = group.userData.pickables;
      if (!Array.isArray(pickables) || !pickables.length) {
        pickables = [];
        group.traverse((o) => {
          if (o.isMesh) pickables.push(o);
        });
      }
      for (const mesh of pickables) {
        mesh.userData.pieceIndex = index;
        this._pickables.push(mesh);
      }
      let minX = Infinity;
      let maxX = -Infinity;
      let minY = Infinity;
      let maxY = -Infinity;
      for (const p of piece.outline) {
        if (p.x < minX) minX = p.x;
        if (p.x > maxX) maxX = p.x;
        if (p.y < minY) minY = p.y;
        if (p.y > maxY) maxY = p.y;
      }
      this._pieces[index] = {
        index,
        piece,
        group,
        item,
        inert: !item,
        peek: false,
        bounds: { minX, maxX, minY, maxY },
      };
      this._root.add(group);
    }

    // Fixed pieces past the edges: the puzzle carries on when the view tilts, but only the grid is clickable
    this._ring = createRingMesh(layout.ringPieces, {
      depth: this._depth,
      width,
      height,
      uvRect,
      topMaterial: this._topMaterial,
      sideMaterial: this._sideMaterial,
    });
    for (const mesh of this._ring.userData.pickables) {
      mesh.userData.ring = true;
      this._pickables.push(mesh);
    }
    this._root.add(this._ring);
  }

  // Ring cells to add past each edge so the camera never shows where the puzzle ends: at rest,
  // with any piece raised, and on the way between the two. Needs _depth and _liftH set.
  _ringSize(cols, rows, width, height) {
    const cellW = width / cols;
    const cellH = height / rows;
    const cam = new THREE.PerspectiveCamera(FOV, this._aspect, 0.05, 500);
    const surface = new THREE.Plane(new THREE.Vector3(0, 0, 1), -this._depth); // tops of the resting pieces
    const ray = new THREE.Ray();
    const hit = new THREE.Vector3();
    const target = new THREE.Vector3();
    const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    const rest = this._restPose();
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const raised = this._raisedPose({ x: -width / 2 + (c + 0.5) * cellW, y: height / 2 - (r + 0.5) * cellH });
        for (const t of REACH_STEPS) {
          cam.position.lerpVectors(rest.pos, raised.pos, t);
          cam.lookAt(target.lerpVectors(rest.target, raised.target, t));
          cam.updateMatrixWorld(true);
          for (const [x, y] of corners) {
            ray.origin.copy(cam.position);
            ray.direction.set(x, y, 0.5).unproject(cam).sub(cam.position).normalize();
            if (!ray.intersectPlane(surface, hit)) {
              // This view reaches the horizon: no ring is big enough, so use the largest
              return { left: RING_MAX, right: RING_MAX, top: RING_MAX, bottom: RING_MAX };
            }
            minX = Math.min(minX, hit.x);
            maxX = Math.max(maxX, hit.x);
            minY = Math.min(minY, hit.y);
            maxY = Math.max(maxY, hit.y);
          }
        }
      }
    }
    const cells = (past, cell) =>
      Math.min(RING_MAX, Math.max(RING_MIN, Math.ceil(Math.max(0, past) / cell - 1e-6) + RING_SPARE));
    return {
      left: cells(-width / 2 - minX, cellW),
      right: cells(maxX - width / 2, cellW),
      top: cells(maxY - height / 2, cellH),
      bottom: cells(-height / 2 - minY, cellH),
    };
  }

  _teardown() {
    for (const rec of this._pieces) {
      if (!rec) continue;
      this._root.remove(rec.group);
      rec.group.userData.dispose?.();
    }
    this._pieces = [];
    this._pickables = [];
    if (this._ring) {
      this._root.remove(this._ring);
      this._ring.userData.dispose?.();
      this._ring = null;
    }
    if (this._slot) {
      this._root.remove(this._slot);
      this._slot.geometry.dispose();
      this._slot = null;
    }
  }

  _indexFromObject(obj) {
    let o = obj;
    while (o) {
      if (Number.isInteger(o.userData?.pieceIndex)) return o.userData.pieceIndex;
      const idx = o.userData?.index;
      if (Number.isInteger(idx) && this._pieces[idx]?.group === o) return idx;
      o = o.parent;
    }
    return -1;
  }

  // ----------------------------------------------------------------- camera

  _baseDistance() {
    return PUZZLE_HEIGHT / (2 * Math.tan(degToRad(FOV) / 2));
  }

  _restPose() {
    const d0 = this._baseDistance();
    return {
      pos: new THREE.Vector3(0, 0, this._depth + d0),
      target: new THREE.Vector3(0, 0, this._depth),
    };
  }

  // Camera looking at a piece raised from the cell centred on (x, y).
  _raisedPose({ x, y }) {
    const tilt = degToRad(this.settings.tiltDeg);
    const dist = this._baseDistance() / Math.max(0.05, this.settings.zoom);
    const target = new THREE.Vector3(x, y, this._liftH + this._depth * 0.5);
    const pos = new THREE.Vector3(x, y - Math.sin(tilt) * dist, target.z + Math.cos(tilt) * dist);
    return { pos, target };
  }

  _snapCameraToRest() {
    const { pos, target } = this._restPose();
    this._camPos.copy(pos);
    this._camTarget.copy(target);
    this._applyCamera();
  }

  _applyCamera() {
    this.camera.position.copy(this._camPos);
    this.camera.lookAt(this._camTarget);
    this.camera.updateMatrixWorld(true);
  }

  // Resolves true when the camera arrives, false if another move replaced it.
  _moveCamera(pose, durationMs, easing = ease.inOutCubic) {
    this._cancelCameraMove();
    const fromPos = this._camPos.clone();
    const fromTarget = this._camTarget.clone();
    const toPos = pose.pos.clone();
    const toTarget = pose.target.clone();
    return new Promise((resolve) => {
      const move = { resolve, handle: null };
      move.handle = this._tweens.add({
        duration: this._ms(durationMs),
        ease: easing,
        onUpdate: (t) => {
          this._camPos.lerpVectors(fromPos, toPos, t);
          this._camTarget.lerpVectors(fromTarget, toTarget, t);
          this._applyCamera();
        },
        onComplete: () => {
          if (this._cameraMove === move) this._cameraMove = null;
          resolve(true);
        },
      });
      this._cameraMove = move;
    });
  }

  _cancelCameraMove() {
    const move = this._cameraMove;
    if (!move) return;
    this._cameraMove = null;
    move.handle.cancel();
    move.resolve(false);
  }

  // ----------------------------------------------------------------- pieces

  _lower(rec, { emit = true } = {}) {
    if (!rec) return;
    if (this.raisedIndex === rec.index) this.raisedIndex = -1;
    this._animateZ(rec, 0, this.settings.liftMs, ease.inOutCubic, () => this._peekOffIfIdle(rec));
    if (emit) this.emit('drop', rec.index);
  }

  _setHover(index) {
    if (index === this._hoverIndex) return;
    const prev = this._hoverIndex;
    this._hoverIndex = index;
    if (prev !== -1 && prev !== this.raisedIndex) this._settle(this._pieces[prev]);
    if (index !== -1 && index !== this.raisedIndex) {
      const rec = this._pieces[index];
      if (rec) {
        this._animateZ(rec, HOVER_LIFT * this._cellMin, HOVER_MS, ease.outCubic, () => this._peekOffIfIdle(rec));
      }
    }
  }

  _settle(rec) {
    if (!rec) return;
    this._animateZ(rec, 0, HOVER_MS, ease.outCubic, () => this._peekOffIfIdle(rec));
  }

  _peekOffIfIdle(rec) {
    if (rec.peek && this.raisedIndex !== rec.index) {
      rec.group.userData.setPeek?.(false);
      rec.peek = false;
    }
  }

  _bounce(rec) {
    const prev = this._pieceTweens.get(rec.index);
    if (prev) prev.cancel();
    const peak = BOUNCE_LIFT * this._cellMin;
    const handle = this._tweens.add({
      duration: this._ms(BOUNCE_MS),
      ease: ease.linear,
      onUpdate: (t) => {
        rec.group.position.z = peak * Math.sin(Math.PI * t);
      },
      onComplete: () => {
        rec.group.position.z = 0;
        if (this._pieceTweens.get(rec.index) === handle) this._pieceTweens.delete(rec.index);
      },
    });
    this._pieceTweens.set(rec.index, handle);
  }

  _animateZ(rec, toZ, durationMs, easing, onDone) {
    const prev = this._pieceTweens.get(rec.index);
    if (prev) prev.cancel();
    this._pieceTweens.delete(rec.index);
    const fromZ = rec.group.position.z;
    const ms = this._ms(durationMs);
    if (ms === 0 || Math.abs(fromZ - toZ) < 1e-6) {
      rec.group.position.z = toZ;
      if (onDone) onDone();
      return;
    }
    const handle = this._tweens.add({
      duration: ms,
      ease: easing,
      onUpdate: (t) => {
        rec.group.position.z = lerp(fromZ, toZ, t);
      },
      onComplete: () => {
        if (this._pieceTweens.get(rec.index) === handle) this._pieceTweens.delete(rec.index);
        if (onDone) onDone();
      },
    });
    this._pieceTweens.set(rec.index, handle);
  }

  _stopAll() {
    this._cancelCameraMove();
    this._tweens.clear();
    this._pieceTweens.clear();
  }

  // ----------------------------------------------------------------- motion

  _ms(ms) {
    return Math.max(0, (Number(ms) || 0) * this._motionScale);
  }

  _setupMotionPreference() {
    this._motionScale = 1;
    this._mql = null;
    this._onMotionChange = null;
    try {
      if (typeof matchMedia === 'function') {
        this._mql = matchMedia('(prefers-reduced-motion: reduce)');
        this._motionScale = this._mql.matches ? REDUCED_MOTION_SCALE : 1;
        this._onMotionChange = (e) => {
          this._motionScale = e.matches ? REDUCED_MOTION_SCALE : 1;
        };
        this._mql.addEventListener?.('change', this._onMotionChange);
      }
    } catch {
      this._motionScale = 1;
    }
  }

  _teardownMotionPreference() {
    try {
      if (this._mql && this._onMotionChange) this._mql.removeEventListener?.('change', this._onMotionChange);
    } catch {
      /* ignore */
    }
    this._mql = null;
    this._onMotionChange = null;
  }
}
