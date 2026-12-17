# Matthew Chen: portfolio

A personal and technical portfolio built as a 3D jigsaw puzzle. A photo of your choosing is cut into thick 3D pieces that fill the screen. Click a piece and it lifts out of the puzzle while the view tilts back and zooms in, so its front side shows a sneak peek of the project. Click it again to drop it back in. **Open project** zooms into that project's own puzzle, with one piece per section. **Home** in the top nav brings you back.

The puzzle carries on past the edges of the screen, so the tilted view never shows where it ends. Only the pieces that fill the screen are clickable.

There's no build step: it's plain JavaScript modules, with [three.js](https://threejs.org) included in `vendor/three/`.

## Quick start

You need [Node.js](https://nodejs.org) 18 or newer. In this folder, run:

```bash
npm run dev
```

Then open the URL it prints (usually http://localhost:5173).

No Node? Python works too:

```bash
python -m http.server 5173
```

Then open http://localhost:5173.

Double-clicking `index.html` won't work: browsers block JavaScript modules on `file://` pages, so the site has to be served.

To try it on your phone, start the server with `HOST=0.0.0.0` (in PowerShell: `$env:HOST="0.0.0.0"; npm run dev`), allow access if Windows asks, then open `http://<your computer's IP>:5173` on the phone while both are on the same Wi-Fi.

## Add your photo

Put your photo in `images/background/` named `background.jpg` (`.jpeg`, `.png` and `.webp` also work). It's cropped to cover the screen like a full-screen background, so a landscape photo at least 2400px wide looks best. Until you add one, a placeholder illustration is shown.

The extra pieces past the screen's edges show the photo mirrored, so it carries on without a seam. Above its top edge the photo fades into a blur of that edge, so a sky just keeps going.

## Add project covers

Each project's own puzzle uses `images/projects/<slug>/cover.jpg` (or `.jpeg`, `.png`, `.webp`). The folders `project-01` to `project-15` are ready. If you change a project's `slug`, rename its folder to match.

## Edit your projects

Projects live in `src/content/projects.js`. The first project goes on the top-left piece, and the rest follow in reading order (left to right, top to bottom). Each project has:

- `title`, `hook` and `tags`: printed on the piece's front side when it's lifted (the hook wraps to two lines at most, so keep it short)
- `sections`: one piece each in the project's own puzzle. Each has a `title`, a short `peek` for the side, `body` paragraphs, and optional `bullets`, `links` and `image`

Project 01 is written out in full as a template to copy.

## Change the settings

`src/config.js` controls:

- `site`: your name, the intro title, tagline and hint
- `puzzle`: grid, piece thickness, lift height, tab size, tilt angle, zoom and animation speed
- `projectPuzzle`: the same settings for the puzzles inside projects
- `theme`: fonts and colours

The number of pieces is picked automatically, between 10 and 15, to match the screen's shape, so pieces stay close to square on a laptop, a wide monitor or a phone. To force a layout, set `grid: { cols: 5, rows: 3 }`.

## Deploy to GitHub Pages

1. Push this folder to a GitHub repository, with these files at the repo root.
2. In the repository, open **Settings > Pages**.
3. Under **Build and deployment**, choose **Deploy from a branch**, pick `main` and `/ (root)`, then save.

After a minute or two the site is live at `https://<username>.github.io/<repo>/`. Paths in the site are relative, so it works from that subfolder.

## Folder structure

```
index.html                 page shell
src/
  main.js                  app controller (levels, routing, render loop)
  config.js                site text, photo locations, puzzle feel, theme
  content/projects.js      your projects
  core/                    tweens and events
  puzzle/                  jigsaw shapes, 3D pieces, photo loading, camera and clicks
  ui/                      nav, intro text, open button, section panel, transitions
  styles.css
images/
  background/              your main photo
  projects/<slug>/         a cover photo for each project
vendor/three/              three.js r187
scripts/serve.mjs          local preview server
docs/ARCHITECTURE.md       how the code fits together
```

## Credits

[three.js](https://threejs.org) r187 by the three.js authors, MIT licence, included in `vendor/three/` (see `vendor/three/LICENSE`).
