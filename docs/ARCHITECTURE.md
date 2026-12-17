# Architecture

No build step. Plain ES modules plus Three.js r187, vendored in `vendor/three/` and mapped by an import map in `index.html` (`"three": "./vendor/three/three.module.js"`). Run locally with `npm run dev` (zero-dependency static server in `scripts/serve.mjs`). Settings live in `src/config.js`, content in `src/content/projects.js`.

## Folders

```
index.html                 import map, fonts, #stage, UI roots
src/main.js                app controller (levels, routing, render loop)
src/config.js              site text, photo locations, puzzle feel, theme
src/content/projects.js    project data (placeholders for now)
src/core/tween.js          tweens + easing
src/core/emitter.js        tiny event emitter
src/puzzle/jigsaw.js       grid choice + jigsaw outlines
src/puzzle/photo.js        photo loading with extension fallbacks + placeholder, photo past its edges
src/puzzle/pieceMesh.js    3D piece (photo top, thick side walls, sneak-peek texture), ring of fixed pieces
src/puzzle/PuzzleView.js   scene, camera, picking, lift / tilt / zoom
src/ui/*.js                nav, intro text, open button, section panel, fader
src/styles.css
images/background/         main photo (background.jpg / .png / ...)
images/projects/<slug>/    cover photo for each project's own puzzle (cover.jpg / ...)
vendor/three/              three.module.js + three.core.js (r187)
scripts/serve.mjs          local static server
```

## World conventions (Three.js)

- The puzzle lies in the XY plane, centred on the origin. +x right, +y up, +z toward the camera at rest.
- Puzzle height is always 10 world units; width = 10 x viewport aspect, so it exactly covers the screen.
- Grid is `cols x rows`; `cellW = width / cols`, `cellH = height / rows`. Row 0 is the TOP row. Piece index = `row * cols + col` (reading order).
- A ring of fixed, never-clickable pieces carries the cut on past the grid's edges, so the puzzle looks endless when the view tilts. Ring cells have row/col < 0 or >= rows/cols, and index -1.
- Thickness `depth = settings.thickness * min(cellW, cellH)`. Pieces occupy z in [0, depth]. The dark slot plane sits at z = -0.002, one cell wider than the grid on each side.
- The "front" side of a piece is the side facing -y (its bottom edge in the photo). The camera tilts toward -y, so the front side is the one the visitor sees. The sneak peek is printed there.

## Module contracts

### src/core/tween.js
- `export const ease = { linear, outCubic, inOutCubic, inCubic, outBack }` (t in [0,1] -> [0,1])
- `export class Tweener { add({ duration, ease, onUpdate(t), onComplete }) -> { cancel() }; update(dtSeconds); clear() }` (duration in ms; duration 0 completes on next update)
- `export const lerp = (a, b, t) => a + (b - a) * t`

### src/core/emitter.js
- `export class Emitter { on(evt, fn) -> unsubscribe; off(evt, fn); emit(evt, ...args) }`

### src/puzzle/jigsaw.js
`computeGrid(aspect, { grid = 'auto', minPieces = 10, maxPieces = 15, count = null })` -> `{ cols, rows }`
- `grid` object -> returned as is.
- `count` set -> near-square grid with cols*rows >= count and at most one incomplete row; pieces past `count` are fillers.
- otherwise: cols, rows in 1..8 with minPieces <= cols*rows <= maxPieces, minimising |ln(aspect*rows/cols)|; ties go to the count closer to 12.

`buildLayout({ cols, rows, width, height, seed = 7, tabSize = 1, ring = null })` ->
```
{ cols, rows, width, height, cellW, cellH,
  pieces: [{
    index, col, row,
    center: { x, y },            // centre of the piece's cell, world units
    outline: [{ x, y }, ...],    // counter-clockwise, RELATIVE to center, no repeated end point
    edgeStart: [i0, i1, i2, i3], // outline indices where the bottom(front), right, top(back), left edges begin (i0 = 0)
    arc: Float32Array,           // cumulative arc length at each outline point (arc[0] = 0)
    perimeter                    // total length including the closing segment
  }],
  ring: { left, right, top, bottom },  // extra cells past each edge of the grid (all 0 without a ring)
  ringPieces: [{ ...same fields, index: -1, nextToGrid: [bottom, right, top, left] }] }  // nextToGrid[k]: edge k borders a grid piece
```
`ring` adds that many cells past each edge of the grid. Ring pieces are cut like the rest and carry the puzzle on past the screen.
Outline order: start at the bottom-left corner; bottom edge left->right, right edge bottom->top, top edge right->left, left edge top->bottom. Only the outer edge of the whole cut (the ring's, or the grid's when there is no ring) is straight. Every other edge has one seeded tab curve shared exactly by both neighbours (tab on one, matching blank on the other). The grid's inner edges draw their tabs from one `mulberry32(seed)` sequence, so the grid keeps the same cut whatever the ring; every other edge has its own seed (hash of seed and position), so ring edges don't change when the ring grows. Tab size scales with min(cellW, cellH) * tabSize. Horizontal edges place the tab 19-22% of the edge away from the middle (random side), so every piece's front edge keeps a long flat stretch (about 55-60% of the edge) for the sneak peek; vertical edges keep the tab near the middle.

