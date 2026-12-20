// App controller: renderer, the home puzzle (About, the projects, Contact), each project's own
// puzzle, the moves between them (home <-> project), reading progress and hash routing (#/ and #/<slug>).
import * as THREE from 'three';
import config from './config.js';
import projects from './content/projects.js';
import { loadPhoto, placeholderPhoto, samplePhotoTopColor } from './puzzle/photo.js';
import { PuzzleView } from './puzzle/PuzzleView.js';
import { createNav } from './ui/nav.js';
import { createIntro } from './ui/intro.js';
import { createInfoCard } from './ui/infoCard.js';
import { createPageChips } from './ui/pageChips.js';
import { createPanel } from './ui/panel.js';
import { createClosingCard } from './ui/closingCard.js';
import { createFader } from './ui/fader.js';
import { createStepThrough } from './core/stepThrough.js';
import { createProgress } from './core/progress.js';

const theme = config.theme;
const site = config.site;
const PROJECTS = Array.isArray(projects) ? projects.filter(Boolean) : [];
const about = config.about || {};
const contact = config.contact || {};
// The home pieces, in reading order: About first, then the projects, then Contact on the last piece
// (any blank pieces sit just before it). Each object is also the text printed on its piece.
const ABOUT_ITEM = { title: 'About me', hook: about.title || '', tags: [] };
const CONTACT_ITEM = { title: 'Contact', hook: contact.title || '', tags: [] };
const PROJECT_ITEMS = PROJECTS.map(toHomeItem);
const BASE_TITLE = document.title;
const DIVE_TIMEOUT_MS = 3000;
const STEP_MS = 3500; // the idle step-through: time on each project's name
const STEP_MS_REDUCED = 5600; // the same with reduced motion, where pieces don't lift either
const SEAM_FADE_MS = 1200; // newly read pieces' seams fading away
const COMPLETE_FADE_MS = 1500; // the whole cut dissolving once every project is read
const PHONE_MAX = 720; // px; at and below this width the panel is a bottom sheet (styles.css)
const reducedMotion = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
const coarsePointer = typeof matchMedia === 'function' ? matchMedia('(pointer: coarse)') : null;
// Which projects this browser has opened (and whether About and Contact have been)
const progress = createProgress(PROJECTS.map((project) => project.slug));

// Read by automated tests
const state = (window.__portfolio = { ready: false, level: 'home', view: null, project: null });
Object.defineProperty(state, 'progress', { enumerable: true, get: () => ({ read: progress.read, total: progress.total }) });

// ---------- App state ----------
let renderer = null;
let canvas = null;
let canvasRect = { left: 0, top: 0 };
let homeView = null;
let homeSize = { w: 0, h: 0 };
let homeBackdropColor = theme.pageBg;
let projectView = null;
let projectTexture = null;
let currentProject = null;
let active = null;
let level = 'home';
let transitioning = false;
let firstFrameDone = false;
let lastFrameTime = 0;
let lastSize = { w: 0, h: 0 };
let centreIndex = -1; // home piece whose name the centre text shows; -1 for homeIntro()
let pointerIndex = -1; // home piece under the mouse; -1 for none
let pointer = null; // where the mouse last moved over the canvas since the last drop, { x, y }; null for nowhere
let navBottom = 0; // px; the info card and the page labels stay below this
let seamsRead = 0; // how many projects the home seams show as read (the counter says the same)
let seamsComplete = false; // whether the home seams show every project read
let closingTimer = 0;

// ---------- UI ----------
applyTheme(theme);

const uiRoot = document.getElementById('ui') || document.body;
const stage = document.getElementById('stage') || document.body;

const fader = createFader(theme.pageBg);
fader.el.classList.add('is-loading');
const nav = createNav({
  name: site.name,
  resume: contact.resume,
  onHome: () => goHome(),
  onAbout: () => openPage(ABOUT_ITEM),
  onProjects: () => openProjectList(),
  onContact: () => openPage(CONTACT_ITEM),
  onProgress: () => onProgressClick(),
});
const intro = createIntro();
const chips = createPageChips([
  { label: ABOUT_ITEM.title, icon: 'person' },
  { label: CONTACT_ITEM.title, icon: 'mail' },
]);
const infoCard = createInfoCard({ onOpen: onOpenProject });
const panel = createPanel({ onClose: onPanelClose });
const closing = createClosingCard({ onRestart: startOver, onClose: onClosingClose });
const skipList = createSkipList();
// With nobody using the page, the centre text steps through the pieces' names, lighting each piece
const stepThrough = createStepThrough({
  count: () => homeSteps().length,
  canRun: canStep,
  show: (step) => spotlight(step < 0 ? -1 : homeSteps()[step] ?? -1),
  stepMs: () => (prefersReducedMotion() ? STEP_MS_REDUCED : STEP_MS),
});

uiRoot.append(skipList.el, chips.el, intro.el, infoCard.el, closing.el, fader.el, nav.el, panel.el);
document.getElementById('boot')?.remove();
intro.set(homeIntro());
measureNav();

state.open = (slug) => {
  const project = findProject(slug);
  return project ? openProject(project, { dive: false, push: true }) : Promise.resolve();
};
state.home = () => goHome();

init().catch((err) => fail(err));

