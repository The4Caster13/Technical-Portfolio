// Intro text centred over the photo. Hidden while a piece is raised.
// set() changes the text at once. swap() cross-fades to other text on screen only: screen readers keep
// what set() gave, so a heading that changes every few seconds never reaches them.
const SWAP_OUT_MS = 170; // the fade-out before the new text; keep in step with .intro--swapping in styles.css
const LONG_TITLE = 14; // characters: longer titles step down a size (.intro__title--long)
const LONGER_TITLE = 24; // and again (.intro__title--longer)

export function createIntro() {
  const el = document.createElement('section');
  el.id = 'intro';
  el.className = 'intro';

  const spoken = createParts('intro__sr', 'h1'); // visually hidden, for screen readers
  const shown = createParts('intro__body', 'p'); // on screen
  shown.root.setAttribute('aria-hidden', 'true');
  el.append(spoken.root, shown.root);

  let current = normalise(); // text on screen
  let pending = null; // text waiting for the fade-out to end
  let timer = 0;

  function set(content) {
    cancelSwap();
    current = normalise(content);
    spoken.fill(current);
    shown.fill(current);
  }

  function swap(content) {
    const next = normalise(content);
    if (timer) {
      // A fade-out is running: it ends on the newest text, or fades straight back in if that's the old one
      if (same(next, current)) cancelSwap();
      else pending = next;
      return;
    }
    if (same(next, current)) return;
    if (el.classList.contains('intro--hidden')) {
      current = next;
      shown.fill(current);
      return;
    }
    pending = next;
    el.classList.add('intro--swapping');
    timer = setTimeout(() => {
      timer = 0;
      current = pending;
      pending = null;
      shown.fill(current);
      el.classList.remove('intro--swapping');
    }, SWAP_OUT_MS);
  }

  function cancelSwap() {
    clearTimeout(timer);
    timer = 0;
    pending = null;
    el.classList.remove('intro--swapping');
  }

  function show() {
    el.classList.remove('intro--hidden');
    el.removeAttribute('aria-hidden');
  }

  function hide() {
    el.classList.add('intro--hidden');
    el.setAttribute('aria-hidden', 'true');
  }

  return { el, set, swap, show, hide };
}

// Eyebrow, title, subtitle and hint inside one wrapper; titleTag is the title's element
function createParts(className, titleTag) {
  const root = document.createElement('div');
  root.className = className;

  const eyebrow = document.createElement('p');
  eyebrow.className = 'intro__eyebrow';

  const title = document.createElement(titleTag);
  title.className = 'intro__title';

  const subtitle = document.createElement('p');
  subtitle.className = 'intro__subtitle';

  const hint = document.createElement('p');
  hint.className = 'intro__hint';

  root.append(eyebrow, title, subtitle, hint);

  function put(node, text) {
    node.textContent = text;
    node.hidden = text.trim() === '';
  }

  function fill(content) {
    put(eyebrow, content.eyebrow);
    put(title, content.title);
    put(subtitle, content.subtitle);
    put(hint, content.hint);
    const length = content.title.trim().length;
    title.classList.toggle('intro__title--long', length > LONG_TITLE && length <= LONGER_TITLE);
    title.classList.toggle('intro__title--longer', length > LONGER_TITLE);
  }

  return { root, fill };
}

function normalise({ eyebrow, title, subtitle, hint } = {}) {
  const text = (value) => (value == null ? '' : String(value));
  return { eyebrow: text(eyebrow), title: text(title), subtitle: text(subtitle), hint: text(hint) };
}

function same(a, b) {
  return a.eyebrow === b.eyebrow && a.title === b.title && a.subtitle === b.subtitle && a.hint === b.hint;
}