### src/puzzle/photo.js
- `async loadPhoto({ folder, baseName, extensions, placeholderLabel = '', hue = 18 })` -> `{ texture, width, height, isPlaceholder, url }`. Tries `${folder}${baseName}.${ext}` in order (THREE.TextureLoader). `texture.colorSpace = THREE.SRGBColorSpace`. If none loads, returns a CanvasTexture placeholder (about 2400x1500, a flat-colour landscape illustration tinted by `hue`, with `placeholderLabel` written small near the bottom). Never throws.
- `coverUvRect(imageAspect, targetAspect)` -> `{ u0, v0, u1, v1 }`: CSS `background-size: cover`, centred.
- Photos use `MirroredRepeatWrapping`, so the ring pieces (UVs outside 0..1) show the photo mirrored past its edges, with no seam.
- `extendPastEdges(material)` -> `material`: patches the material's `map_fragment` so that, above the photo's top edge (v > 1), the mirror image fades into a blur of the top edge (mip 6) by v = 1.3. A sky carries on instead of the scene coming back upside down. No effect on UVs inside the photo.

### src/puzzle/pieceMesh.js
`createPieceMesh(piece, opts)` -> `THREE.Group`
opts: `{ depth, width, height, uvRect, topMaterial, sideMaterial, content, theme, anisotropy }`
- `group.position = (center.x, center.y, 0)`.
- Children: top cap at z = depth (UVs: world position -> photo via uvRect and puzzle width/height; uses the shared `topMaterial`), side walls for z in [0, depth] (u = arc / perimeter, v = 0 at z = 0 and 1 at z = depth; smooth normals within each of the 4 edges; shared `sideMaterial`), and a faint seam outline (LineLoop) just above the top cap.
- `group.userData = { index, pickables: [Mesh, ...], setPeek(visible), setSeamOpacity(a), dispose() }`
- `setPeek(true)` swaps the side walls to a per-piece material (created lazily) whose CanvasTexture prints `content.title`, `content.hook` (up to 2 lines) and `content.tags` (if there is room) on the longest flat stretch of the front (bottom) edge, in theme.fontUi / theme.fontMono, colours theme.sideColor / theme.sideInk. The other walls stay plain. `setPeek(false)` restores `sideMaterial`. No-op when content is null.
- `dispose()` frees this piece's geometries and its own peek material/texture (never the shared materials).

`createRingMesh(ringPieces, opts)` -> `THREE.Group` at the origin
opts: `{ depth, width, height, uvRect, topMaterial, sideMaterial }`
- One photo top per ring piece (separate meshes, so picking only tests the pieces under the ray), side walls only on edges where `nextToGrid` is true (the walls a lifted grid piece uncovers), and every ring seam in one LineSegments (not pickable). Same UV mapping and seam look as grid pieces.
- `group.userData = { pickables: [Mesh, ...], dispose() }`. `dispose()` frees the ring's geometries and seam material (never the shared materials).

