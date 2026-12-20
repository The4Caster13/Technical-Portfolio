// One puzzle level: builds the 3D jigsaw, owns the camera, handles picking and
// the lift / tilt / zoom choreography. Rendering is done by the caller:
//   renderer.render(view.scene, view.camera)
import * as THREE from 'three';
import { Emitter } from '../core/emitter.js';
import { Tweener, ease, lerp } from '../core/tween.js';
import { computeGrid, buildLayout } from './jigsaw.js';
import { coverUvRect, extendPastEdges, photoUv } from './photo.js';
import { EDGE_STEP, LIGHT_DIR, createPieceMesh, createPieceShadow, createRingMesh } from './pieceMesh.js';

const FOV = 35;
const PUZZLE_HEIGHT = 10;          // world units; width = PUZZLE_HEIGHT * aspect
const HOVER_LIFT = 0.06;           // x the smaller side of a piece
const HOVER_MS = 150;
const SPOT_MS = 260;               // the spotlight's fade as it moves between pieces
const BOUNCE_LIFT = 0.15;          // inert pieces: tiny bounce height
const BOUNCE_MS = 300;
const DIVE_MS = 700;
const DIVE_VIEW = 0.55;            // part of a piece's smaller side still visible after diveIn()
const SIDE_BLUR = 1 / 160;         // piece sides: soft bands of the photo at their edge (blur, x the photo's width)
const FLOOR_BLUR = 1 / 128;        // the floor seen through the hole a raised piece leaves
const FLOOR_SHADE = 0.12;          // floor brightness, linear (about two fifths as bright on screen)
const SHADOW_OPACITY = 0.4;        // a raised piece's shadow, at full lift
const SHADOW_SOFT = 0.1;           // its blur, x the smaller side of a piece
// A point h above the resting tops casts its shadow h * SHADOW_SHIFT away, along the light: to the
// right, where the tilted camera sees it beside the piece
const SHADOW_SHIFT = [-LIGHT_DIR[0] / LIGHT_DIR[2], -LIGHT_DIR[1] / LIGHT_DIR[2]];
const REDUCED_MOTION_SCALE = 0.3;
const MAX_FRAME_DT = 0.1;          // seconds; avoids jumps after a hidden tab
// The ring of fixed pieces past the grid's edges, in cells: enough that the camera never sees where it ends
const RING_MIN = 1;                // past every edge, at least
const RING_SPARE = 1;              // past the furthest point the camera can show
const RING_MAX = 10;               // cap, for tilt settings steep enough to see the horizon
const REACH_STEPS = [0, 0.25, 0.5, 0.75, 1]; // points sampled along each camera move, rest -> raised
const INSET_MAX = 0.5;             // the most of the width setViewInset() can set aside (the ring allows for it)
const INSET_MS = 500;              // how long the view takes to move for an inset, like the side panel
const SEAM_FAINT = 0.35;           // an edge with a read piece on one side only, x the full seam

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
  spotlight: 0.5,   // brightness of the other pieces while one is pointed at, linear (1 = no dimming)
};

const THEME_DEFAULTS = {
  sideColor: '#efe9df', // the label on a raised piece's front edge
  sideInk: '#17171a',
};

const degToRad = THREE.MathUtils.degToRad;

// Seam alphas part way (t, 0-1) from a to b, both in _seamTargets() shape
function mixSeams(a, b, t) {
  return {
    pieces: b.pieces.map((edges, i) => edges.map((v, k) => lerp(a.pieces[i]?.[k] ?? v, v, t))),
    ring: lerp(a.ring, b.ring, t),
    border: b.border.map((v, i) => lerp(a.border[i] ?? v, v, t)),
  };
}