// ---------- Startup ----------
async function init() {
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
  } catch (err) {
    fail(err, "3D isn't available in this browser, so here's the project list instead.");
    return;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.setClearColor(new THREE.Color(theme.pageBg), 1);

  const { w, h } = viewport();
  renderer.setSize(w, h);
  lastSize = { w, h };

  canvas = renderer.domElement;
  canvas.setAttribute('role', 'img');
  canvas.setAttribute(
    'aria-label',
    `${site.name}'s portfolio: a photo cut into puzzle pieces, one for About, one per project and one for Contact. Press Tab to browse them as a list.`
  );
  stage.appendChild(canvas);
  updateCanvasRect();
  bindCanvas();

  // The photo downloads while the web fonts load; canvas text on the piece sides needs the fonts first
  const homePhoto = loadHomePhoto();
  await waitForFonts(2500);
  const { photo, fullPhoto } = await homePhoto;
  state.photo = { width: photo.width, height: photo.height, preview: !!fullPhoto };
  homeBackdropColor = samplePhotoTopColor(photo.texture.image, w / h) || theme.pageBg;
  applyBackdropColor(homeBackdropColor);

  homeView = new PuzzleView({
    renderer,
    texture: photo.texture,
    imageSize: { width: photo.width, height: photo.height },
    items: [ABOUT_ITEM, ...PROJECT_ITEMS, CONTACT_ITEM],
    settings: { ...config.puzzle },
    theme,
    pieceCount: PROJECT_ITEMS.length + 2, // so every project gets a piece on every screen shape
    pinLast: true,
    width: w,
    height: h,
  });
  homeSize = { w, h };
  wireView(homeView, 'home');
  active = homeView;
  level = 'home';
  showSeams(0); // what this browser read on earlier visits, at once
  updateCounter();
  if (fullPhoto) swapInFullPhoto(fullPhoto, photo);

  // Deep link straight into a project
  const slug = parseHash();
  if (slug) {
    const project = findProject(slug);
    if (project) await enterProject(project);
    else history.replaceState(null, '', '#/');
  }

  bindGlobal();
  if (level === 'home') stepThrough.start();
  requestAnimationFrame(loop);
}

// Starts the home photo downloading. With a preview (config.photo.preview) the small copy is shown
// first and fullPhoto resolves the full one later; fullPhoto is null when there is nothing to follow.
async function loadHomePhoto() {
  const { folder, baseName, extensions, preview } = config.photo;
  const full = loadPhoto({ folder, baseName, extensions, placeholder: false });
  const small = preview ? await loadPhoto({ folder, ...splitFileName(preview, extensions), placeholder: false }) : null;
  if (small) return { photo: small, fullPhoto: full };
  const label = `Add your photo: ${folder}${baseName}.${(extensions && extensions[0]) || 'jpg'}`;
  const photo = (await full) || placeholderPhoto({ label, hue: 18 });
  return { photo, fullPhoto: null };
}

async function swapInFullPhoto(fullPhoto, preview) {
  const full = await fullPhoto;
  if (!full || !homeView) return;
  try {
    await full.texture.image?.decode?.(); // decode away from the render loop first
  } catch {
    // draw it anyway
  }
  homeView.setTexture(full.texture, { width: full.width, height: full.height });
  preview.texture.dispose();
  state.photo = { width: full.width, height: full.height, preview: false };
}

// 'name.jpg' -> that file only; 'name' -> each of the fallback extensions
function splitFileName(name, fallbackExtensions) {
  const match = /^(.+)\.([a-z0-9]+)$/i.exec(String(name));
  return match ? { baseName: match[1], extensions: [match[2]] } : { baseName: String(name), extensions: fallbackExtensions };
}

// ---------- Render loop ----------
function loop(now) {
  requestAnimationFrame(loop);
  const dt = lastFrameTime ? Math.min(0.05, Math.max(0, (now - lastFrameTime) / 1000)) : 0;
  lastFrameTime = now;
  if (!active || !renderer) return;

  active.update(dt);
  renderer.render(active.scene, active.camera);

  if (active.raisedIndex !== -1) placeInfoCard();
  placeChips();

  if (!firstFrameDone) {
    firstFrameDone = true;
    publish();
    state.ready = true;
    fader.el.classList.remove('is-loading');
    fader.to(0, 700);
  }
}

function placeInfoCard() {
  const box = active && active.getRaisedAnchor();
  if (box) infoCard.follow(toViewport(box));
}

// The About and Contact labels sit on their pieces at home while nothing is raised
function placeChips() {
  const on = state.ready && level === 'home' && !!homeView && active === homeView && !transitioning && homeView.raisedIndex === -1;
  chips.setVisible(on);
  if (!on) return;
  const centre = (item) => {
    const point = homeView.getPieceCentre(homePiece(item));
    return point && { x: canvasRect.left + point.x, y: canvasRect.top + point.y };
  };
  chips.place([centre(ABOUT_ITEM), centre(CONTACT_ITEM)], navBottom + 6);
}

