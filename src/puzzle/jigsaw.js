// Grid choice and jigsaw piece outlines. Pure JS (no three.js).
// World units: puzzle centred on the origin, +x right, +y up. Row 0 is the TOP row.

const SAMPLES = 11; // points per spline segment

// Tab template, in units of the tab scale (about min(cellW, cellH)).
// x runs along the edge (0 = tab centre); y is the bulge (positive = left of travel).
const TAB = [
  [-0.14, 0.0], // leaves the edge line
  [-0.10, 0.075], // neck, left
  [-0.16, 0.187], // head, left
  [0.0, 0.28], // head, top
  [0.16, 0.187], // head, right
  [0.10, 0.075], // neck, right
  [0.14, 0.0], // back on the edge line
];
const JITTER = 0.012;
const TAB_HALF_EXTENT = 0.16 + JITTER;
const TAB_HEIGHT = 0.28 + JITTER;

export function mulberry32(seed) {
  let a = (Math.floor(Number(seed) || 0) ^ 0x9e3779b9) >>> 0;
  return function rand() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Mixes integers into one 32-bit seed (FNV-1a steps, then the murmur3 finaliser).
function hash32(...values) {
  let h = 0x811c9dc5;
  for (const v of values) {
    h = Math.imul(h ^ (v | 0), 0x01000193);
    h ^= h >>> 13;
  }
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return h >>> 0;
}

function ringCells(ring) {
  const n = (v) => Math.max(0, Math.floor(Number(v) || 0));
  return { left: n(ring?.left), right: n(ring?.right), top: n(ring?.top), bottom: n(ring?.bottom) };
}

/**
 * Pick a grid for a viewport aspect ratio.
 * - grid object -> returned as is
 * - count -> near-square grid with cols*rows >= count and at most one incomplete row
 * - otherwise cols, rows in 1..8 with minPieces <= cols*rows <= maxPieces, pieces as square as possible
 */
export function computeGrid(aspect, { grid = 'auto', minPieces = 10, maxPieces = 15, count = null } = {}) {
  if (grid && typeof grid === 'object' && Number(grid.cols) > 0 && Number(grid.rows) > 0) {
    return { cols: Math.max(1, Math.round(Number(grid.cols))), rows: Math.max(1, Math.round(Number(grid.rows))) };
  }
  const a = Number.isFinite(aspect) && aspect > 0 ? aspect : 1;
  const shapeCost = (cols, rows) => Math.abs(Math.log((a * rows) / cols));

  if (count != null && Number(count) > 0) {
    const n = Math.max(1, Math.round(Number(count)));
    let best = null;
    for (let cols = 1; cols <= n; cols++) {
      const rows = Math.ceil(n / cols); // so cols*rows - n < cols: at most one incomplete row
      const waste = cols * rows - n;
      const cost = shapeCost(cols, rows) + 0.35 * waste;
      if (!best || cost < best.cost - 1e-9) best = { cols, rows, cost };
    }
    return { cols: best.cols, rows: best.rows };
  }

  const lo = Math.max(1, Math.round(Number(minPieces) || 1));
  const hi = Math.max(lo, Math.round(Number(maxPieces) || lo));
  let best = null;
  for (let cols = 1; cols <= 8; cols++) {
    for (let rows = 1; rows <= 8; rows++) {
      const n = cols * rows;
      if (n < lo || n > hi) continue;
      const cost = shapeCost(cols, rows);
      const tie = Math.abs(n - 12);
      if (!best || cost < best.cost - 1e-9 || (Math.abs(cost - best.cost) <= 1e-9 && tie < best.tie)) {
        best = { cols, rows, cost, tie };
      }
    }
  }
  if (best) return { cols: best.cols, rows: best.rows };

  // Nothing in range fits an 8x8 search: take the count closest to the range, then the best shape.
  for (let cols = 1; cols <= 8; cols++) {
    for (let rows = 1; rows <= 8; rows++) {
      const n = cols * rows;
      const miss = n < lo ? lo - n : n > hi ? n - hi : 0;
      const cost = shapeCost(cols, rows);
      if (!best || miss < best.miss || (miss === best.miss && cost < best.cost)) best = { cols, rows, miss, cost };
    }
  }
  return { cols: best.cols, rows: best.rows };
}

function randomParams(rand, offCenter = false) {
  const sign = rand() < 0.5 ? -1 : 1;
  // Horizontal edges put the tab off to one side so every piece's front edge keeps a long
  // flat stretch for the sneak-peek text. Vertical edges keep it near the middle.
  const shift = offCenter
    ? (rand() < 0.5 ? -1 : 1) * (0.19 + rand() * 0.03)
    : (rand() * 2 - 1) * 0.06;
  const size = 1 + (rand() * 2 - 1) * 0.1;
  const last = TAB.length - 1;
  const jx = TAB.map((_, i) => (i === 0 || i === last ? 0 : (rand() * 2 - 1) * JITTER));
  const jy = TAB.map((_, i) => (i === 0 || i === last ? 0 : (rand() * 2 - 1) * JITTER));
  return { sign, shift, size, jx, jy };
}

// Centripetal Catmull-Rom segment from p1 to p2 (Barry-Goldman form).
function catmullRom(p0, p1, p2, p3, n, includeStart, out) {
  const knot = (a, b) => Math.max(1e-9, Math.sqrt(Math.hypot(b[0] - a[0], b[1] - a[1])));
  const t0 = 0;
  const t1 = t0 + knot(p0, p1);
  const t2 = t1 + knot(p1, p2);
  const t3 = t2 + knot(p2, p3);
  const mix = (a, b, ta, tb, t) => {
    const w = (t - ta) / (tb - ta);
    return [a[0] + (b[0] - a[0]) * w, a[1] + (b[1] - a[1]) * w];
  };
  for (let i = includeStart ? 0 : 1; i <= n; i++) {
    if (i === 0) { out.push([p1[0], p1[1]]); continue; }
    if (i === n) { out.push([p2[0], p2[1]]); continue; }
    const t = t1 + ((t2 - t1) * i) / n;
    const A1 = mix(p0, p1, t0, t1, t);
    const A2 = mix(p1, p2, t1, t2, t);
    const A3 = mix(p2, p3, t2, t3, t);
    const B1 = mix(A1, A2, t0, t2, t);
    const B2 = mix(A2, A3, t1, t3, t);
    out.push(mix(B1, B2, t1, t2, t));
  }
}

function dedupe(pts) {
  const out = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    const p = pts[i];
    const q = out[out.length - 1];
    if (Math.hypot(p.x - q.x, p.y - q.y) > 1e-10) out.push(p);
    else if (i === pts.length - 1) out[out.length - 1] = p; // keep the exact end point
  }
  return out;
}

