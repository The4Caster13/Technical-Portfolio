// One 3D jigsaw piece: photo top cap, thick side walls, seam outline, lazy sneak-peek texture.
// Also the ring of fixed pieces that carries the puzzle on past the grid's edges.
import * as THREE from 'three';

const PEEK_H = 128; // canvas height in px for the side-wall texture
const PEEK_MAX_W = 4096;

function buildTopGeometry(piece, depth, width, height, uvRect) {
  const shape = new THREE.Shape(piece.outline.map((p) => new THREE.Vector2(p.x, p.y)));
  const geo = new THREE.ShapeGeometry(shape, 1);
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  const { u0 = 0, v0 = 0, u1 = 1, v1 = 1 } = uvRect || {};
  for (let i = 0; i < pos.count; i++) {
    const wx = pos.getX(i) + piece.center.x;
    const wy = pos.getY(i) + piece.center.y;
    uv.setXY(i, u0 + ((wx + width / 2) / width) * (u1 - u0), v0 + ((wy + height / 2) / height) * (v1 - v0));
  }
  uv.needsUpdate = true;
  geo.translate(0, 0, depth);
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  return geo;
}

// Appends the wall under edge k of a piece (0 bottom, 1 right, 2 top, 3 left) to `out`, moved by (ox, oy).
// Smooth normals along the edge, outward-facing triangles.
function appendWall(out, piece, k, depth, ox = 0, oy = 0) {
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
    out.pos.push(P[j].x + ox, P[j].y + oy, 0, P[j].x + ox, P[j].y + oy, depth);
    out.nor.push(nx, ny, 0, nx, ny, 0);
    out.uv.push(u, 0, u, 1);
  }
  for (let j = 0; j < m - 1; j++) {
    const b0 = base + 2 * j;
    const t0 = b0 + 1;
    const b1 = b0 + 2;
    const t1 = b0 + 3;
    out.idx.push(b0, b1, t1, b0, t1, t0);
  }
}

function wallGeometry({ pos, nor, uv, idx }) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  return geo;
}

// Four walls (one per edge), smooth normals inside each wall, outward-facing triangles.
function buildSideGeometry(piece, depth) {
  const out = { pos: [], nor: [], uv: [], idx: [] };
  for (let k = 0; k < 4; k++) appendWall(out, piece, k, depth);
  return wallGeometry(out);
}

// Seams sit just above the top cap.
const seamZ = (depth) => depth + Math.max(depth * 0.01, 0.0005);
const seamMaterial = () =>
  new THREE.LineBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.25, depthWrite: false });