### src/puzzle/PuzzleView.js
```js
export class PuzzleView extends Emitter {
  constructor({ renderer, texture, imageSize: { width, height }, items, settings, theme, pieceCount = null, width, height })
  scene; camera;          // THREE.Scene, THREE.PerspectiveCamera
  raisedIndex;            // -1 when none
  update(dt)              // seconds; advances tweens; call every frame
  resize(width, height)   // CSS px; rebuilds for the new aspect, drops any raised piece
  pick(clientX, clientY, rect) -> index | -1   // rect = canvas.getBoundingClientRect()
  click(clientX, clientY, rect)               // raise / drop logic below
  hover(clientX, clientY, rect) -> index | -1 // small hover lift on resting pieces
  raise(index); drop();
  getRaisedAnchor() -> { x, y } | null         // CSS px relative to the canvas: bottom-centre just under the raised piece
  diveIn() -> Promise<void>                    // camera flies into the raised piece until it fills the screen
  reset()                                      // instantly drop everything, camera to rest
  dispose()                                    // frees what it created (NOT the texture or renderer)
}
```
- Events: `'raise' (index, item)`, `'drop' (index)`, `'settle' (index)` when the camera finishes moving to a raised piece.
- `items` in reading order; `items[i]` = `{ title, hook, tags }`, or null/undefined for an inert piece (click gives a tiny bounce, no events).
- `settings` = `config.puzzle` merged with `config.projectPuzzle` for inner puzzles; `theme` = `config.theme`.
- Camera: PerspectiveCamera fov 35. Rest: straight down, positioned so the top surface (z = depth) exactly fills the viewport.
- Click a resting piece: it lifts by `settings.lift * min(cellW, cellH)` over `liftMs`; the camera tilts back `tiltDeg` (moves toward -y) and moves `zoom`x closer, centred on the raised piece, over `cameraMs`. Peek texture swapped on at the start.
- Click another piece while one is raised: the old one drops, the new one rises, the camera re-centres.
- Click the raised piece again, or empty space: it drops and the camera returns to rest; peek swapped off after landing.
- Ring: built with the layout (and rebuilt on resize). Its size per side is worked out from the camera: rays through the four screen corners, for every pose from rest to each grid piece raised (5 steps along each move), are cast onto the top surface. Each side then gets enough cells to cover that, plus 1 spare cell, minimum 1, maximum 10 (also used if a pose could see the horizon). At rest the grid still exactly fills the screen; only ring tabs poke in at the edges.
- Picking: ring meshes are in the raycast so they hide anything behind them, but a ring hit always returns -1. So the ring never shows the pointer cursor, never bounces, and clicking it counts as clicking empty space.
- Lighting: tops are unlit (MeshBasicMaterial) so the photo keeps its true colours; side walls are lit (MeshStandardMaterial + ambient + a key light from the front).
- `prefers-reduced-motion: reduce` -> durations x 0.3.

### UI (src/ui)
- `nav.js`: `createNav({ name, onHome })` -> `{ el, setTrail(title | null) }`. Fixed top bar over the photo: wordmark (click = home), breadcrumb `Home / <title>` when inside a project, Home button on the right. The bar itself is pointer-events: none; only its links/buttons take clicks.
- `intro.js`: `createIntro()` -> `{ el, set({ eyebrow, title, subtitle, hint }), show(), hide() }`. Centred text over the photo, pointer-events: none.
- `openButton.js`: `createOpenButton({ onClick })` -> `{ el, show(label), hide(), setPosition(x, y) }`. Pill button whose top-centre sits at (x, y) CSS px (plus a small gap), clamped inside the viewport.
- `panel.js`: `createPanel({ onClose })` -> `{ el, open({ eyebrow, title, body: string[], bullets?: string[], links?: [{ label, url }], image? }), close(), isOpen() }`. Side panel on desktop, bottom sheet on phones.
- `fader.js`: `createFader(color)` -> `{ el, to(opacity, ms) -> Promise }`. Full-screen colour layer for level transitions.

### src/main.js
1. Renderer: antialias, pixelRatio <= 2, outputColorSpace sRGB, NoToneMapping, clear colour theme.pageBg; canvas inside `#stage`.
2. Await fonts (`document.fonts.load` for the theme fonts, 2.5 s timeout) so canvas text uses them.
3. Load the home photo (`loadPhoto(config.photo)`); build the home PuzzleView with `items = projects.map(p => ({ title, hook, tags }))`.
4. One rAF loop: `active.update(dt)`, render `active.scene` / `active.camera`, place the open button at `active.getRaisedAnchor()`.
5. Canvas pointer events -> active view (`click`; `hover` sets cursor: pointer).
6. Home level: 'raise' -> intro.hide(), openButton.show('Open project'); 'drop' -> intro.show(), openButton.hide().
7. Open project: `await view.diveIn()` -> `fader.to(1)` -> load `images/projects/<slug>/cover.*` -> project PuzzleView (items = sections -> `{ title, hook: peek, tags: [] }`, `pieceCount = sections.length`, settings = `{ ...config.puzzle, ...config.projectPuzzle }`) -> nav.setTrail(title), intro.set(project) -> `fader.to(0)`. Route `#/<slug>`.
8. Project level: button 'Open section' -> panel.open(section). Home button / wordmark / browser back -> `fader.to(1)` -> dispose project view and its texture -> home `view.reset()` -> nav.setTrail(null) -> `fader.to(0)`. On the home level, Home just drops the raised piece.
9. Resize (debounced 150 ms) -> renderer.setSize + active.resize.
10. Esc closes the panel, otherwise drops the raised piece. Loading with `#/<slug>` opens that project directly. A visually hidden list of project buttons for keyboard and screen-reader users.

### src/content/projects.js
`export default [{ slug, title, hook, tags: [], year, links: [{ label, url }], sections: [{ id, title, peek, body: [], bullets?: [], links?: [], image? }] }]`. 15 placeholders (`project-01` ... `project-15`), 6 sections each: Overview, Problem, How it works, Tech stack, Results, Links.
