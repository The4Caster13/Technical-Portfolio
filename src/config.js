// Site settings. Change text, photo locations and puzzle feel here.
export default {
  site: {
    name: 'Matthew Chen',
    title: 'Personal portfolio',
    tagline: 'Technical and personal work, one piece at a time.',
    hint: 'Click a piece to explore',
    hintTouch: 'Tap a piece to explore', // the same on touch screens
  },

  // The first piece of the home puzzle. The bio is placeholder text: write your own.
  about: {
    title: 'Hi, I’m Matthew',
    bio: [
      'Write two or three sentences about yourself: what you study or work on, and what you like to build.',
      'Say what visitors will find here: finance, code and the hobbies you make things for.',
    ],
    built: {
      title: 'How this site was built',
      bullets: [
        'Drawn with three.js, straight from plain JavaScript modules, with no build step',
        'Each jigsaw cut is generated from a seed, so the pieces keep their shapes',
        'More pieces carry on past the screen’s edges, so the puzzle never ends when it tilts',
      ],
    },
  },

  // The last piece of the home puzzle. Anything left empty shows a reminder in its place.
  contact: {
    title: 'Say hello',
    email: '',    // e.g. 'you@example.com': a mail link and a Copy button
    linkedin: '', // e.g. 'https://www.linkedin.com/in/yourname'
    github: '',   // e.g. 'https://github.com/yourname'
    resume: '',   // a PDF in this repo, e.g. 'files/resume.pdf'
  },

  // Each project's area (area in projects.js), with colours taken from the painting
  areas: {
    finance: { label: 'Finance', color: '#8e4a3c' }, // barn red
    code: { label: 'Code', color: '#1a5a83' },       // fjord blue
    hobby: { label: 'Hobby', color: '#638071' },     // meadow green
  },

  // Main photo: drop background.webp (or .jpg / .jpeg / .png) into images/background/
  photo: {
    folder: 'images/background/',
    baseName: 'background',
    extensions: ['webp', 'jpg', 'jpeg', 'png'], // tried in this order
    // Optional small copy (about 700 px wide) shown at once while the full photo downloads.
    // Set to '' to show nothing until the full photo is ready.
    preview: 'background-preview.jpg',
  },

  // Each project's own puzzle uses the photo its cover names (src/content/projects.js), from
  // images/projects/<slug>/. A cover with no extension tries these, in this order.
  projectPhoto: {
    folder: 'images/projects/',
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
    spotlight: 0.5,    // how bright the other pieces stay while one is pointed at (1 = no dimming)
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