// Points from A to B (inclusive). params null -> straight edge.
function makeEdge(A, B, params, s, tabSize, perp) {
  const straight = () => [{ x: A.x, y: A.y }, { x: B.x, y: B.y }];
  if (!params) return straight();
  const dx = B.x - A.x;
  const dy = B.y - A.y;
  const L = Math.hypot(dx, dy);
  if (L <= 1e-12) return straight();
  const ux = dx / L;
  const uy = dy / L;
  const nx = -uy; // left of travel
  const ny = ux;
  const tc = L * (0.5 + params.shift);
  let k = s * tabSize * params.size;
  const kAlong = (Math.min(tc, L - tc) - 0.12 * L) / TAB_HALF_EXTENT; // stay clear of the corners
  const kPerp = (0.42 * perp) / TAB_HEIGHT; // stay clear of the opposite edge
  k = Math.max(0, Math.min(k, kAlong, kPerp));
  if (k <= 1e-9) return straight();

  const ctrl = TAB.map(([x, y], i) => [tc + (x + params.jx[i]) * k, (y + params.jy[i]) * k * params.sign]);
  const all = [[0, 0], ...ctrl, [L, 0]];
  const local = [[0, 0]];
  for (let i = 1; i <= all.length - 3; i++) {
    catmullRom(all[i - 1], all[i], all[i + 1], all[i + 2], SAMPLES, i === 1, local);
  }
  local.push([L, 0]);
  const pts = local.map(([along, off]) => ({ x: A.x + ux * along + nx * off, y: A.y + uy * along + ny * off }));
  pts[0] = { x: A.x, y: A.y };
  pts[pts.length - 1] = { x: B.x, y: B.y };
  return dedupe(pts);
}

/**
 * Build every piece outline for a cols x rows puzzle of width x height world units.
 * `ring: { left, right, top, bottom }` adds that many extra cells past each edge of the grid, so the
 * cut carries on beyond it: the grid's own border edges get tabs, and only the ring's outer edge is straight.
 * Outline: counter-clockwise, relative to the piece centre, starting at the bottom-left corner
 * (bottom edge left->right, right edge bottom->top, top edge right->left, left edge top->bottom).
 */
