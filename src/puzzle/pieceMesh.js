// One 3D jigsaw piece: photo top cap, thick side walls, seam outline, lazy sneak-peek label.
// Also the ring of fixed pieces that carries the puzzle on past the grid's edges, and the soft
// shadow a lifted piece casts.
import * as THREE from 'three';
import { photoUv } from './photo.js';

const PEEK_H = 128; // canvas height in px for the side-wall texture
const PEEK_MAX_W = 4096;
const SHADOW_PX = 128; // canvas size along the longer side of a piece's shadow

// The one light the wall shading and a raised piece's shadow agree on: the direction toward it, from
// the left, a little to the front (the camera tilts from the front, -y), and above
export const LIGHT_DIR = [-4, -3, 5.5];

// The piece across edge k (0 bottom, 1 right, 2 top, 3 left), as [column, row] steps; rows run downward
export const EDGE_STEP = [[0, 1], [1, 0], [0, -1], [-1, 0]];

// Side walls show the photo at their edge, running straight down the side, with shading baked into
// vertex colours (the wall material is unlit, like the tops):
const WALL_LIGHT = [LIGHT_DIR[0] / Math.hypot(LIGHT_DIR[0], LIGHT_DIR[1]), LIGHT_DIR[1] / Math.hypot(LIGHT_DIR[0], LIGHT_DIR[1])];
const WALL_FACING_MIN = 0.62;        // walls facing away from the light
const WALL_SHADE_TOP = 0.92;         // just under the top edge
const WALL_SHADE_BOTTOM = 0.5;       // down at the bottom, into the gap

function buildTopGeometry(piece, depth, width, height, uvRect) {
  const shape = new THREE.Shape(piece.outline.map((p) => new THREE.Vector2(p.x, p.y)));
  const geo = new THREE.ShapeGeometry(shape, 1);
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const [u, v] = photoUv(pos.getX(i) + piece.center.x, pos.getY(i) + piece.center.y, width, height, uvRect);
    uv.setXY(i, u, v);
  }
  uv.needsUpdate = true;
  geo.translate(0, 0, depth);
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  return geo;
}

// Appends the wall under edge k of a piece (0 bottom, 1 right, 2 top, 3 left) to `out`, moved by (ox, oy).
// Smooth normals along the edge, outward-facing triangles. uv = the photo at the edge (world position,
// the same at both heights), uv1 = along the perimeter (u = arc / perimeter, v = 0 at the bottom, 1 at
// the top) for the label, color = baked shading. map = { width, height, uvRect } of the puzzle.
function appendWall(out, piece, k, depth, map, ox = 0, oy = 0) {
  const { outline, arc, edgeStart, perimeter } = piece;
  const n = outline.length;
  const start = edgeStart[k];
  const end = k < 3 ? edgeStart[k + 1] : n; // inclusive; n wraps to point 0
  const P = [];
  const A = [];
  for (let i = start; i <= end; i++) {
    P.push(outline[i % n]);
    A.push(i === n ? perimeter : arc[i]);
  }
  const m = P.length;
  if (m < 2) return;
  const segN = [];
  for (let j = 0; j < m - 1; j++) {
    const dx = P[j + 1].x - P[j].x;
    const dy = P[j + 1].y - P[j].y;
    const l = Math.hypot(dx, dy) || 1;
    segN.push([dy / l, -dx / l]); // outward for a counter-clockwise outline
  }
  const base = out.pos.length / 3;
  for (let j = 0; j < m; j++) {
    let nx;
    let ny;
    if (j === 0) [nx, ny] = segN[0];
    else if (j === m - 1) [nx, ny] = segN[m - 2];
    else {
      nx = segN[j - 1][0] + segN[j][0];
      ny = segN[j - 1][1] + segN[j][1];
      const l = Math.hypot(nx, ny);
      if (l < 1e-6) [nx, ny] = segN[j];
      else { nx /= l; ny /= l; }
    }
    const u = perimeter > 0 ? A[j] / perimeter : 0;
    const [pu, pv] = photoUv(P[j].x + piece.center.x, P[j].y + piece.center.y, map.width, map.height, map.uvRect);
    const facing = WALL_FACING_MIN + (1 - WALL_FACING_MIN) * Math.max(0, nx * WALL_LIGHT[0] + ny * WALL_LIGHT[1]);
    const bottom = facing * WALL_SHADE_BOTTOM;
    const top = facing * WALL_SHADE_TOP;
    out.pos.push(P[j].x + ox, P[j].y + oy, 0, P[j].x + ox, P[j].y + oy, depth);
    out.nor.push(nx, ny, 0, nx, ny, 0);
    out.uv.push(pu, pv, pu, pv);
    out.uv1.push(u, 0, u, 1);
    out.col.push(bottom, bottom, bottom, top, top, top);
  }
  for (let j = 0; j < m - 1; j++) {
    const b0 = base + 2 * j;
    const t0 = b0 + 1;
    const b1 = b0 + 2;
    const t1 = b0 + 3;
    out.idx.push(b0, b1, t1, b0, t1, t0);
  }
}