// ---------- Input ----------
function bindCanvas() {
  canvas.addEventListener('click', (event) => {
    if (!active || transitioning) return;
    if (closing.isOpen()) {
      closing.close();
      return;
    }
    if (panel.isOpen()) {
      // In a project, a section's piece moves the reading there; anything else closes the panel
      const index = level === 'project' ? active.pick(event.clientX, event.clientY, canvas.getBoundingClientRect()) : -1;
      if (index === -1) panel.close();
      else if (index === active.raisedIndex) showChapter(index);
      else active.raise(index);
      return;
    }
    active.click(event.clientX, event.clientY, canvas.getBoundingClientRect());
  });

  canvas.addEventListener('pointermove', (event) => {
    if (!active || transitioning || event.pointerType === 'touch') return;
    pointer = { x: event.clientX, y: event.clientY };
    pointAt(pointer);
  });

  canvas.addEventListener('pointerleave', () => {
    if (active && !transitioning) active.hover(-1e6, -1e6, canvas.getBoundingClientRect());
    canvas.style.cursor = '';
    pointer = null;
    pointerIndex = -1;
    if (homeView && active === homeView && !transitioning && active.raisedIndex === -1) setCentre(-1);
  });
}

// The piece under the mouse lifts and takes the pointer cursor; at home, the centre text names it
function pointAt({ x, y }) {
  const index = active.hover(x, y, canvas.getBoundingClientRect());
  canvas.style.cursor = index >= 0 ? 'pointer' : '';
  if (active === homeView && active.raisedIndex === -1) {
    pointerIndex = index;
    setCentre(index);
  }
}

function bindGlobal() {
  let timer = 0;
  window.addEventListener('resize', () => {
    clearTimeout(timer);
    timer = setTimeout(onResize, 150);
  });
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('popstate', syncRoute);
  window.addEventListener('hashchange', syncRoute);
  // Any input pauses the step-through; it carries on after a few quiet seconds
  const poke = () => stepThrough.poke();
  for (const type of ['pointermove', 'pointerdown', 'keydown', 'wheel']) {
    window.addEventListener(type, poke, { capture: true, passive: true });
  }
}

function onKeyDown(event) {
  if (event.key !== 'Escape') return;
  if (closing.isOpen()) {
    event.preventDefault();
    closing.close();
    return;
  }
  if (panel.isOpen()) {
    event.preventDefault();
    panel.close();
    return;
  }
  if (!transitioning && active && active.raisedIndex !== -1) {
    event.preventDefault();
    active.drop();
  }
}

function onResize() {
  if (!renderer) return;
  const { w, h } = viewport();
  // Phones resize the viewport as the address bar slides; skip small height-only changes there
  const coarse = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
  if (coarse && w === lastSize.w && Math.abs(h - lastSize.h) < 120) return;
  if (w === lastSize.w && h === lastSize.h) return;
  lastSize = { w, h };

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(w, h);
  updateCanvasRect();
  measureNav();
  if (active) {
    active.resize(w, h);
    if (active === homeView) homeSize = { w, h };
  }
  // A resize that changes the screen's shape drops the raised piece, so reset the UI that follows it
  if (!transitioning) {
    const raised = active ? active.raisedIndex : -1;
    if (raised === -1) infoCard.hide();
    else if (level === 'home') showInfoCard(active.getItem(raised));
    if (homeView && active === homeView && raised === -1) {
      homeView.highlight(-1);
      pointerIndex = -1;
      resetCentre(homeIntro());
    }
    if (!panel.isOpen() && !closing.isOpen() && raised === -1) intro.show();
    syncInset();
  }
}

// ---------- View events ----------
function wireView(view, kind) {
  view.on('raise', (index, item) => {
    if (view !== active || transitioning) return;
    closing.close();
    intro.hide();
    if (kind === 'project') showChapter(index);
    // About and Contact have no puzzle of their own: their panel opens as the piece rises
    else if (isPage(item)) showPage(item);
    else showInfoCard(item);
    syncInset();
  });

  view.on('drop', () => {
    if (view !== active || transitioning) return;
    if (view.raisedIndex === -1) {
      pointer = null;
      infoCard.hide();
      if (kind === 'home') {
        pointerIndex = -1; // a still mouse names nothing until it moves again
        resetCentre(homeIntro());
      }
      if (!panel.isOpen() && !closing.isOpen()) intro.show();
    }
    syncInset();
  });

  // A mouse that moved while the camera swung back was picked against a moving camera, so pick again
  view.on('rest', () => {
    if (view === active && !transitioning && pointer) pointAt(pointer);
  });
}

// The card beside a raised project piece at home, on the side where the risen piece leaves room
function showInfoCard(item) {
  const project = item && item.project;
  if (!project || !homeView || panel.isOpen()) return;
  const settled = homeView.getRaisedAnchor({ settled: true });
  infoCard.show(projectCard(project), { settled: settled && toViewport(settled), top: navBottom + 8 });
  placeInfoCard();
}

function onOpenProject() {
  if (!active || transitioning || level !== 'home') return;
  const index = active.raisedIndex;
  const project = index >= 0 ? active.getItem(index)?.project : null;
  if (project) openProject(project, { dive: true, push: true });
}

// Every panel opens through here: the centre text and the cards make way, and on wide screens the
// raised piece moves clear of the panel
function openPanel(data) {
  closing.close();
  infoCard.hide();
  intro.hide();
  panel.open(data);
  syncInset();
}

