# Architecture

No build step. Plain ES modules plus Three.js r187, vendored in `vendor/three/` and mapped by an import map in `index.html` (`"three": "./vendor/three/three.module.js"`). Run locally with `npm run dev` (zero-dependency static server in `scripts/serve.mjs`). Settings, and the About and Contact text, live in `src/config.js`; the projects live in `src/content/projects.js`.

## Folders

```
index.html                 import map, fonts, #stage, UI roots
favicon.svg                tab icon
src/main.js                app controller (levels, routing, reading progress, render loop)
src/config.js              site text, About and Contact, project areas, photo locations, puzzle feel, theme
src/content/projects.js    project data (placeholders for now)
src/core/tween.js          tweens + easing
src/core/emitter.js        tiny event emitter
src/core/stepThrough.js    idle timer that walks the centre text through the home pieces
src/core/progress.js       which projects this browser has opened (localStorage only)
src/puzzle/jigsaw.js       grid choice + jigsaw outlines
src/puzzle/photo.js        photo loading with extension fallbacks + placeholder, photo past its edges
src/puzzle/pieceMesh.js    3D piece (photo top, photo-coloured side walls, front-edge label, seams that fade edge by edge), ring of fixed pieces, lifted piece's shadow
src/puzzle/PuzzleView.js   scene, camera, picking, lift / tilt / zoom, view inset, seams
src/ui/*.js                nav (with the read counter), intro text, info card, About and Contact labels, side panel (chapters, About, Contact, list of projects), closing card, fader
src/styles.css
images/background/         main photo (background.webp / .jpg / ...) and its small preview (background-preview.jpg)
images/projects/<slug>/    cover photo for each project's own puzzle (the file its cover field names)
vendor/three/              three.module.js + three.core.js (r187)
scripts/serve.mjs          local static server
```

## World conventions (Three.js)

- The puzzle lies in the XY plane, centred on the origin. +x right, +y up, +z toward the camera at rest.
- Puzzle height is always 10 world units; width = 10 x viewport aspect, so it exactly covers the screen.
- Grid is `cols x rows`; `cellW = width / cols`, `cellH = height / rows`. Row 0 is the TOP row. Piece index = `row * cols + col` (reading order).
- A ring of fixed, never-clickable pieces carries the cut on past the grid's edges, so the puzzle looks endless when the view tilts. Ring cells have row/col < 0 or >= rows/cols, and index -1.
- Thickness `depth = settings.thickness * min(cellW, cellH)`. Pieces occupy z in [0, depth]. The floor sits at z = -0.002, one cell wider than the grid on each side: the photo again, dim and blurred, lined up with the pieces above, seen through the hole a raised piece leaves.
- The "front" side of a piece is the side facing -y (its bottom edge in the photo). The camera tilts toward -y, so the front side is the one the visitor sees. The sneak-peek label sits there.

## Module contracts

### src/core/tween.js
- `export const ease = { linear, outCubic, inOutCubic, inCubic, outBack }` (t in [0,1] -> [0,1])
- `export class Tweener { add({ duration, ease, onUpdate(t), onComplete }) -> { cancel() }; update(dtSeconds); clear() }` (duration in ms; duration 0 completes on next update)
- `export const lerp = (a, b, t) => a + (b - a) * t`

### src/core/emitter.js
- `export class Emitter { on(evt, fn) -> unsubscribe; off(evt, fn); emit(evt, ...args) }`

### src/core/stepThrough.js
- `createStepThrough({ count, canRun, show, firstMs = 4000, idleMs = 4000, stepMs = 3500, restMs = 4000 })` -> `{ start(delay = firstMs), stop(), poke() }`. Times in ms, as numbers or functions that return one.
- After `start()` it waits `delay`, then calls `show(0)`, `show(1)` ... `show(count() - 1)`, `stepMs` apart, then `show(-1)` and waits `restMs` before the next round.
- `poke()` (called on any input) puts the next step `idleMs` away; the steps then carry on from where they were. While `canRun()` is false it checks again every `idleMs` without stepping.