const wallBuffers = () => ({ pos: [], nor: [], uv: [], uv1: [], col: [], idx: [] });

function wallGeometry({ pos, nor, uv, uv1, col, idx }) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute('uv1', new THREE.Float32BufferAttribute(uv1, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(idx);
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  return geo;
}

// Four walls (one per edge), smooth normals inside each wall, outward-facing triangles.
function buildSideGeometry(piece, depth, map) {
  const out = wallBuffers();
  for (let k = 0; k < 4; k++) appendWall(out, piece, k, depth, map);
  return wallGeometry(out);
}

// Seams sit just above the top cap: black lines. Where edges fade one by one, every point carries its own
// alpha (a 4-channel vertex colour) and the segments of an edge share a tag, so one edge can fade alone.
const SEAM_OPACITY = 0.25;
const seamZ = (depth) => depth + Math.max(depth * 0.01, 0.0005);
const seamMaterial = (vertexAlpha = false) =>
  new THREE.LineBasicMaterial({
    color: 0x000000,
    vertexColors: vertexAlpha,
    transparent: true,
    opacity: SEAM_OPACITY,
    depthWrite: false,
  });

// Appends a piece's outline to `out` as separate segments, moved by (ox, oy). tag(k) names edge k
// (0 bottom, 1 right, 2 top, 3 left) in out.tags, once per point; null leaves that edge out.
function appendSeam(out, piece, z, tag, ox = 0, oy = 0) {
  const { outline, edgeStart } = piece;
  const n = outline.length;
  for (let k = 0; k < 4; k++) {
    const t = tag(k);
    if (t === null) continue;
    const end = k < 3 ? edgeStart[k + 1] : n;
    for (let i = edgeStart[k]; i < end; i++) {
      const a = outline[i];
      const b = outline[(i + 1) % n];
      out.pos.push(a.x + ox, a.y + oy, z, b.x + ox, b.y + oy, z);
      out.tags.push(t, t);
    }
  }
}

// Line segments whose points take their alpha from their tag: setAlphas(alphaOf) gives each point
// alphaOf[tag], and hides the lines when nothing shows. Returns null with no segments.
function tintedSeams({ pos, tags }, name) {
  if (!pos.length) return null;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  const colors = new THREE.Float32BufferAttribute(new Float32Array(tags.length * 4), 4); // black, alpha 0
  colors.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('color', colors);
  const material = seamMaterial(true);
  const lines = new THREE.LineSegments(geo, material);
  lines.name = name;
  lines.raycast = () => {}; // never pickable
  lines.visible = false;
  let last = null;
  function setAlphas(alphaOf) {
    if (last && last.length === alphaOf.length && last.every((v, i) => Math.abs(v - alphaOf[i]) < 1e-4)) return;
    last = Array.from(alphaOf);
    const array = colors.array;
    let any = false;
    for (let v = 0; v < tags.length; v++) {
      const a = Math.max(0, Math.min(1, Number(alphaOf[tags[v]]) || 0));
      array[v * 4 + 3] = a;
      if (a > 0.001) any = true;
    }
    colors.needsUpdate = true;
    lines.visible = any;
  }
  function dispose() {
    geo.dispose();
    material.dispose();
  }
  return { lines, setAlphas, dispose };
}

function truncate(ctx, text, maxW) {
  const str = String(text ?? '');
  if (!str || maxW <= 0) return '';
  if (ctx.measureText(str).width <= maxW) return str;
  const ell = '…';
  let lo = 0;
  let hi = str.length;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (ctx.measureText(str.slice(0, mid).trimEnd() + ell).width <= maxW) lo = mid;
    else hi = mid - 1;
  }
  return lo > 0 ? str.slice(0, lo).trimEnd() + ell : '';
}