function buildSeamGeometry(piece, z) {
  const pts = [];
  for (const p of piece.outline) pts.push(p.x, p.y, z);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  return geo;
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

// Canvas laid out along the perimeter: u = arc / perimeter, canvas top = top of the wall.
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

  ctx.fillStyle = theme.sideColor || '#efe9df';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.14)';
  const lw = Math.max(1, Math.round(3 * sc));
  ctx.fillRect(0, 0, W, lw);
  ctx.fillRect(0, H - lw, W, lw);

  ctx.fillStyle = theme.sideInk || '#17171a';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Everything goes on the longest flat stretch of the front edge (the side the visitor sees):
  // title, then the hook (up to 2 lines), then the tags if there is room.
  const [r0, r1] = frontRun(piece);
  const tags = Array.isArray(content.tags) ? content.tags.filter(Boolean).join(' · ') : '';
  const px = (n) => Math.max(6, Math.round(n * sc));
  inSegment(ctx, r0 * sx, r1 * sx, (cx, maxW) => {
    const lines = [];
    ctx.font = `600 ${px(38)}px ${fontUi}`;
    lines.push({ font: ctx.font, text: truncate(ctx, content.title, maxW), size: 38, alpha: 1 });
    ctx.font = `400 ${px(24)}px ${fontUi}`;
    const hookFont = ctx.font;
    for (const t of wrapLines(ctx, content.hook, maxW, 2)) lines.push({ font: hookFont, text: t, size: 24, alpha: 0.85 });
    if (tags && lines.length < 3) {
      ctx.font = `400 ${px(20)}px ${fontMono}`;
      lines.push({ font: ctx.font, text: truncate(ctx, tags, maxW), size: 20, alpha: 0.65 });
    }
    const gap = 6;
    const total = lines.reduce((a, l) => a + l.size * 1.12, 0) + gap * (lines.length - 1);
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

  const sideGeo = buildSideGeometry(piece, depth);
  const side = new THREE.Mesh(sideGeo, sideMaterial);
  side.name = 'side';
  side.userData.pieceIndex = piece.index;

  const seamGeo = buildSeamGeometry(piece, seamZ(depth));
  const seamMat = seamMaterial();
  const seam = new THREE.LineLoop(seamGeo, seamMat);
  seam.name = 'seam';
  seam.raycast = () => {}; // never pickable

  group.add(side, top, seam);

  let peekMat = null;
  let peekTex = null;

  function setPeek(visible) {
    if (!content) return;
    if (visible) {
      if (!peekMat) {
        if (typeof document === 'undefined') return;
        const canvas = drawPeekCanvas(piece, depth, content, theme || {});
        peekTex = new THREE.CanvasTexture(canvas);
        peekTex.colorSpace = THREE.SRGBColorSpace;
        peekTex.anisotropy = Math.max(1, Math.floor(anisotropy) || 1);
        peekTex.needsUpdate = true;
        peekMat = new THREE.MeshStandardMaterial({ map: peekTex, roughness: 0.85, metalness: 0 });
      }
      side.material = peekMat;
    } else {
      side.material = sideMaterial;
    }
  }

  function setSeamOpacity(a) {
    const v = Math.max(0, Math.min(1, Number(a) || 0));
    seamMat.opacity = v;
    seam.visible = v > 0.001;
  }

  function dispose() {
    side.material = sideMaterial;
    topGeo.dispose();
    sideGeo.dispose();
    seamGeo.dispose();
    seamMat.dispose();
    if (peekMat) peekMat.dispose();
    if (peekTex) peekTex.dispose();
    peekMat = null;
    peekTex = null;
  }

  group.userData = { index: piece.index, pickables: [top, side], setPeek, setSeamOpacity, dispose, top, side, seam };
  return group;
}

/**
 * The ring of pieces past the grid's edges, so the puzzle looks endless when the view tilts.
 * They never move: a photo top per piece (separate meshes keep picking cheap), walls only on the
 * edges a grid piece can lift away from, and all their seams in one line set.
 * opts: { depth, width, height, uvRect, topMaterial, sideMaterial }
 * Returns a THREE.Group at the origin; userData = { pickables: [Mesh, ...], dispose() }.
 */
export function createRingMesh(pieces, opts = {}) {
  const {
    depth = 0.2,
    width = 1,
    height = 1,
    uvRect = { u0: 0, v0: 0, u1: 1, v1: 1 },
    topMaterial,
    sideMaterial,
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

  const walls = { pos: [], nor: [], uv: [], idx: [] };
  for (const piece of pieces) {
    for (let k = 0; k < 4; k++) {
      if (piece.nextToGrid?.[k]) appendWall(walls, piece, k, depth, piece.center.x, piece.center.y);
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

  const seamMat = seamMaterial();
  const z = seamZ(depth);
  const pts = [];
  for (const { outline, center } of pieces) {
    for (let i = 0; i < outline.length; i++) {
      const a = outline[i];
      const b = outline[(i + 1) % outline.length];
      pts.push(a.x + center.x, a.y + center.y, z, b.x + center.x, b.y + center.y, z);
    }
  }
  if (pts.length) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    const seams = new THREE.LineSegments(geo, seamMat);
    seams.name = 'ring-seams';
    seams.raycast = () => {}; // never pickable
    geometries.push(geo);
    group.add(seams);
  }

  function dispose() {
    for (const geo of geometries) geo.dispose();
    seamMat.dispose();
  }

  group.userData = { pickables, dispose };
  return group;
}