function onPanelClose() {
  if (transitioning) return;
  // A section's piece, or About's or Contact's, has nothing more to show once its panel closes
  if (active && active.raisedIndex !== -1) active.drop();
  else if (!closing.isOpen()) intro.show();
  syncInset();
}

// On wide screens the panel covers the right of the screen, so the scene moves left to keep the raised
// piece beside it. Phones get the panel as a bottom sheet, which leaves no room to move into.
function syncInset() {
  if (!active) return;
  const wide = window.innerWidth > PHONE_MAX;
  active.setViewInset({ right: wide && panel.isOpen() && active.raisedIndex !== -1 ? panel.el.offsetWidth : 0 });
}

// ---------- A project's sections, as chapters ----------
// One click on a section's piece raises it and opens the panel at that section; with the panel open, it
// scrolls there instead
function showChapter(index) {
  if (!currentProject) return;
  if (panel.isOpen() && panel.showChapter(index)) return;
  openPanel(chaptersPanel(currentProject, index));
}

// From the keyboard list: the same as clicking the section's piece
function openSection(index) {
  if (transitioning || level !== 'project' || !projectView || active !== projectView) return;
  if (projectView.raisedIndex === index) showChapter(index);
  else projectView.raise(index);
}

// The panel says which section is being read; its piece rises, so the puzzle follows the reading
function onChapterRead(index) {
  if (transitioning || level !== 'project' || !projectView || active !== projectView) return;
  if (projectView.raisedIndex !== index) projectView.raise(index);
}

function chaptersPanel(project, start) {
  const sections = Array.isArray(project.sections) ? project.sections : [];
  const next = PROJECTS[PROJECTS.indexOf(project) + 1] || null;
  return {
    eyebrow: projectMeta(project) || projectNumber(project),
    title: project.title || project.slug,
    lead: project.hook || '',
    links: Array.isArray(project.links) ? project.links : [],
    chapters: sections.map((section) => ({
      title: section.title || '',
      body: toList(section.body),
      bullets: toList(section.bullets),
      links: Array.isArray(section.links) ? section.links : [],
      image: section.image ? assetUrl(project, section.image) : null,
    })),
    start,
    onChapter: onChapterRead,
    end: {
      next: next ? { title: next.title || next.slug, href: `#/${encodeURIComponent(next.slug)}` } : null,
      back: { label: 'Back to all projects', href: '#/' },
    },
  };
}

// ---------- About and Contact ----------
// From the nav or the keyboard list: at home the piece rises (the raise opens the panel); elsewhere
// only the panel opens
function openPage(item) {
  if (transitioning) return;
  if (level === 'home' && homeView && active === homeView) {
    const index = homePiece(item);
    if (index !== -1 && homeView.raisedIndex !== index) {
      homeView.raise(index);
      return;
    }
  }
  showPage(item);
}

function showPage(item) {
  openPanel(item === ABOUT_ITEM ? aboutPanel() : contactPanel());
  // Opening About or Contact wears its seams away too, but doesn't count toward progress
  if (progress.addPage(pageKey(item)) && level === 'home') showSeams(SEAM_FADE_MS);
}

function aboutPanel() {
  return { ...pageHeading(ABOUT_ITEM), body: toList(about.bio), note: about.built || null };
}

// Email gets a mail link and a Copy button; the other links open in a new tab. Empty ones show a reminder.
function contactPanel() {
  const value = (key) => String(contact[key] || '').trim();
  const email = value('email');
  const link = (label, url, text) =>
    url ? { label, text, href: url, external: true } : { label, missing: `Add your ${label} link in src/config.js` };
  return {
    ...pageHeading(CONTACT_ITEM),
    contacts: [
      email
        ? { label: 'Email', text: email, href: `mailto:${email}`, copy: email }
        : { label: 'Email', missing: 'Add your email address in src/config.js' },
      link('LinkedIn', value('linkedin'), shortUrl(value('linkedin'))),
      link('GitHub', value('github'), shortUrl(value('github'))),
      value('resume')
        ? { label: 'Résumé', text: 'Open PDF', href: value('resume'), external: true }
        : { label: 'Résumé', missing: 'Add your résumé PDF in src/config.js' },
    ],
  };
}

// ---------- The nav's list of projects ----------
// Every project in the panel, each a link to #/<slug>, so the route change opens it. At home the list
// belongs to no piece: a raised piece drops, and a lit one (the step-through's) goes dark.
function openProjectList() {
  if (transitioning) return;
  if (level === 'home' && homeView && active === homeView) {
    homeView.drop(); // does nothing when no piece is raised
    homeView.highlight(-1);
    pointerIndex = -1;
    resetCentre(homeIntro());
  }
  openPanel({
    eyebrow: 'Portfolio',
    title: 'Projects',
    entries: PROJECTS.map((project) => ({
      title: project.title || project.slug,
      text: project.hook || '',
      href: `#/${encodeURIComponent(project.slug)}`,
      current: level === 'project' && currentProject === project,
      read: progress.has(project.slug),
    })),
  });
}