// Wrap text into at most maxLines lines of maxW px; the last line is truncated with an ellipsis.
function wrapLines(ctx, text, maxW, maxLines) {
  const words = String(text ?? '').split(/\s+/).filter(Boolean);
  const lines = [];
  let line = '';
  for (let w = 0; w < words.length; w++) {
    const test = line ? `${line} ${words[w]}` : words[w];
    if (!line || ctx.measureText(test).width <= maxW) {
      line = test;
      continue;
    }
    lines.push(line);
    if (lines.length === maxLines - 1) {
      line = words.slice(w).join(' ');
      break;
    }
    line = words[w];
  }
  if (line) lines.push(line);
  return lines.slice(0, maxLines).map((l) => truncate(ctx, l, maxW));
}

// Longest straight stretch of the front (bottom) edge, as [start, end] arc lengths.
function frontRun(piece) {
  const { outline, arc, edgeStart } = piece;
  const s = edgeStart[0];
  const e = edgeStart[1];
  const y0 = outline[s].y;
  const eps = 1e-7;
  let best = [arc[s], arc[e]];
  let bestLen = -1;
  let runStart = -1;
  for (let i = s; i < e; i++) {
    const flat = Math.abs(outline[i].y - y0) < eps && Math.abs(outline[i + 1].y - y0) < eps;
    if (!flat) { runStart = -1; continue; }
    if (runStart < 0) runStart = i;
    const len = arc[i + 1] - arc[runStart];
    if (len > bestLen) { bestLen = len; best = [arc[runStart], arc[i + 1]]; }
  }
  return best;
}

function inSegment(ctx, x0, x1, draw) {
  const w = x1 - x0;
  if (w <= 4) return;
  const pad = Math.min(w * 0.06, 24);
  ctx.save();
  ctx.beginPath();
  ctx.rect(x0, 0, w, ctx.canvas.height);
  ctx.clip();
  draw((x0 + x1) / 2, w - pad * 2);
  ctx.restore();
}