export function buildLayout({ cols, rows, width, height, seed = 7, tabSize = 1, ring = null }) {
  cols = Math.max(1, Math.floor(Number(cols) || 1));
  rows = Math.max(1, Math.floor(Number(rows) || 1));
  width = Number(width) > 0 ? Number(width) : 1;
  height = Number(height) > 0 ? Number(height) : 1;
  const ts = Number.isFinite(Number(tabSize)) ? Math.max(0, Number(tabSize)) : 1;
  const extra = ringCells(ring);
  const cellW = width / cols;
  const cellH = height / rows;
  const s = Math.min(cellW, cellH);
  const gx = (j) => -width / 2 + j * cellW; // vertical grid line j (0 = left edge of the grid)
  const gy = (k) => height / 2 - k * cellH; // horizontal grid line k (0 = top edge of the grid)

  // Cells span columns c0..c1-1 and rows r0..r1-1; the grid itself is columns 0..cols-1, rows 0..rows-1.
  const c0 = -extra.left;
  const c1 = cols + extra.right;
  const r0 = -extra.top;
  const r1 = rows + extra.bottom;
  const inGrid = (r, c) => r >= 0 && r < rows && c >= 0 && c < cols;

  // The grid's inner edges take their tabs from one seeded sequence, in the same order as without a ring,
  // so the grid keeps its cut whatever the ring's size. Every other edge gets a seed of its own.
  const gridTabs = new Map();
  if (ts > 0) {
    const rand = mulberry32(seed);
    for (let k = 1; k < rows; k++) for (let c = 0; c < cols; c++) gridTabs.set(`h${k},${c}`, randomParams(rand, true));
    for (let r = 0; r < rows; r++) for (let j = 1; j < cols; j++) gridTabs.set(`v${r},${j}`, randomParams(rand));
  }
  const seedInt = Math.floor(Number(seed) || 0);

  // Horizontal edges run left -> right, vertical edges bottom -> top (canonical directions).
  const hEdges = new Map();
  for (let k = r0; k <= r1; k++) {
    for (let c = c0; c < c1; c++) {
      const tabbed = ts > 0 && k > r0 && k < r1;
      const params = tabbed ? gridTabs.get(`h${k},${c}`) || randomParams(mulberry32(hash32(seedInt, 1, k, c)), true) : null;
      hEdges.set(`${k},${c}`, makeEdge({ x: gx(c), y: gy(k) }, { x: gx(c + 1), y: gy(k) }, params, s, ts, cellH));
    }
  }
  const vEdges = new Map();
  for (let r = r0; r < r1; r++) {
    for (let j = c0; j <= c1; j++) {
      const tabbed = ts > 0 && j > c0 && j < c1;
      const params = tabbed ? gridTabs.get(`v${r},${j}`) || randomParams(mulberry32(hash32(seedInt, 2, r, j))) : null;
      vEdges.set(`${r},${j}`, makeEdge({ x: gx(j), y: gy(r + 1) }, { x: gx(j), y: gy(r) }, params, s, ts, cellW));
    }
  }

  const makePiece = (r, c) => {
    const cx = gx(c) + cellW / 2;
    const cy = gy(r) - cellH / 2;
    const edges = [
      hEdges.get(`${r + 1},${c}`), // bottom (front), left -> right
      vEdges.get(`${r},${c + 1}`), // right, bottom -> top
      hEdges.get(`${r},${c}`).slice().reverse(), // top (back), right -> left
      vEdges.get(`${r},${c}`).slice().reverse(), // left, top -> bottom
    ];
    const outline = [];
    const edgeStart = [];
    for (const e of edges) {
      edgeStart.push(outline.length);
      for (let i = 0; i < e.length - 1; i++) outline.push({ x: e[i].x - cx, y: e[i].y - cy });
    }
    const n = outline.length;
    const arc = new Float32Array(n);
    let acc = 0;
    for (let i = 1; i < n; i++) {
      acc += Math.hypot(outline[i].x - outline[i - 1].x, outline[i].y - outline[i - 1].y);
      arc[i] = acc;
    }
    const perimeter = acc + Math.hypot(outline[0].x - outline[n - 1].x, outline[0].y - outline[n - 1].y);
    return { col: c, row: r, center: { x: cx, y: cy }, outline, edgeStart, arc, perimeter };
  };

  const pieces = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) pieces.push({ index: r * cols + c, ...makePiece(r, c) });
  }

  // Ring pieces, row by row. nextToGrid[k] is true when edge k (bottom, right, top, left) borders a grid piece.
  const ringPieces = [];
  for (let r = r0; r < r1; r++) {
    for (let c = c0; c < c1; c++) {
      if (inGrid(r, c)) continue;
      ringPieces.push({
        index: -1,
        ...makePiece(r, c),
        nextToGrid: [inGrid(r + 1, c), inGrid(r, c + 1), inGrid(r - 1, c), inGrid(r, c - 1)],
      });
    }
  }
  return { cols, rows, width, height, cellW, cellH, pieces, ring: extra, ringPieces };
}