// ---------- Progress ----------
// The home seams show a snapshot of progress, taken here: edges wear away as the pieces either side are
// read (blank pieces count as read from the start), and all of them once every project is
function showSeams(ms) {
  if (!homeView) return;
  const read = new Set(PROJECTS.filter((project) => progress.has(project.slug)).map((project) => project.slug));
  const pages = new Set(['about', 'contact'].filter((key) => progress.hasPage(key)));
  seamsRead = read.size;
  seamsComplete = progress.complete;
  homeView.setSeams(
    {
      isRead: (item) => !item || (isPage(item) ? pages.has(pageKey(item)) : read.has(item.project.slug)),
      complete: seamsComplete,
    },
    { ms }
  );
}

// Back home: the projects read since home last showed wear their seams away, and the counter ticks up.
// Reading the last one dissolves the whole cut, and then the closing card fades in.
function revealProgress() {
  const finished = progress.complete && !seamsComplete;
  showSeams(finished ? COMPLETE_FADE_MS : SEAM_FADE_MS);
  updateCounter();
  if (!finished) return;
  clearTimeout(closingTimer);
  closingTimer = setTimeout(() => {
    if (level === 'home' && !transitioning && !panel.isOpen() && homeView.raisedIndex === -1) openClosing();
  }, prefersReducedMotion() ? 0 : COMPLETE_FADE_MS);
}

// "N / M read" in the nav, matching the home seams; shown on the home level only
function updateCounter() {
  nav.setProgress({ read: seamsRead, total: progress.total, visible: level === 'home' });
}

// The counter: the list of projects, or once all are read, the closing card again
function onProgressClick() {
  if (transitioning || level !== 'home' || !homeView) return;
  if (!seamsComplete) {
    openProjectList();
    return;
  }
  panel.close();
  homeView.drop();
  homeView.highlight(-1);
  openClosing();
}

function openClosing() {
  clearTimeout(closingTimer);
  infoCard.hide();
  intro.hide();
  closing.open({ eyebrow: `${progress.read} / ${progress.total} read`, links: closingLinks() });
}

function onClosingClose() {
  if (!transitioning && !panel.isOpen() && (!active || active.raisedIndex === -1)) intro.show();
}

// The contact details config.js has, in one quiet line; without any, the Contact page
function closingLinks() {
  const value = (key) => String(contact[key] || '').trim();
  const links = [];
  if (value('email')) links.push({ label: 'Email', href: `mailto:${value('email')}` });
  if (value('linkedin')) links.push({ label: 'LinkedIn', href: value('linkedin'), external: true });
  if (value('github')) links.push({ label: 'GitHub', href: value('github'), external: true });
  if (value('resume')) links.push({ label: 'Résumé', href: value('resume'), external: true });
  return links.length ? links : [{ label: 'Get in touch', onClick: () => openPage(CONTACT_ITEM) }];
}

// Start over: this browser forgets what was read, and the cut comes back
function startOver() {
  progress.clear();
  closing.close();
  if (level === 'home') showSeams(SEAM_FADE_MS);
  updateCounter();
  skipList.render();
}

// ---------- Levels ----------
async function openProject(project, { dive = true, push = true } = {}) {
  if (transitioning || !renderer || !homeView || !project) return;
  transitioning = true;
  if (canvas) canvas.style.cursor = '';
  clearTimeout(closingTimer);
  infoCard.hide();
  closing.close();
  panel.close();
  try {
    if (dive && active && active.raisedIndex !== -1) {
      await Promise.race([active.diveIn(), wait(DIVE_TIMEOUT_MS)]);
    }
    await fader.to(1, dive ? 320 : 420);
    if (push) setHash(project.slug);
    await enterProject(project);
    await nextFrame();
    await nextFrame();
    await fader.to(0, 560);
  } catch (err) {
    console.error('[portfolio] Could not open project', err);
    try {
      enterHome();
      setHash(null, true);
    } catch (inner) {
      console.error(inner);
    }
    await fader.to(0, 300);
  } finally {
    transitioning = false;
    queueMicrotask(syncRoute); // catch up with a back/forward pressed mid-transition
  }
}

async function goHome({ push = true } = {}) {
  if (transitioning || !renderer || !homeView) return;
  if (level === 'home') {
    closing.close();
    panel.close();
    if (active && active.raisedIndex !== -1) active.drop();
    if (push) setHash(null);
    return;
  }
  transitioning = true;
  if (canvas) canvas.style.cursor = '';
  infoCard.hide();
  panel.close();
  try {
    await fader.to(1, 380);
    if (push) setHash(null);
    enterHome();
    await nextFrame();
    await nextFrame();
    await fader.to(0, 560);
    revealProgress();
  } catch (err) {
    console.error('[portfolio] Could not return home', err);
    await fader.to(0, 300);
  } finally {
    transitioning = false;
    queueMicrotask(syncRoute);
  }
}