function roundedRect(ctx, x, y, w, h, r) {
  const rr = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

// Transparent canvas laid out along the perimeter (u = arc / perimeter, canvas top = top of the wall),
// with a small cream label on the front edge: the wall's own photo colour shows everywhere else.
function drawPeekCanvas(piece, depth, content, theme) {
  const { perimeter } = piece;
  let W = Math.ceil((perimeter / depth) * PEEK_H);
  let H = PEEK_H;
  if (W > PEEK_MAX_W) {
    const k = PEEK_MAX_W / W;
    W = PEEK_MAX_W;
    H = Math.max(16, Math.round(PEEK_H * k));
  }
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  const sx = W / perimeter; // px per world unit along the perimeter
  const sc = H / PEEK_H; // font scale
  const fontUi = theme.fontUi || 'system-ui, sans-serif';
  const fontMono = theme.fontMono || 'ui-monospace, monospace';

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Everything goes on the longest flat stretch of the front edge (the side the visitor sees):
  // title, then the hook (up to 2 lines), then the tags if there is room.
  const [r0, r1] = frontRun(piece);
  const tags = Array.isArray(content.tags) ? content.tags.filter(Boolean).join(' · ') : '';
  const px = (n) => Math.max(6, Math.round(n * sc));
  const padX = 22; // label padding, in PEEK_H units
  const padY = 7;
  inSegment(ctx, r0 * sx, r1 * sx, (cx, maxW) => {
    const textW = maxW - 2 * padX * sc;
    const lines = [];
    ctx.font = `600 ${px(38)}px ${fontUi}`;
    lines.push({ font: ctx.font, text: truncate(ctx, content.title, textW), size: 38, alpha: 1 });
    ctx.font = `400 ${px(24)}px ${fontUi}`;
    const hookFont = ctx.font;
    for (const t of wrapLines(ctx, content.hook, textW, 2)) lines.push({ font: hookFont, text: t, size: 24, alpha: 0.85 });
    if (tags && lines.length < 3) {
      ctx.font = `400 ${px(20)}px ${fontMono}`;
      lines.push({ font: ctx.font, text: truncate(ctx, tags, textW), size: 20, alpha: 0.65 });
    }
    const gap = 6;
    const total = lines.reduce((a, l) => a + l.size * 1.12, 0) + gap * (lines.length - 1);

    // The label: just wide enough for the longest line, nearly the wall's height
    let widest = 0;
    for (const l of lines) {
      ctx.font = l.font;
      widest = Math.max(widest, ctx.measureText(l.text).width);
    }
    if (widest <= 0) return;
    const plateW = Math.min(maxW, widest + 2 * padX * sc);
    const plateH = Math.min(PEEK_H - 4, total + 2 * padY) * sc;
    roundedRect(ctx, cx - plateW / 2, (H - plateH) / 2, plateW, plateH, 9 * sc);
    ctx.fillStyle = theme.sideColor || '#efe9df';
    ctx.fill();
    ctx.lineWidth = Math.max(1, 1.5 * sc);
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.18)';
    ctx.stroke();

    ctx.fillStyle = theme.sideInk || '#17171a';
    let y = (PEEK_H - total) / 2;
    for (const l of lines) {
      const h = l.size * 1.12;
      ctx.font = l.font;
      ctx.globalAlpha = l.alpha;
      ctx.fillText(l.text, cx, (y + h / 2) * sc);
      y += h + gap;
    }
    ctx.globalAlpha = 1;
  });
  return canvas;
}

/**
 * opts: { depth, width, height, uvRect, topMaterial, sideMaterial, content, theme, anisotropy }
 * Returns a THREE.Group at (center.x, center.y, 0); see docs/ARCHITECTURE.md.
 */