### src/core/progress.js
- `createProgress(slugs, storage = localStorage)` -> `{ has(slug), add(slug) -> bool, hasPage(name), addPage(name) -> bool, clear(), read, total, complete }`. `add` and `addPage` return true only when the project or page is new.
- Kept in this browser only, under the localStorage key `portfolio-progress` as `{ projects: [slug, ...], pages: ['about', 'contact'] }`, and sent nowhere. Saved slugs that aren't in `slugs` are dropped on load, so a project added later starts unread.
- `complete` is true once every slug is read (never with no projects). Where storage is blocked or full, progress lasts until the page closes.
- It doesn't import three.js, so Node tests can import it.

### src/puzzle/jigsaw.js
`computeGrid(aspect, { grid = 'auto', minPieces = 10, maxPieces = 15, count = null })` -> `{ cols, rows }`
- `grid` object -> returned as is.
- `count` set -> near-square grid with cols*rows >= count and at most one incomplete row; PuzzleView leaves the extra pieces blank.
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
- `async loadPhoto({ folder, baseName, extensions, placeholderLabel = '', hue = 18, placeholder = true })` -> `{ texture, width, height, isPlaceholder, url }`. Tries `${folder}${baseName}.${ext}` in order (THREE.TextureLoader). `texture.colorSpace = THREE.SRGBColorSpace`. If none loads, returns `placeholderPhoto({ label: placeholderLabel, hue })`, or null with `placeholder: false`. Never throws.
- `placeholderPhoto({ label = '', hue = 18 })` -> the same shape of result, from a CanvasTexture: about 2400x1500, a flat-colour landscape illustration tinted by `hue`, with `label` written small near the bottom.
- `coverUvRect(imageAspect, targetAspect)` -> `{ u0, v0, u1, v1 }`: CSS `background-size: cover`, centred.
- Photos use `MirroredRepeatWrapping`, so the ring pieces (UVs outside 0..1) show the photo mirrored past its edges, with no seam.
- `extendPastEdges(material, { blur = 0 })` -> `material`: patches the material's `map_fragment` so that, above the photo's top edge (v > 1), the mirror image fades into a blur of the top edge (mip 6) by v = 1.3. A sky carries on instead of the scene coming back upside down. No effect on UVs inside the photo. `blur` (a fraction of the photo's width, 0..1) also softens the whole photo: the sample uses an explicit mip level, the coarser of the one the GPU would pick and the one where a texel spans `blur` of the photo's width, so it looks the same on any screen density and photo size, and skips anisotropic filtering. Sets `customProgramCacheKey` per blur, since three.js would otherwise share one program between all patched materials.
- `photoUv(wx, wy, width, height, uvRect)` -> `[u, v]`: the photo UV of a world point on a `width x height` puzzle centred on the origin, through `uvRect`. Used for the tops, the walls and the floor alike.

### src/puzzle/pieceMesh.js
`createPieceMesh(piece, opts)` -> `THREE.Group`
opts: `{ depth, width, height, uvRect, topMaterial, sideMaterial, content, theme, anisotropy }`
- `group.position = (center.x, center.y, 0)`.
- Children: top cap at z = depth (UVs: world position -> photo via `photoUv`; uses the shared `topMaterial`), side walls for z in [0, depth] (shared `sideMaterial`; smooth normals within each of the 4 edges), and a faint seam outline (LineSegments, black at opacity 0.25) just above the top cap.
- Seams fade edge by edge: every outline point carries its own alpha (a 4-channel vertex colour), and the points of one edge share theirs. `setSeamEdges([bottom, right, top, left])` sets each edge's alpha, 0-1, and hides the lines once all four are 0. Each shared edge is drawn by both its pieces, so both get the same alpha.
- Wall attributes: `uv` = the photo at the outline point's world position, the same at both heights, so the colour at a piece's edge runs straight down its side; `uv1` = along the perimeter (u = arc / perimeter, v = 0 at z = 0 and 1 at z = depth), for the label; `color` = baked shading, linear: a facing term (0.62 facing away from `LIGHT_DIR` up to 1 facing it) times a height term (0.5 at the bottom, 0.92 at the top edge).
- `group.userData = { index, pickables: [Mesh, ...], setPeek(visible), setSeamEdges(alphas), dispose(), top, side, seam }`
- `setPeek(true)` shows the label: a second, transparent mesh on the wall geometry (created lazily, not pickable, polygon offset so it sits on the wall) whose CanvasTexture (channel 1, the `uv1` mapping) holds a small rounded plate in theme.sideColor, on the longest flat stretch of the front (bottom) edge, with `content.title`, `content.hook` (up to 2 lines) and `content.tags` (if there is room) in theme.fontUi / theme.fontMono and theme.sideInk. The rest of the canvas is transparent, so the wall's own colour shows. `setPeek(false)` hides it. No-op when content is null.
- `dispose()` frees this piece's geometries and its own label material/texture (never the shared materials).

`createPieceShadow(piece, { soft })` -> `THREE.Mesh` | null (no DOM)
- The piece's outline blurred (standard deviation `soft`, world units) on a transparent plane centred like the piece's group: a canvas of 128 px along its longer side, drawn with a canvas shadow (works everywhere, unlike `ctx.filter`). Starts hidden with opacity 0; the caller places it and fades it. `userData.dispose()` frees its geometry, material and texture.

`LIGHT_DIR` = `[-4, -3, 5.5]`: the direction toward the one light the wall shading and the shadows agree on (left, a little to the front, above).

`EDGE_STEP` = `[[0, 1], [1, 0], [0, -1], [-1, 0]]`: for edge k (bottom, right, top, left), the `[col, row]` step to the piece across it. Row 0 is the top row, so the piece below is row + 1.

`createRingMesh(ringPieces, opts)` -> `THREE.Group` at the origin
opts: `{ depth, width, height, uvRect, topMaterial, sideMaterial, cols }`, where `cols` is the grid's column count
- One photo top per ring piece (separate meshes, so picking only tests the pieces under the ray), side walls only on edges where `nextToGrid` is true (the walls a lifted grid piece uncovers), and the seams in two line sets (not pickable). Same UV mapping and seam look as grid pieces.
- The seams between ring pieces form one set that fades as a whole. The seams along the grid's border form the other, each edge tagged with the grid piece it borders (`(row + EDGE_STEP[k][1]) * cols + col + EDGE_STEP[k][0]`), so it can fade with that piece.
- `group.userData = { pickables: [Mesh, ...], setSeams(ring, borders), dispose() }`. `setSeams` takes the alpha (0-1) of the seams between ring pieces, and `borders[i]`, that of the border edges beside grid piece i. `dispose()` frees the ring's geometries and seam materials (never the shared materials).

### src/puzzle/PuzzleView.js
```js
export class PuzzleView extends Emitter {
  constructor({ renderer, texture, imageSize: { width, height }, items, settings, theme, pieceCount = null, pinLast = false, width, height })
  scene; camera;          // THREE.Scene, THREE.PerspectiveCamera
  raisedIndex;            // -1 when none
  update(dt)              // seconds; advances tweens; call every frame
  resize(width, height)   // CSS px; rebuilds for the new aspect, drops any raised piece
  setTexture(texture, { width, height }) // swaps the photo on every material (tops, ring, walls, floor); rebuilds only if its shape differs
  grid -> { cols, rows } | null; pieceTotal; getItem(index) -> item | null
  pick(clientX, clientY, rect) -> index | -1   // rect = canvas.getBoundingClientRect()
  click(clientX, clientY, rect)               // raise / drop logic below
  hover(clientX, clientY, rect) -> index | -1 // resting pieces: the one under the pointer lifts a little, the others dim
  highlight(index, { lift = true }) -> bool   // the same without a pointer (keyboard, step-through); -1 clears; no-op while one is raised
  highlightIndex                               // the piece lit by hover or highlight, or -1
  raise(index); drop();
  getRaisedAnchor({ settled = false }) -> { left, right, top, bottom, x, y } | null
                                               // CSS px relative to the canvas: the raised piece's box, and (x, y) its
                                               // bottom-centre; settled: where it will be once the lift, camera and inset arrive
  getPieceCentre(index) -> { x, y } | null     // CSS px relative to the canvas: where a piece's centre is now
  setViewInset({ right = 0 })                  // sets aside `right` CSS px on the right of the canvas; 0 gives it back
  setSeams({ isRead, complete }, { ms = 0 })   // which seams show (below)
  diveIn() -> Promise<void>                    // camera flies into the raised piece until it fills the screen
  reset()                                      // instantly drop everything, camera to rest, no inset
  dispose()                                    // frees what it created (NOT the texture or renderer)
}
```
- Events: `'raise' (index, item)`, `'drop' (index)`, `'settle' (index)` when the camera finishes moving to a raised piece, `'rest'` when it finishes moving back after `drop()`.
- `items` in reading order; `items[i]` = `{ title, hook, tags }` (other fields are kept, and `getItem` returns the same object), or null/undefined for an inert piece (click gives a tiny bounce, no events).
- `pieceCount` sizes the grid (`computeGrid`'s `count` path): the items fill the first `pieceCount` pieces and the rest are blank. With `pinLast`, the last item takes the last piece instead, so the blanks sit just before it (the home puzzle keeps Contact bottom-right this way).
- `settings` = `config.puzzle` merged with `config.projectPuzzle` for inner puzzles; `theme` = `config.theme`.
- Camera: PerspectiveCamera fov 35. Rest: straight down, positioned so the top surface (z = depth) exactly fills the viewport.
- Click a resting piece: it lifts by `settings.lift * min(cellW, cellH)` over `liftMs`; the camera tilts back `tiltDeg` (moves toward -y) and moves `zoom`x closer, centred on the raised piece, over `cameraMs`. The label is shown at the start. The piece's shadow (made on its first raise, kept until a rebuild) fades in with the lift, from above hover height to 0.4 opacity at full lift, and slides along `LIGHT_DIR` by the height of the piece's middle above the resting tops, so the tilted camera sees it to the right of the piece. It lies at z = depth x 1.01 + 0.001, just above the resting tops.
- Click another piece while one is raised: the old one drops, the new one rises, the camera re-centres.
- Click the raised piece again, or empty space: it drops and the camera returns to rest; its shadow fades out as it lands, and the label is hidden after landing.
- Every change to a piece's height goes through `_setZ`, so its shadow follows.
- Spotlight: each grid piece has its own top material (one shader program for all of them, since `extendPastEdges` sets the cache key), so its brightness (`material.color`, linear) can change on its own; the ring's tops share one more. While a resting piece is hovered or highlighted it stays at 1 and every other top, ring included, fades to `settings.spotlight` (default 0.5; 1 turns it off) over 260 ms. A raise fades them all back; `reset()` and a rebuild put them back at once.
- Ring: built with the layout (and rebuilt on resize). Its size per side is worked out from the camera: rays through the four screen corners, for every pose from rest to each grid piece raised (5 steps along each move), are cast onto the top surface. Each side then gets enough cells to cover that, plus 1 spare cell, minimum 1, maximum 10 (also used if a pose could see the horizon). At rest the grid still exactly fills the screen; only ring tabs poke in at the edges.
- Picking: ring meshes are in the raycast so they hide anything behind them, but a ring hit always returns -1. So the ring never shows the pointer cursor, never bounces, and clicking it counts as clicking empty space.
- View inset: `setViewInset` moves the scene over 500 ms (outCubic) so it centres in what's left of the canvas, through `camera.setViewOffset`. The inset is capped at half the width, and the ring is sized for both no inset and the largest one. Picking, `getRaisedAnchor` and `getPieceCentre` project through the same camera, so they follow it. A rebuild keeps the inset and `reset()` clears it.
- Seams: `setSeams` takes `isRead(item)`, asked for every piece's item (null for a blank piece), and `complete`. An edge between two grid pieces shows in full when neither is read, at 0.35 when one is, and not at all when both are. The ring counts as unread, so the grid's border edges stay at full or 0.35. Once `complete`, no seam shows at all, the ring's included. Changes fade over `ms` (inOutCubic), at once with reduced motion. A rebuild or `reset()` puts the end state in at once.
- Hidden seam lines are never drawn, so a geometry that was never shown isn't uploaded, and `renderer.info.memory.geometries` at home depends on what was read before the page loaded. To check for leaks, compare the count before and after a round trip, not against a fixed number.
- Lighting: there are no lights; every material is unlit (MeshBasicMaterial) and goes through `extendPastEdges`. Tops show the photo as it is. Walls show it at their edge, blurred (`blur` 1/160) and multiplied by their baked shading (vertex colours). The floor shows it blurred (`blur` 1/128) at 0.12 linear brightness, drawn after the pieces (`renderOrder` 1) so the depth test skips what they cover. They all share the one texture.
- `prefers-reduced-motion: reduce` -> durations x 0.3, and seams change at once.

### UI (src/ui)
- `nav.js`: `createNav({ name, resume, onHome, onAbout, onProjects, onContact, onProgress })` -> `{ el, setTrail(title | null), setProgress({ read, total, visible }) }`. Fixed top bar over the photo, in three columns: the wordmark (click = home), with the breadcrumb `Home / <title>` inside a project; the main links in a pill in the middle (Home is a link; About, Projects and Contact are buttons, as they open the panel); and on the right, the read counter, then a Résumé link (new tab) once `resume` is set. The bar itself is pointer-events: none; only its links/buttons take clicks.
  - The current link is filled: Home at home, Projects inside a project. `setTrail` switches it along with the breadcrumb.
  - `setProgress` shows "N / M read" (hidden when `visible` is false or there are no projects). Its dot fills once all are read, and it pulses once when the count goes up. Clicking it calls `onProgress`.
  - At 1100 px wide and below, the breadcrumb keeps only the title, and from 721 to 880 px, where even that has no room, it's hidden. At 720 px and below, the bar takes two rows (the wordmark with the counter and Résumé, then the pill) and `--nav-h` rises from 64 to 100 px; at 560 px and below, the pill spans its row.
- `intro.js`: `createIntro()` -> `{ el, set({ eyebrow, title, subtitle, hint }), swap(content), show(), hide() }`. Centred text over the photo, pointer-events: none.
  - `set` changes the text at once. `swap` fades the text on screen out (170 ms), changes it and fades it back in. Calls during the fade-out only change the text it ends on, and a hidden intro changes at once.
  - Screen readers get a visually hidden copy that only `set` changes (the copy on screen is aria-hidden), so the step-through never changes the page's heading under them.
  - Titles over 14 characters get `.intro__title--long`, and over 24 `.intro__title--longer`: a size smaller each.
- `infoCard.js`: `createInfoCard({ onOpen })` -> `{ el, show(content, { settled, top }), hide(), follow(box), isVisible() }`. The card for a raised home project. `content` = `{ color, meta, title, text, tags, action }`: the area's dot and a line such as "Finance · 2025", then the title, the one-liner, the tags and a button (`action`, calls `onOpen`).
  - `show` measures the card and picks its side once, from `settled` (the piece's box once it has risen, viewport px): below the piece where it fits, else to its right, else its left, else below.
  - `follow(box)` runs every frame. It puts the card 14 px from the piece's box on that side, clamped 12 px inside the viewport and no higher than `top` (under the nav).
  - Hidden, the card is aria-hidden and its button leaves the Tab order.
- `pageChips.js`: `createPageChips([{ label, icon: 'person' | 'mail' }])` -> `{ el, place(points, top), setVisible(on) }`. Labels centred on the About and Contact pieces, so they read as pages rather than projects.
  - `place` takes each chip's centre (viewport px, or null to hide it), keeps chips 8 px inside the sides and no higher than `top`, and only writes what changed, as it runs every frame.
  - Clicks pass through to the piece, and screen readers skip the chips, since the nav and the keyboard list name both pages.
- `closingCard.js`: `createClosingCard({ onRestart, onClose })` -> `{ el, open({ eyebrow, links }), close(), isOpen() }`. The card shown once every project is read: the eyebrow ("15 / 15 read"), "That’s the whole picture.", "Thanks for looking.", the links in one line with dots between, and "Start over" (calls `onRestart`).
  - `links`: `{ label, href, external? }` makes a link and `{ label, onClick }` a button; `javascript:` and `data:` links are skipped.
  - Opening it moves focus to the card. Closing it (its × button, or the page) calls `onClose` and gives focus back.
- `panel.js`: `createPanel({ onClose })` -> `{ el, open({ eyebrow, title, lead?, image?, body?: string[], bullets?: string[], contacts?, entries?, links?: [{ label, url }], note?, chapters?, start?, onChapter?, end? }), close(), isOpen(), showChapter(index) -> bool }`. Side panel on desktop, bottom sheet on phones. Order: lead, image, body, bullets, contacts, entries, links, note, chapters, end. Opening moves focus to its close button; with reduced motion the panel slides in over 0.12 s but is visible at once, because focus can't move into a panel that is still hidden. `close()` calls `onClose` before it gives focus back to whatever had it, so the page has dropped a raised About or Contact piece by the time a keyboard-list entry gets focus back and lights it.
  - `lead`: a larger first paragraph (a project's one-liner).
  - `contacts`: rows of `{ label, text, href, external?, copy? }` (a link; `external` opens a new tab with an arrow icon; `copy` adds a Copy button that writes it to the clipboard and announces "Copied" through a hidden `role="status"`, shown only where `navigator.clipboard` exists) or `{ label, missing }` (a muted reminder instead of a link).
  - `entries`: links of `{ title, text?, href, current?, read? }`, each a title over a line of text (the nav's list of projects). `current` marks one with `aria-current` and a "You're here" label, and choosing it only closes the panel. `read` adds a "Read" label, except on the current one.
  - `note`: `{ title, body?, bullets? }`, a titled block under a rule at the end (About's "How this site was built").
  - Chapters mode: `chapters` = `[{ title, body, bullets, links, image }]` puts every section of a project in one scroll, each a numbered heading ("01") over its image, text, bullets and links. The panel opens scrolled to `chapters[start]`.
  - As the reader scrolls, the chapter being read is the last one whose top has passed 30% of the way down the panel, or the last chapter once the panel is scrolled to the end. Once one has been that for 300 ms, `onChapter(index)` hears of it. A scroll listener does this rather than an IntersectionObserver, since the reading line needs only offsets the panel already has.
  - Scrolls the panel starts itself (opening, `showChapter`) report nothing for 900 ms. `showChapter(index)` scrolls to that chapter (smoothly, at once with reduced motion) and returns false outside chapters mode.
  - `end`: `{ next: { title, href } | null, back: { label, href } }`, after the last chapter: "Next project" with its title and an arrow, when there is one, then the way back.
- `fader.js`: `createFader(color)` -> `{ el, to(opacity, ms) -> Promise }`. Full-screen colour layer for level transitions.

### src/main.js
1. Renderer: antialias, pixelRatio <= 2, outputColorSpace sRGB, NoToneMapping, clear colour theme.pageBg; canvas inside `#stage`.
2. Start the home photo downloading, then await fonts (`document.fonts.load` for the theme fonts, 2.5 s timeout) so canvas text uses them.
3. Build the home PuzzleView with `items = [about, ...projects, contact]`, `pieceCount = projects.length + 2` and `pinLast: true`, so every project has a piece on every screen shape, About is the top-left piece, Contact the bottom-right, and any blank pieces sit just before Contact. Project items are `{ project, title, hook, tags }`; About's is `{ title: 'About me', hook: config.about.title }` and Contact's `{ title: 'Contact', hook: config.contact.title }`, told apart by identity. If `config.photo.preview` names a file that loads (`'background-preview.jpg'`: that file only; a bare name tries `config.photo.extensions`), the view starts with that small copy, and the full photo (`config.photo.baseName` + `extensions`, requested at the same time) replaces it via `setTexture` once loaded and decoded; the preview texture is then disposed. Without a preview, the view waits for the full photo; with neither, it uses `placeholderPhoto`. `window.__portfolio.photo` = `{ width, height, preview }` of the photo on screen.
4. One rAF loop: `active.update(dt)`, render `active.scene` / `active.camera`. While a piece is raised, the info card follows `active.getRaisedAnchor()`. At home with nothing raised, the About and Contact labels sit on their pieces' centres (`getPieceCentre`), below the nav.
5. Canvas pointer events -> active view (`click`; `hover` sets cursor: pointer). At home, the hovered piece also drives the centre text (item 7). A mouse that moves while the camera swings back after a drop was picked against a moving camera, so on 'rest' its last position is picked again.
   - With the closing card open, a click on the canvas closes it.
   - With the panel open inside a project, a click on the raised piece scrolls the panel back to its chapter, a click on another section's piece raises it (which moves the panel there), and anything else closes the panel. At home, a click on the canvas closes the panel.
6. Home level: 'raise' -> intro.hide() (fading out with the text it had) and the info card for the project: the area's colour, "Area · year" (or "Project NN" with neither), title, hook, tags and 'Open project', which dives in (item 8). Its side is picked from `getRaisedAnchor({ settled: true })`. 'drop' -> centre text back to `homeIntro()` at once, intro.show(), infoCard.hide().
   - About and Contact have no puzzle of their own: their 'raise' opens their panel straight away, with no info card, and closing that panel drops the piece.
   - About's panel: eyebrow 'About me', `config.about.title`, the bio, then `config.about.built` as the note. Contact's: eyebrow 'Get in touch', `config.contact.title`, then rows for Email (a mailto link in the same tab, plus Copy), LinkedIn, GitHub and Résumé (new tabs). An empty field shows "Add your … in src/config.js" instead.
7. Centre text, home level only:
   - Hovering a piece swaps the intro to its name: a project's is `{ eyebrow: 'Project NN', title, hint: 'Click to open' }`, with eyebrow 'Portfolio' when the title is just 'Project NN'; About's eyebrow is 'About me' and Contact's 'Get in touch', each with its panel's title. Leaving the pieces swaps back to `homeIntro()`.
   - On touch screens (`(pointer: coarse)`), every hint says "Tap" instead of "Click", and `homeIntro()` uses `config.site.hintTouch`.
   - Focusing an entry in the keyboard list does the same, through `homeView.highlight`.
   - With no input, `createStepThrough` walks the pieces that have an item, in reading order (About, the projects, Contact): the name for 4 s after the home level is entered, then each piece for 3.5 s, then the name for 4 s before the next round. With reduced motion, 5.6 s per piece and no lift.
   - Any pointer move, pointer down, key or wheel pauses it for 4 s. It doesn't step while a piece is raised, the mouse rests on a piece, focus is in the keyboard list, a transition runs or the tab is hidden. Entering a project stops it.
8. Open project: `await view.diveIn()` -> `fader.to(1)` -> load the file the project's `cover` names from `images/projects/<slug>/` (a bare name tries `config.projectPhoto.extensions`; an empty `cover` draws the placeholder without a request, so a project with no photo logs no failed requests) -> project PuzzleView (items = sections -> `{ title, hook: peek, tags: [] }`, `pieceCount = sections.length`, settings = `{ ...config.puzzle, ...config.projectPuzzle }`) -> nav.setTrail(title), intro.set(project) (its title and year, the hook, and "Click a piece to see each part") -> `fader.to(0)`. Route `#/<slug>`. Entering a project counts it as read (item 13), a deep link included, and hides the counter.
9. Project level: clicking a section's piece raises it and opens the panel in chapters mode at that section. The panel has the eyebrow "Area · year" (or "Project NN"), the title, the hook as its lead, the project's links, every section as a chapter, then "Next project" (none after the last) and "Back to all projects" (`#/`). Both are plain links, so the route change does the usual fade.
   - While the panel is open, the panel's `onChapter` raises the piece of the chapter being read, so the puzzle follows the reading. Closing the panel drops the piece.
   - On screens wider than 720 px, while the panel is open with a piece raised (a section, or About or Contact at home), `setViewInset({ right: panel width })` keeps the scene in the space left of the panel. Phones get the bottom sheet and no inset.
   - The nav's Home / wordmark / browser back -> `fader.to(1)` -> dispose project view and its texture -> home `view.reset()` -> nav.setTrail(null) -> `fader.to(0)` -> the progress shows (item 13). On the home level, Home just drops the raised piece.
10. Resize (debounced 150 ms) -> renderer.setSize + active.resize. At home with nothing raised, the spotlight and the centre text go back to the name. The info card is placed again, or hidden when the resize dropped the piece, and the inset is worked out again.
11. Esc closes the closing card, else the panel, else drops the raised piece. Loading with `#/<slug>` opens that project directly. A visually hidden list for keyboard and screen-reader users: inside a project, its sections first (choosing one does what clicking its piece does) and Back to home, then "About and contact" (About me, Contact), then the projects, each read one marked "Read". At home, About me and Contact raise their piece, which opens the panel; inside a project they open the panel only.
12. The nav's links: Home -> `goHome()`. About and Contact -> the same as in the keyboard list. Projects -> the panel lists every project (title and hook, each a link to `#/<slug>`, so the route change opens it; inside a project, that project is marked; read ones say "Read"). Opening the list at home drops a raised piece and clears a lit one, so closing it brings back the name. The keyboard list comes before the nav in the Tab order.
13. Reading progress (`createProgress`, by slug):
   - Opening a project counts as reading it. About and Contact are remembered too (`addPage`) but don't count.
   - The home seams show a snapshot of it (`showSeams`): the read pieces are those projects and pages, blank pieces count as read, and the ring counts as unread until every project is read. At startup the snapshot goes in at once. Opening About or Contact at home fades their seams over 1.2 s.
   - Back home from a project, once the fade-in ends, `revealProgress()` fades the newly read pieces' seams over 1.2 s and the counter ticks up to match. If that completed the set, every seam dissolves over 1.5 s instead, and then the closing card opens (at once with reduced motion), unless a panel is open or a piece is raised by then.
   - The counter ("N / M read", home only) always shows the number the seams show. Clicking it opens the list of projects or, once all are read, the closing card again (closing the panel and dropping a raised piece first).
   - The closing card's links come from `config.contact` (Email, LinkedIn, GitHub, Résumé); with none set, "Get in touch" opens Contact. "Start over" forgets the progress, brings the seams back over 1.2 s, and resets the counter and the keyboard list's "Read" marks.
   - `window.__portfolio.progress` = `{ read, total }`, for tests.

### src/content/projects.js
`export default [{ slug, cover, title, hook, tags: [], area, year, links: [{ label, url }], sections: [{ id, title, peek, body: [], bullets?: [], links?: [], image? }] }]`. `cover` is a file name in `images/projects/<slug>/`, such as `'cover.jpg'`, or `''` for the drawn placeholder. 15 placeholders (`project-01` ... `project-15`), 6 sections each: Overview, Problem, How it works, Tech stack, Results, Links, all with `cover: ''`. `area` is 'finance', 'code' or 'hobby'; the placeholders take turns.

### src/config.js (content keys)
- `site`: `{ name, title, tagline, hint, hintTouch }`. `hint` is the home intro's hint, and `hintTouch` takes its place on touch screens.
- `about`: `{ title, bio: string[], built: { title, bullets } }`, the About panel and centre text.
- `contact`: `{ title, email, linkedin, github, resume }`; `resume` is a path in the repo, such as `files/resume.pdf`; once set, the nav shows a Résumé link too. Empty fields show a reminder. The closing card's line of links uses the fields that are set.
- `areas`: `{ finance, code, hobby }`, each `{ label, color }`, the colours sampled from the painting (barn red, fjord blue, meadow green). The info card shows a project's area as a dot and its label, and the chapters panel's eyebrow shows the label.