// Builds a project's puzzle and makes it active (no fades; the caller hides the swap)
async function enterProject(project) {
  const index = PROJECTS.indexOf(project);
  const folder = `${config.projectPhoto.folder}${project.slug}/`;
  const cover = String(project.cover || '').trim();
  const hue = (18 + Math.max(0, index) * 47) % 360;
  // With no cover named, nothing is requested, so a project without a photo logs no failed requests
  const photo = cover
    ? await loadPhoto({
        folder,
        ...splitFileName(cover, config.projectPhoto.extensions),
        placeholderLabel: `Cover photo not found: ${folder}${cover}`,
        hue,
      })
    : placeholderPhoto({ label: 'No cover photo yet: set cover in src/content/projects.js', hue });

  const sections = Array.isArray(project.sections) ? project.sections : [];
  const { w, h } = viewport();
  applyBackdropColor(samplePhotoTopColor(photo.texture.image, w / h) || theme.pageBg);
  let view;
  try {
    view = new PuzzleView({
      renderer,
      texture: photo.texture,
      imageSize: { width: photo.width, height: photo.height },
      items: sections.map(toSectionItem),
      settings: { ...config.puzzle, ...config.projectPuzzle },
      theme,
      pieceCount: Math.max(1, sections.length),
      width: w,
      height: h,
    });
  } catch (err) {
    photo.texture?.dispose?.();
    throw err;
  }

  leaveProject();
  projectView = view;
  projectTexture = photo.texture;
  currentProject = project;
  wireView(projectView, 'project');
  homeView.reset();

  active = projectView;
  level = 'project';
  progress.add(project.slug); // opening a project counts as reading it, through a shared link too
  stepThrough.stop();
  nav.setTrail(project.title || project.slug);
  updateCounter();
  resetCentre(projectIntro(project));
  intro.show();
  infoCard.hide();
  skipList.render();
  document.title = `${project.title || project.slug} — ${site.name}`;
  publish();
}

function enterHome() {
  leaveProject();
  applyBackdropColor(homeBackdropColor);
  homeView.reset();
  const { w, h } = viewport();
  if (homeSize.w !== w || homeSize.h !== h) {
    homeView.resize(w, h);
    homeSize = { w, h };
  }
  active = homeView;
  level = 'home';
  nav.setTrail(null);
  updateCounter(); // the count the seams show; revealProgress() moves both on
  pointerIndex = -1;
  resetCentre(homeIntro());
  intro.show();
  infoCard.hide();
  skipList.render();
  document.title = BASE_TITLE;
  stepThrough.start();
  publish();
}

function leaveProject() {
  if (projectView) {
    try {
      projectView.dispose();
    } catch (err) {
      console.warn('[portfolio] dispose failed', err);
    }
    projectView = null;
  }
  if (projectTexture) {
    projectTexture.dispose();
    projectTexture = null;
  }
  currentProject = null;
}