export function createPieceMesh(piece, opts = {}) {
  const {
    depth = 0.2,
    width = 1,
    height = 1,
    uvRect = { u0: 0, v0: 0, u1: 1, v1: 1 },
    topMaterial,
    sideMaterial,
    content = null,
    theme = {},
    anisotropy = 1,
  } = opts;

  const group = new THREE.Group();
  group.name = `piece-${piece.index}`;
  group.position.set(piece.center.x, piece.center.y, 0);

  const topGeo = buildTopGeometry(piece, depth, width, height, uvRect);
  const top = new THREE.Mesh(topGeo, topMaterial);
  top.name = 'top';
  top.userData.pieceIndex = piece.index;

  const sideGeo = buildSideGeometry(piece, depth, { width, height, uvRect });
  const side = new THREE.Mesh(sideGeo, sideMaterial);
  side.name = 'side';
  side.userData.pieceIndex = piece.index;

  const seamLines = { pos: [], tags: [] };
  appendSeam(seamLines, piece, seamZ(depth), (k) => k);
  const seams = tintedSeams(seamLines, 'seam');
  seams.setAlphas([1, 1, 1, 1]);
  const seam = seams.lines;

  group.add(side, top, seam);

  // The label sits on the walls as a second, transparent mesh, made on first raise
  let peek = null;
  let peekMat = null;
  let peekTex = null;

  function setPeek(visible) {
    if (!content) return;
    if (visible && !peek) {
      if (typeof document === 'undefined') return;
      const canvas = drawPeekCanvas(piece, depth, content, theme || {});
      peekTex = new THREE.CanvasTexture(canvas);
      peekTex.colorSpace = THREE.SRGBColorSpace;
      peekTex.channel = 1; // the uv1 (perimeter) mapping
      peekTex.anisotropy = Math.max(1, Math.floor(anisotropy) || 1);
      peekTex.needsUpdate = true;
      peekMat = new THREE.MeshBasicMaterial({
        map: peekTex,
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      });
      peek = new THREE.Mesh(sideGeo, peekMat);
      peek.name = 'peek';
      peek.raycast = () => {}; // never pickable: the wall under it is
      group.add(peek);
    }
    if (peek) peek.visible = !!visible;
  }

  // How much of each edge's seam shows, 0-1: [bottom, right, top, left]
  function setSeamEdges(alphas) {
    seams.setAlphas(alphas);
  }

  function dispose() {
    topGeo.dispose();
    sideGeo.dispose();
    seams.dispose();
    if (peek) group.remove(peek);
    if (peekMat) peekMat.dispose();
    if (peekTex) peekTex.dispose();
    peek = null;
    peekMat = null;
    peekTex = null;
  }

  group.userData = { index: piece.index, pickables: [top, side], setPeek, setSeamEdges, dispose, top, side, seam };
  return group;
}

/**
 * A soft shadow for a lifted piece: its outline blurred (standard deviation `soft`, in world units) on
 * a transparent plane, centred like the piece's own group. The caller places it on the resting tops
 * and fades it in with material.opacity (starts at 0, hidden).
 * Returns a Mesh (userData.dispose() frees it), or null without a DOM.
 */
export function createPieceShadow(piece, { soft = 0.1 } = {}) {
  if (typeof document === 'undefined') return null;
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
  const pad = 3 * soft; // room for the blur to fade out
  const scale = SHADOW_PX / Math.max(maxX - minX + 2 * pad, maxY - minY + 2 * pad, 1e-6); // px per world unit
  const cw = Math.max(8, Math.ceil((maxX - minX + 2 * pad) * scale));
  const ch = Math.max(8, Math.ceil((maxY - minY + 2 * pad) * scale));
  const canvas = document.createElement('canvas');
  canvas.width = cw;
  canvas.height = ch;
  const ctx = canvas.getContext('2d');
  // Canvas shadows blur everywhere (ctx.filter does not): draw the shape off the canvas and let only
  // its shadow, offset back, land on it. shadowBlur is twice the standard deviation.
  const off = 2 * (cw + ch);
  ctx.shadowColor = '#000';
  ctx.shadowBlur = 2 * soft * scale;
  ctx.shadowOffsetX = off;
  ctx.fillStyle = '#000';
  ctx.beginPath();
  piece.outline.forEach((p, i) => {
    const x = (p.x - minX + pad) * scale - off;
    const y = (maxY + pad - p.y) * scale; // canvas y runs down
    if (i) ctx.lineTo(x, y);
    else ctx.moveTo(x, y);
  });
  ctx.closePath();
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.generateMipmaps = false;
  tex.minFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  const w = cw / scale;
  const h = ch / scale;
  const geo = new THREE.PlaneGeometry(w, h);
  geo.translate(minX - pad + w / 2, maxY + pad - h / 2, 0);
  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = `shadow-${piece.index}`;
  mesh.visible = false;
  mesh.raycast = () => {}; // never pickable
  mesh.userData.dispose = () => {
    geo.dispose();
    mat.dispose();
    tex.dispose();
  };
  return mesh;
}

