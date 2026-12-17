// Site settings. Change text, photo locations and puzzle feel here.
export default {
  site: {
    name: 'Matthew Chen',
    title: 'Personal portfolio',
    tagline: 'Technical and personal work, one piece at a time.',
    hint: 'Click a piece to explore',
  },

  // Main photo: drop background.jpg (or .jpeg / .png / .webp) into images/background/
  photo: {
    folder: 'images/background/',
    baseName: 'background',
    extensions: ['jpg', 'jpeg', 'png', 'webp'],
  },

  // Each project's own puzzle uses images/projects/<slug>/cover.jpg (same extension rules)
  projectPhoto: {
    folder: 'images/projects/',
    baseName: 'cover',
    extensions: ['jpg', 'jpeg', 'png', 'webp'],
  },

  puzzle: {
    grid: 'auto',      // 'auto' or { cols: 5, rows: 3 }
    minPieces: 10,
    maxPieces: 15,
    thickness: 0.24,   // piece thickness, as a fraction of the smaller side of a piece
    lift: 0.8,         // how high a clicked piece rises, same unit as thickness
    tabSize: 1.0,      // 1 = default jigsaw tab size
    seed: 7,           // change for a different (still repeatable) cut
    tiltDeg: 36,       // how far the view tips back when a piece is raised
    zoom: 1.6,         // how far the view zooms in on a raised piece
    liftMs: 450,
    cameraMs: 800,
  },

  // Overrides for the puzzle inside each project (one piece per section)
  projectPuzzle: {
    grid: 'auto',
    minPieces: 2,
    maxPieces: 9,
    zoom: 1.5,
  },

  theme: {
    fontDisplay: '"Instrument Serif", Georgia, serif',
    fontUi: '"Inter", system-ui, sans-serif',
    fontMono: '"JetBrains Mono", ui-monospace, monospace',
    pageBg: '#0c0c0e',
    ink: '#f3efe8',
    sideColor: '#efe9df',
    sideInk: '#17171a',
    slotColor: '#08080a',
    accent: '#ff5b24',
  },
};