// ---------- Routing ----------
function parseHash() {
  const raw = (location.hash || '').replace(/^#\/?/, '');
  const slug = raw.split(/[?#]/)[0].replace(/\/+$/, '');
  try {
    return decodeURIComponent(slug);
  } catch {
    return slug;
  }
}

function setHash(slug, replace = false) {
  const target = slug ? `#/${encodeURIComponent(slug)}` : '#/';
  if ((slug || '') === parseHash() && location.hash) return;
  if (!slug && !location.hash) return; // already home, no need for a history entry
  if (replace) history.replaceState(null, '', target);
  else history.pushState(null, '', target);
}

function syncRoute() {
  if (transitioning || !homeView) return;
  const slug = parseHash();
  if (!slug) {
    if (level !== 'home') goHome({ push: false });
    return;
  }
  const project = findProject(slug);
  if (!project) {
    history.replaceState(null, '', '#/');
    if (level !== 'home') goHome({ push: false });
    return;
  }
  if (level === 'project' && currentProject && currentProject.slug === project.slug) return;
  openProject(project, { dive: false, push: false });
}

// ---------- Keyboard / screen-reader list ----------
function createSkipList() {
  const el = document.createElement('nav');
  el.className = 'skip-list';
  el.setAttribute('aria-label', 'Browse without the puzzle');

  function group(heading, entries) {
    const frag = document.createDocumentFragment();
    const title = document.createElement('p');
    title.className = 'skip-list__title';
    title.textContent = heading;
    const ul = document.createElement('ul');
    for (const entry of entries) {
      const li = document.createElement('li');
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = entry.label;
      if (entry.read) {
        const mark = document.createElement('span');
        mark.className = 'skip-list__read';
        mark.textContent = 'Read';
        button.append(' ', mark);
        button.setAttribute('aria-label', `${entry.label}, read`);
      }
      if (entry.current) button.setAttribute('aria-current', 'page');
      button.addEventListener('click', entry.onClick);
      if (entry.onFocus) button.addEventListener('focus', entry.onFocus);
      if (entry.onBlur) button.addEventListener('blur', entry.onBlur);
      li.append(button);
      ul.append(li);
    }
    frag.append(title, ul);
    return frag;
  }

  function render() {
    el.replaceChildren();
    if (level === 'project' && currentProject) {
      const project = currentProject;
      const sections = Array.isArray(project.sections) ? project.sections : [];
      el.append(
        group(
          `${project.title || project.slug}: sections`,
          sections.map((section, i) => ({ label: section.title || `Section ${i + 1}`, onClick: () => openSection(i) }))
        )
      );
      el.append(group('Navigation', [{ label: 'Back to home', onClick: () => goHome() }]));
    }
    // At home, a focused entry shows its piece on the puzzle the way the mouse shows it
    const showPiece = (item) => ({
      onFocus: () => {
        if (level === 'home' && !transitioning) spotlight(homePiece(item));
      },
      onBlur: () => {
        if (level === 'home' && !transitioning) spotlight(-1);
      },
    });
    el.append(
      group(
        'About and contact',
        [ABOUT_ITEM, CONTACT_ITEM].map((item) => ({ label: item.title, onClick: () => openPage(item), ...showPiece(item) }))
      )
    );
    el.append(
      group(
        'Projects',
        PROJECTS.map((project, i) => ({
          label: project.hook ? `${project.title} — ${project.hook}` : project.title || project.slug,
          current: level === 'project' && currentProject === project,
          read: progress.has(project.slug),
          onClick: () => {
            if (level === 'project' && currentProject === project) return;
            openProject(project, { dive: false, push: true });
          },
          ...showPiece(PROJECT_ITEMS[i]),
        }))
      )
    );
  }

  render();
  return { el, render };
}

// ---------- Centre text ----------
// The centre text names one home piece (index), or shows homeIntro() with -1. It cross-fades.
function setCentre(index) {
  if (index === centreIndex) return;
  centreIndex = index;
  intro.swap(index === -1 ? homeIntro() : pieceIntro(index));
}

// The same, at once, back to text that names no piece (a level change, a drop, a resize)
function resetCentre(content) {
  centreIndex = -1;
  intro.set(content);
}

// Lights a home piece the way the mouse does and names it in the centre; -1 for neither
function spotlight(index) {
  if (!homeView || active !== homeView) return;
  const lift = !prefersReducedMotion();
  setCentre(homeView.highlight(index, { lift }) ? index : -1);
}

// The step-through runs only on the home level at rest, with nobody pointing at or tabbing through it
function canStep() {
  return (
    level === 'home' &&
    !!homeView &&
    active === homeView &&
    !transitioning &&
    homeView.raisedIndex === -1 &&
    !panel.isOpen() &&
    !closing.isOpen() &&
    !document.hidden &&
    pointerIndex === -1 &&
    !skipList.el.contains(document.activeElement)
  );
}

// ---------- Helpers ----------
function homeIntro() {
  const touch = !!coarsePointer && coarsePointer.matches;
  return { eyebrow: 'Portfolio', title: site.name, subtitle: site.tagline, hint: (touch && site.hintTouch) || site.hint };
}

// A home piece's text: About's or Contact's heading, or a project's name, numbered (unless the name is
// already the number)
function pieceIntro(index) {
  const item = homeView ? homeView.getItem(index) : null;
  if (isPage(item)) return { ...pageHeading(item), subtitle: '', hint: `${pressWord()} to open` };
  const project = item ? item.project : null;
  const title = String((project && (project.title || project.slug)) || '');
  const number = projectNumber(project);
  const eyebrow = title.trim().toLowerCase() === number.toLowerCase() ? 'Portfolio' : number;
  return { eyebrow, title, subtitle: '', hint: `${pressWord()} to open` };
}

function projectIntro(project) {
  const eyebrow = [project.title, project.year]
    .filter((part) => part != null && String(part).trim() !== '')
    .join(' · ');
  return { eyebrow, title: project.title || project.slug, subtitle: project.hook || '', hint: `${pressWord()} a piece to see each part` };
}

// "Tap" on touch screens, "Click" elsewhere
function pressWord() {
  return coarsePointer && coarsePointer.matches ? 'Tap' : 'Click';
}

// "Project 03": its place in the list
function projectNumber(project) {
  return `Project ${String(PROJECTS.indexOf(project) + 1).padStart(2, '0')}`;
}

// What the info card says about a raised project
function projectCard(project) {
  const area = areaOf(project);
  return {
    color: area ? area.color : '',
    meta: projectMeta(project) || projectNumber(project),
    title: project.title || project.slug,
    text: project.hook || '',
    tags: toList(project.tags),
    action: 'Open project',
  };
}

// "Finance · 2025": a project's area and year, leaving out either when unset
function projectMeta(project) {
  const area = areaOf(project);
  return [area && area.label, project.year].filter((part) => part != null && part !== false && String(part).trim() !== '').join(' · ');
}

// The project's area in config.areas ({ label, color }), or null
function areaOf(project) {
  const areas = config.areas || {};
  return project && Object.prototype.hasOwnProperty.call(areas, project.area) ? areas[project.area] : null;
}

function toHomeItem(project) {
  return { project, title: project.title || '', hook: project.hook || '', tags: Array.isArray(project.tags) ? project.tags : [] };
}

// About and Contact are pages of their own, not projects
function isPage(item) {
  return item === ABOUT_ITEM || item === CONTACT_ITEM;
}

// How progress remembers each page
function pageKey(item) {
  return item === ABOUT_ITEM ? 'about' : 'contact';
}

// Their eyebrow and title, for the centre text and the panel alike
function pageHeading(item) {
  return item === ABOUT_ITEM
    ? { eyebrow: 'About me', title: about.title || site.name }
    : { eyebrow: 'Get in touch', title: contact.title || 'Contact' };
}

// The home piece that shows an item, or -1
function homePiece(item) {
  if (!homeView || !item) return -1;
  for (let i = 0; i < homeView.pieceTotal; i++) if (homeView.getItem(i) === item) return i;
  return -1;
}

// The home pieces the step-through visits, in reading order: About, the projects, then Contact
function homeSteps() {
  const steps = [];
  for (let i = 0; homeView && i < homeView.pieceTotal; i++) if (homeView.getItem(i)) steps.push(i);
  return steps;
}

// 'https://www.github.com/name/' -> 'github.com/name'
function shortUrl(url) {
  return String(url).replace(/^[a-z][a-z0-9+.-]*:\/\//i, '').replace(/^www\./i, '').replace(/\/+$/, '');
}

function toSectionItem(section) {
  return { title: section.title || '', hook: section.peek || '', tags: [] };
}

function toList(value) {
  if (Array.isArray(value)) return value.filter((v) => v != null && String(v).trim() !== '').map(String);
  return value ? [String(value)] : [];
}

function assetUrl(project, path) {
  const text = String(path);
  if (/^(?:[a-z][a-z0-9+.-]*:)?\/\//i.test(text) || text.startsWith('/')) return text;
  return `${config.projectPhoto.folder}${project.slug}/${text.replace(/^\.\//, '')}`;
}

function findProject(slug) {
  return PROJECTS.find((project) => project.slug === slug) || null;
}

function prefersReducedMotion() {
  return !!reducedMotion && reducedMotion.matches;
}

function viewport() {
  return { w: Math.max(1, window.innerWidth), h: Math.max(1, window.innerHeight) };
}

function updateCanvasRect() {
  if (!canvas) return;
  const rect = canvas.getBoundingClientRect();
  canvasRect = { left: rect.left, top: rect.top };
}

// A box in canvas px -> viewport px
function toViewport(box) {
  return {
    left: canvasRect.left + box.left,
    right: canvasRect.left + box.right,
    top: canvasRect.top + box.top,
    bottom: canvasRect.top + box.bottom,
  };
}

function measureNav() {
  navBottom = nav.el.getBoundingClientRect().bottom;
}

function publish() {
  state.level = level;
  state.view = active;
  state.project = currentProject ? currentProject.slug : null;
}

function nextFrame() {
  return new Promise((resolve) => requestAnimationFrame(() => resolve()));
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitForFonts(timeoutMs) {
  if (!document.fonts || typeof document.fonts.load !== 'function') return;
  const work = (async () => {
    const link = document.querySelector('link[href*="fonts.googleapis.com/css"]');
    if (link && !link.sheet) {
      await new Promise((resolve) => {
        link.addEventListener('load', resolve, { once: true });
        link.addEventListener('error', resolve, { once: true });
      });
    }
    const specs = [
      `400 64px ${theme.fontDisplay}`,
      `italic 400 64px ${theme.fontDisplay}`,
      `400 32px ${theme.fontUi}`,
      `500 32px ${theme.fontUi}`,
      `600 32px ${theme.fontUi}`,
      `400 24px ${theme.fontMono}`,
      `500 24px ${theme.fontMono}`,
    ];
    await Promise.all(specs.map((spec) => document.fonts.load(spec).catch(() => null)));
  })();
  await Promise.race([work, wait(timeoutMs)]);
}

function applyTheme(t) {
  const root = document.documentElement.style;
  const vars = {
    '--page-bg': t.pageBg,
    '--ink': t.ink,
    '--paper': t.sideColor,
    '--paper-ink': t.sideInk,
    '--slot': t.slotColor,
    '--accent': t.accent,
    '--font-display': t.fontDisplay,
    '--font-ui': t.fontUi,
    '--font-mono': t.fontMono,
  };
  for (const [name, value] of Object.entries(vars)) if (value) root.setProperty(name, value);
  const rgbVars = { '--page-bg-rgb': t.pageBg, '--ink-rgb': t.ink, '--paper-ink-rgb': t.sideInk, '--accent-rgb': t.accent };
  for (const [name, value] of Object.entries(rgbVars)) {
    const rgb = hexToRgb(value);
    if (rgb) root.setProperty(name, rgb.join(' '));
  }
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta && t.pageBg) meta.setAttribute('content', t.pageBg);
}

function applyBackdropColor(color) {
  const root = document.documentElement.style;
  root.setProperty('--page-bg', color);
  const rgb = hexToRgb(color);
  if (rgb) root.setProperty('--page-bg-rgb', rgb.join(' '));
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', color);
  if (renderer) renderer.setClearColor(new THREE.Color(color), 1);
  if (fader) fader.el.style.backgroundColor = color;
}

function hexToRgb(hex) {
  const match = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(String(hex || '').trim());
  if (!match) return null;
  let digits = match[1];
  if (digits.length === 3) digits = digits.split('').map((c) => c + c).join('');
  const n = parseInt(digits, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function fail(err, message) {
  console.error('[portfolio]', err);
  state.ready = false;
  state.error = String((err && err.message) || err);
  stepThrough.stop();
  resetCentre({
    eyebrow: 'Portfolio',
    title: site.name,
    subtitle: message || 'Something went wrong while building the puzzle. Browse the projects from the list instead.',
    hint: '',
  });
  intro.show();
  skipList.el.classList.add('is-visible');
  fader.el.classList.remove('is-loading');
  fader.to(0, 300);
}