/**
 * The ring of pieces past the grid's edges, so the puzzle looks endless when the view tilts.
 * They never move: a photo top per piece (separate meshes keep picking cheap), walls only on the
 * edges a grid piece can lift away from, and their seams in two line sets (see setSeams).
 * opts: { depth, width, height, uvRect, topMaterial, sideMaterial, cols }; cols = the grid's columns
 * Returns a THREE.Group at the origin; userData = { pickables: [Mesh, ...], setSeams(ring, borders), dispose() }.
 */
export function createRingMesh(pieces, opts = {}) {
  const {
    depth = 0.2,
    width = 1,
    height = 1,
    uvRect = { u0: 0, v0: 0, u1: 1, v1: 1 },
    topMaterial,
    sideMaterial,
    cols = 1,
  } = opts;

  const group = new THREE.Group();
  group.name = 'ring';
  const geometries = [];
  const pickables = [];

  for (const piece of pieces) {
    const geo = buildTopGeometry(piece, depth, width, height, uvRect);
    const top = new THREE.Mesh(geo, topMaterial);
    top.name = 'ring-top';
    top.position.set(piece.center.x, piece.center.y, 0);
    geometries.push(geo);
    pickables.push(top);
    group.add(top);
  }

  const walls = wallBuffers();
  const map = { width, height, uvRect };
  for (const piece of pieces) {
    for (let k = 0; k < 4; k++) {
      if (piece.nextToGrid?.[k]) appendWall(walls, piece, k, depth, map, piece.center.x, piece.center.y);
    }
  }
  if (walls.idx.length) {
    const geo = wallGeometry(walls);
    const mesh = new THREE.Mesh(geo, sideMaterial);
    mesh.name = 'ring-walls';
    geometries.push(geo);
    pickables.push(mesh);
    group.add(mesh);
  }

  // Seams: those between ring pieces in one line set that fades as a whole, and those along the grid's
  // edges in another, each point tagged with the grid piece it borders
  const z = seamZ(depth);
  const inner = { pos: [], tags: [] };
  const border = { pos: [], tags: [] };
  for (const piece of pieces) {
    const { center, nextToGrid, col, row } = piece;
    appendSeam(inner, piece, z, (k) => (nextToGrid?.[k] ? null : 0), center.x, center.y);
    appendSeam(border, piece, z, (k) => (nextToGrid?.[k] ? (row + EDGE_STEP[k][1]) * cols + col + EDGE_STEP[k][0] : null), center.x, center.y);
  }
  const seamMat = seamMaterial();
  let ringSeams = null;
  if (inner.pos.length) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(inner.pos, 3));
    ringSeams = new THREE.LineSegments(geo, seamMat);
    ringSeams.name = 'ring-seams';
    ringSeams.raycast = () => {}; // never pickable
    geometries.push(geo);
    group.add(ringSeams);
  }
  const borderSeams = tintedSeams(border, 'ring-border-seams');
  if (borderSeams) {
    let tags = 0;
    for (const t of border.tags) tags = Math.max(tags, t + 1);
    borderSeams.setAlphas(new Array(tags).fill(1));
    group.add(borderSeams.lines);
  }

  // How much shows, 0-1: ring, of the seams between ring pieces; borders[i], of those along grid piece i
  function setSeams(ring, borders) {
    const a = Math.max(0, Math.min(1, Number(ring) || 0));
    seamMat.opacity = SEAM_OPACITY * a;
    if (ringSeams) ringSeams.visible = a > 0.001;
    borderSeams?.setAlphas(borders);
  }

  function dispose() {
    for (const geo of geometries) geo.dispose();
    seamMat.dispose();
    borderSeams?.dispose();
  }

  group.userData = { pickables, setSeams, dispose };
  return group;
}