export class PuzzleView extends Emitter {
  constructor({
    renderer = null,
    texture = null,
    imageSize = null,
    items = [],
    settings = {},
    theme = {},
    pieceCount = null,
    pinLast = false,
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
    this.pinLast = !!pinLast; // the last item takes the last piece, after any blank ones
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
    this._spotIndex = -1;        // the piece the spotlight is on, -1 for none
    this._busy = false;          // true from diveIn() until reset()
    this._disposed = false;
    this._pieces = [];           // index -> { index, piece, group, item, inert, peek, bounds }
    this._pickables = [];
    this._tweens = new Tweener();
    this._pieceTweens = new Map();
    this._lightTweens = new Map(); // light -> tween handle
    this._cameraMove = null;     // { handle, resolve }
    this._raycaster = new THREE.Raycaster();
    this._ndc = new THREE.Vector2();
    this._v = new THREE.Vector3();
    this._camPos = new THREE.Vector3();
    this._camTarget = new THREE.Vector3();
    this._probe = null;          // a spare camera, to see where a raised piece will settle
    this._inset = 0;             // CSS px set aside on the right (setViewInset), now and where it's heading
    this._insetTarget = 0;
    this._insetTween = null;
    this._seamIsRead = () => false; // setSeams(): which items count as read, and whether all are
    this._seamComplete = false;
    this._seams = null;          // the seam alphas on show (_seamTargets() shape)
    this._seamTween = null;
    this._setupMotionPreference();

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(FOV, this._aspect, 0.05, 500);
    this.camera.up.set(0, 1, 0);

    // Everything is unlit: tops show the photo as it is, sides show it at their edge with shading
    // baked into vertex colours, and the floor under the pieces shows it dim and blurred. Each grid
    // piece gets its own top material (made in _build), so the spotlight can dim pieces one by one;
    // this shared one is the ring's.
    this._prepareTexture(texture);
    const map = texture || null;
    this._topMaterial = extendPastEdges(new THREE.MeshBasicMaterial({ map }));
    this._ringLight = { material: this._topMaterial, value: 1 };
    this._sideMaterial = extendPastEdges(new THREE.MeshBasicMaterial({ map, vertexColors: true }), { blur: SIDE_BLUR });
    this._slotMaterial = extendPastEdges(
      new THREE.MeshBasicMaterial({ map, color: new THREE.Color(FLOOR_SHADE, FLOOR_SHADE, FLOOR_SHADE) }),
      { blur: FLOOR_BLUR }
    );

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

  // The piece shown as pointed at (lifted a little, the others dimmed), or -1
  get highlightIndex() {
    return this._spotIndex;
  }

  // Swaps the photo, e.g. a small preview for the full image. The caller still owns (and disposes) both
  // textures. Only the materials' map changes, so a photo of the same shape needs no rebuild.
  setTexture(texture, imageSize = null) {
    if (this._disposed || !texture) return;
    const width = imageSize?.width || texture.image?.width || 1;
    const height = imageSize?.height || texture.image?.height || 1;
    const sameShape = Math.abs(width / height - this.imageSize.width / this.imageSize.height) < 1e-3;
    this._prepareTexture(texture);
    this.renderer?.initTexture?.(texture); // upload now rather than mid-frame
    this.texture = texture;
    this.imageSize = { width, height };
    this._topMaterial.map = texture;
    this._sideMaterial.map = texture;
    this._slotMaterial.map = texture;
    for (const rec of this._pieces) if (rec) rec.light.material.map = texture;
    if (!sameShape && this.layout) this._rebuild();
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
    this._applyViewOffset(); // in the new size's pixels; updates the projection too
    // Same shape: the world framing does not depend on pixel size, nothing to rebuild.
    if (this.layout && Math.abs(aspect - this._aspect) < 1e-4) return;
    this._aspect = aspect;
    this._rebuild();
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

  // Returns the hovered interactive piece (for a pointer cursor), or -1. With nothing raised, that
  // piece lifts a little and the others dim.
  hover(clientX, clientY, rect) {
    if (this._busy || this._disposed) return -1;
    const index = this.pick(clientX, clientY, rect);
    const rec = index === -1 ? null : this._pieces[index];
    const interactive = !!rec && !rec.inert;
    const shown = this.raisedIndex === -1 && interactive ? index : -1;
    this._setHover(shown);
    this._setSpotlight(shown);
    return interactive ? index : -1;
  }

  // Shows a piece as if pointed at, for the keyboard and the idle step-through: lifted a little
  // (unless lift is false) with the others dimmed. -1 clears it. Does nothing while a piece is raised.
  // Returns whether the piece is shown.
  highlight(index, { lift = true } = {}) {
    if (this._busy || this._disposed || this.raisedIndex !== -1) return false;
    const rec = Number.isInteger(index) && index >= 0 ? this._pieces[index] : null;
    const shown = rec && !rec.inert ? index : -1;
    this._setHover(lift ? shown : -1);
    this._setSpotlight(shown);
    return shown !== -1;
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
    this._setSpotlight(-1);

    this.raisedIndex = index;
    if (!rec.peek) {
      rec.group.userData.setPeek?.(true);
      rec.peek = true;
    }
    if (!rec.shadow) this._addShadow(rec);
    this._animateZ(rec, this._liftH, this.settings.liftMs, ease.outCubic);
    this._moveCamera(this._raisedPose(rec.piece.center), this.settings.cameraMs, ease.inOutCubic).then((arrived) => {
      if (arrived && this.raisedIndex === index && !this._busy) this.emit('settle', index);
    });
    this.emit('raise', index, rec.item);
  }

  drop() {
    if (this._busy || this._disposed || this.raisedIndex === -1) return;
    this._lower(this._pieces[this.raisedIndex]);
    this._moveCamera(this._restPose(), this.settings.cameraMs, ease.inOutCubic).then((arrived) => {
      if (arrived && this.raisedIndex === -1 && !this._busy) this.emit('rest');
    });
  }

  // The raised piece on screen, in CSS px relative to the canvas: its box { left, right, top, bottom },
  // plus (x, y) = bottom-centre just under it. settled: where it will be once the piece and the camera
  // (and any inset) arrive, rather than now.
  getRaisedAnchor({ settled = false } = {}) {
    if (this.raisedIndex === -1 || this._disposed) return null;
    const rec = this._pieces[this.raisedIndex];
    if (!rec) return null;
    if (!settled) return this._screenBox(rec, this.camera, rec.group.position.z);
    const probe = this._probe || (this._probe = new THREE.PerspectiveCamera());
    probe.copy(this.camera);
    this._offsetCamera(probe, this._insetTarget);
    const pose = this._raisedPose(rec.piece.center);
    probe.position.copy(pose.pos);
    probe.lookAt(pose.target);
    probe.updateMatrixWorld(true);
    return this._screenBox(rec, probe, this._liftH);
  }

  // Where a piece's centre is on screen now, in CSS px relative to the canvas, or null
  getPieceCentre(index) {
    const rec = this._pieces[index];
    if (!rec || this._disposed) return null;
    const { x, y } = rec.piece.center;
    this._v.set(x, y, rec.group.position.z + this._depth).project(this.camera);
    return { x: ((this._v.x + 1) / 2) * this._width, y: ((1 - this._v.y) / 2) * this._height };
  }

  // Sets aside `right` CSS px on the right of the canvas (a side panel), so the scene centres in what's
  // left; 0 gives the whole canvas back. Moves over INSET_MS. Picking and getRaisedAnchor() follow,
  // since they use the same projection.
  setViewInset({ right = 0 } = {}) {
    if (this._disposed) return;
    const to = Math.max(0, Math.min(Number(right) || 0, this._width * INSET_MAX));
    if (Math.abs(to - this._insetTarget) < 0.5) return;
    this._insetTarget = to;
    if (this._insetTween) this._insetTween.cancel();
    this._insetTween = null;
    const from = this._inset;
    const ms = this._ms(INSET_MS);
    if (ms === 0) {
      this._setInset(to);
      return;
    }
    const handle = this._tweens.add({
      duration: ms,
      ease: ease.outCubic,
      onUpdate: (t) => this._setInset(lerp(from, to, t)),
      onComplete: () => {
        if (this._insetTween === handle) this._insetTween = null;
      },
    });
    this._insetTween = handle;
  }

  // Which pieces count as read, for the seams: isRead(item) for each piece's item (null for a blank
  // piece), and complete once every project is. An edge shows in full between two unread pieces, faintly
  // with one side read, and not at all with both; the ring past the edges counts as unread. Once
  // complete, no seam shows at all. Fades over ms (at once with reduced motion), and holds through rebuilds.
  setSeams({ isRead = () => false, complete = false } = {}, { ms = 0 } = {}) {
    if (this._disposed) return;
    this._seamIsRead = typeof isRead === 'function' ? isRead : () => false;
    this._seamComplete = !!complete;
    if (this._seamTween) this._seamTween.cancel();
    this._seamTween = null;
    const from = this._seams;
    const to = this._seamTargets();
    const duration = this._motionScale < 1 ? 0 : Math.max(0, Number(ms) || 0);
    if (!from || duration === 0) {
      this._writeSeams(to);
      return;
    }
    const handle = this._tweens.add({
      duration,
      ease: ease.inOutCubic,
      onUpdate: (t) => this._writeSeams(mixSeams(from, to, t)),
      onComplete: () => {
        if (this._seamTween === handle) this._seamTween = null;
      },
    });
    this._seamTween = handle;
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
      this._setZ(rec, 0);
      if (rec.peek) {
        rec.group.userData.setPeek?.(false);
        rec.peek = false;
      }
    }
    this.raisedIndex = -1;
    this._hoverIndex = -1;
    this._busy = false;
    this._clearSpotlight();
    this._insetTarget = 0; // nothing raised, so nothing to keep clear of a panel
    this._setInset(0);
    this._writeSeams(this._seamTargets()); // a fade cut short ends where it was going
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
    this.scene.remove(this._root);
    this._teardownMotionPreference();
    this._listeners.clear();
    this.raisedIndex = -1;
    this._disposed = true;
  }

  // --------------------------------------------------------------- building

  _prepareTexture(texture) {
    if (!texture) return;
    const maxAniso = this.renderer?.capabilities?.getMaxAnisotropy?.() ?? 1;
    if (texture.anisotropy !== maxAniso) {
      texture.anisotropy = maxAniso;
      if (texture.image) texture.needsUpdate = true;
    }
  }

  // Drops any raised piece and builds the puzzle again (new shape or new photo shape).
  _rebuild() {
    const wasRaised = this.raisedIndex;
    this._stopAll();
    this._teardown();
    this._build();
    this.raisedIndex = -1;
    this._hoverIndex = -1;
    this._busy = false;
    this._clearSpotlight();
    this._setInset(this._insetTarget);
    this._snapCameraToRest();
    if (wasRaised !== -1) this.emit('drop', wasRaised);
  }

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

    // Floor seen through the hole a raised piece leaves: the photo again, dim and blurred, lined up with
    // the pieces above it. A cell wider each way, for the border tabs.
    const floorGeo = new THREE.PlaneGeometry(width + 2 * cellW, height + 2 * cellH);
    const floorPos = floorGeo.attributes.position;
    const floorUv = floorGeo.attributes.uv;
    for (let i = 0; i < floorPos.count; i++) {
      const [u, v] = photoUv(floorPos.getX(i), floorPos.getY(i), width, height, uvRect);
      floorUv.setXY(i, u, v);
    }
    this._slot = new THREE.Mesh(floorGeo, this._slotMaterial);
    this._slot.position.z = -0.002;
    this._slot.renderOrder = 1; // after the pieces, so the GPU's depth test skips all it can't see
    this._slot.name = 'slot';
    this._root.add(this._slot);

    this._pieces = [];
    this._pickables = [];
    for (const piece of layout.pieces) {
      const index = piece.index;
      const item = this._itemFor(index, layout.pieces.length);
      const topMaterial = extendPastEdges(new THREE.MeshBasicMaterial({ map: this.texture || null }));
      const group = createPieceMesh(piece, {
        depth: this._depth,
        width,
        height,
        uvRect,
        topMaterial,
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
        shadow: null, // made on first raise
        light: { material: topMaterial, value: 1 }, // the top's brightness, for the spotlight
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
      cols,
    });
    for (const mesh of this._ring.userData.pickables) {
      mesh.userData.ring = true;
      this._pickables.push(mesh);
    }
    this._root.add(this._ring);
    this._writeSeams(this._seamTargets()); // piece indices change with the grid, so work them out again
  }

  // The item on piece `index` of `total`, or null for a blank piece. Items fill the pieces in reading
  // order, up to pieceCount; with pinLast the last item takes the last piece, so blanks come before it.
  _itemFor(index, total) {
    const count = this.pieceCount ?? this.items.length;
    let slot = index;
    if (this.pinLast && count > 0) {
      if (index === total - 1) slot = count - 1;
      else if (index >= count - 1) slot = -1;
    } else if (this.pieceCount !== null && index >= this.pieceCount) {
      slot = -1;
    }
    return slot === -1 ? null : this.items[slot] ?? null;
  }

  // Ring cells to add past each edge so the camera never shows where the puzzle ends: at rest,
  // with any piece raised, and on the way between the two, with or without the largest inset.
  // Needs _depth and _liftH set.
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
    for (const inset of [0, this._width * INSET_MAX]) {
      this._offsetCamera(cam, inset);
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
      rec.light.material.dispose();
      if (rec.shadow) {
        this._root.remove(rec.shadow);
        rec.shadow.userData.dispose();
        rec.shadow = null;
      }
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

  // Centres the scene in what an inset of `inset` CSS px on the right leaves, by viewing a window half
  // the inset to the right of the full image (updates the projection)
  _offsetCamera(camera, inset) {
    if (!(inset >= 0.5)) camera.clearViewOffset();
    else camera.setViewOffset(this._width, this._height, inset / 2, 0, this._width, this._height);
  }

  _setInset(px) {
    this._inset = px;
    this._applyViewOffset();
  }

  _applyViewOffset() {
    this._inset = Math.min(this._inset, this._width * INSET_MAX);
    this._offsetCamera(this.camera, this._inset);
  }

  // A piece's box on screen as `camera` sees it with its bottom at height z0, in CSS px relative to the
  // canvas, plus its bottom-centre (x, y); null if it can't be projected
  _screenBox(rec, camera, z0) {
    const { minX, maxX, minY, maxY } = rec.bounds;
    const { x: cx, y: cy } = rec.piece.center;
    let left = Infinity;
    let right = -Infinity;
    let top = Infinity;
    let bottom = -Infinity;
    for (const x of [minX, maxX]) {
      for (const y of [minY, maxY]) {
        for (const z of [z0, z0 + this._depth]) {
          this._v.set(cx + x, cy + y, z).project(camera);
          const px = ((this._v.x + 1) / 2) * this._width;
          const py = ((1 - this._v.y) / 2) * this._height;
          left = Math.min(left, px);
          right = Math.max(right, px);
          top = Math.min(top, py);
          bottom = Math.max(bottom, py);
        }
      }
    }
    if (![left, right, top, bottom].every(Number.isFinite)) return null;
    return { left, right, top, bottom, x: (left + right) / 2, y: bottom };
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

  // One piece at full brightness and the rest (ring included) at settings.spotlight; -1 brings all back
  _setSpotlight(index) {
    if (index === this._spotIndex) return;
    this._spotIndex = index;
    const level = this.settings.spotlight == null ? 1 : Number(this.settings.spotlight);
    const dim = index === -1 || !Number.isFinite(level) ? 1 : Math.min(1, Math.max(0, level));
    for (const rec of this._pieces) if (rec) this._fadeLight(rec.light, rec.index === index ? 1 : dim);
    this._fadeLight(this._ringLight, dim);
  }

  // All at full brightness at once; after _stopAll(), which ends the fades
  _clearSpotlight() {
    this._spotIndex = -1;
    for (const rec of this._pieces) if (rec) this._setLight(rec.light, 1);
    this._setLight(this._ringLight, 1);
  }

  _fadeLight(light, to) {
    const prev = this._lightTweens.get(light);
    if (prev) prev.cancel();
    this._lightTweens.delete(light);
    const from = light.value;
    const ms = this._ms(SPOT_MS);
    if (ms === 0 || Math.abs(from - to) < 1e-4) {
      this._setLight(light, to);
      return;
    }
    const handle = this._tweens.add({
      duration: ms,
      ease: ease.outCubic,
      onUpdate: (t) => this._setLight(light, lerp(from, to, t)),
      onComplete: () => {
        if (this._lightTweens.get(light) === handle) this._lightTweens.delete(light);
      },
    });
    this._lightTweens.set(light, handle);
  }

  _setLight(light, value) {
    light.value = value;
    light.material.color.setScalar(value);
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
        this._setZ(rec, peak * Math.sin(Math.PI * t));
      },
      onComplete: () => {
        this._setZ(rec, 0);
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
      this._setZ(rec, toZ);
      if (onDone) onDone();
      return;
    }
    const handle = this._tweens.add({
      duration: ms,
      ease: easing,
      onUpdate: (t) => {
        this._setZ(rec, lerp(fromZ, toZ, t));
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
    this._lightTweens.clear();
    this._insetTween = null;
    this._seamTween = null;
  }

  // ------------------------------------------------------------------ seams

  // The alpha every seam should have for the read state setSeams() gave:
  // { pieces: [[bottom, right, top, left], ...] by piece index, ring, border: [...] by piece index },
  // where ring is for the seams between ring pieces and border[i] for the ring's seams along piece i
  _seamTargets() {
    const { cols, rows } = this.layout;
    const ringRead = this._seamComplete;
    // Complete: every seam goes, even beside a page that was never opened
    const strength = (a, b) => (ringRead || (a && b) ? 0 : a || b ? SEAM_FAINT : 1);
    const read = this._pieces.map((rec) => !!rec && !!this._seamIsRead(rec.item ?? null));
    const pieces = this._pieces.map((rec) => {
      const { col, row } = rec.piece;
      return EDGE_STEP.map(([dc, dr]) => {
        const c = col + dc;
        const r = row + dr;
        const inGrid = c >= 0 && c < cols && r >= 0 && r < rows;
        return strength(read[rec.index], inGrid ? read[r * cols + c] : ringRead);
      });
    });
    const border = read.map((isRead) => strength(isRead, ringRead));
    return { pieces, ring: ringRead ? 0 : 1, border };
  }

  _writeSeams(state) {
    this._seams = state;
    for (const rec of this._pieces) if (rec) rec.group.userData.setSeamEdges?.(state.pieces[rec.index]);
    this._ring?.userData.setSeams?.(state.ring, state.border);
  }

  // Every change to a piece's height goes through here, so its shadow follows
  _setZ(rec, z) {
    rec.group.position.z = z;
    if (rec.shadow) this._updateShadow(rec);
  }

  _addShadow(rec) {
    const shadow = createPieceShadow(rec.piece, { soft: SHADOW_SOFT * this._cellMin });
    if (!shadow) return;
    rec.shadow = shadow;
    this._root.add(shadow);
    this._updateShadow(rec);
  }

  // The shadow lies just above the resting tops and slides away from the light as the piece rises.
  // It fades in above hover height, so hovering never shows one.
  _updateShadow(rec) {
    const shadow = rec.shadow;
    const z = rec.group.position.z;
    const hoverZ = HOVER_LIFT * this._cellMin;
    const k = this._liftH > hoverZ ? Math.min(1, Math.max(0, (z - hoverZ) / (this._liftH - hoverZ))) : 0;
    shadow.material.opacity = SHADOW_OPACITY * k;
    shadow.visible = k > 0;
    if (!shadow.visible) return;
    const h = Math.max(0, z - this._depth / 2); // the piece's middle, above the resting tops
    const { x, y } = rec.piece.center;
    shadow.position.set(x + SHADOW_SHIFT[0] * h, y + SHADOW_SHIFT[1] * h, this._depth * 1.01 + 0.001);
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
