// Side panel for a project (all its sections as chapters in one scroll), About, Contact or the list of
// projects: right-side sheet on desktop, bottom sheet on phones.
const SVG_NS = 'http://www.w3.org/2000/svg';
const READING_LINE = 0.3; // the chapter being read is the last one to cross this far down the panel
const DWELL_MS = 300; // how long a chapter stays the one being read before onChapter hears of it
const QUIET_MS = 900; // no onChapter while a scroll the panel started runs
const CHAPTER_GAP = 12; // px left above a chapter scrolled to the top

function icon(paths, size) {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('width', String(size));
  svg.setAttribute('height', String(size));
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '1.8');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  for (const d of paths) {
    const path = document.createElementNS(SVG_NS, 'path');
    path.setAttribute('d', d);
    svg.append(path);
  }
  return svg;
}

const asList = (value) =>
  Array.isArray(value) ? value.filter((v) => v != null && String(v).trim() !== '').map(String) : value ? [String(value)] : [];

function safeUrl(url) {
  const text = String(url ?? '').trim();
  if (!text || /^javascript:/i.test(text) || /^data:/i.test(text)) return '';
  return text;
}

const externalIcon = () => icon(['M7 17 17 7', 'M8 7h9v9'], 14);
const arrowIcon = () => icon(['M5 12h14', 'M13 6l6 6-6 6'], 18);

function appendImage(parent, src, alt) {
  const img = document.createElement('img');
  img.className = 'panel__image';
  img.alt = alt;
  img.decoding = 'async';
  img.addEventListener('error', () => img.remove(), { once: true });
  img.src = String(src);
  parent.append(img);
}

// Links as pills, each opening in a new tab
function appendLinks(parent, links) {
  const goodLinks = (Array.isArray(links) ? links : []).filter((link) => link && safeUrl(link.url));
  if (!goodLinks.length) return;
  const ul = document.createElement('ul');
  ul.className = 'panel__links';
  for (const link of goodLinks) {
    const li = document.createElement('li');
    const a = document.createElement('a');
    a.href = safeUrl(link.url);
    const external = a.origin !== location.origin; // this site's own pages open in the same tab
    if (external) {
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
    }
    const label = document.createElement('span');
    label.textContent = link.label ? String(link.label) : a.href;
    a.append(label, external ? externalIcon() : arrowIcon());
    li.append(a);
    ul.append(li);
  }
  parent.append(ul);
}

// Chapters: a project's sections in one scroll, each a numbered heading over its image, text, bullets
// and links. Returns the chapter elements, in order.
function appendChapters(parent, chapters) {
  return (Array.isArray(chapters) ? chapters : []).map((chapter, i) => {
    const { title = '', body = [], bullets = [], links = [], image = null } = chapter || {};
    const section = document.createElement('section');
    section.className = 'panel__chapter';
    const number = document.createElement('p');
    number.className = 'panel__chapter-number';
    number.setAttribute('aria-hidden', 'true');
    number.textContent = String(i + 1).padStart(2, '0');
    const heading = document.createElement('h3');
    heading.className = 'panel__chapter-title';
    heading.textContent = String(title);
    section.append(number, heading);
    if (image) appendImage(section, image, heading.textContent);
    appendParagraphs(section, body);
    appendBullets(section, bullets);
    appendLinks(section, links);
    parent.append(section);
    return section;
  });
}

// After the last chapter: the next project, when there is one, and the way back to all of them.
// end = { next: { title, href } | null, back: { label, href } }
function appendEnd(parent, end) {
  if (!end || typeof end !== 'object') return;
  const nav = document.createElement('nav');
  nav.className = 'panel__end';
  nav.setAttribute('aria-label', 'More projects');
  if (end.next && end.next.title && safeUrl(end.next.href)) {
    const next = document.createElement('a');
    next.className = 'panel__next';
    next.href = safeUrl(end.next.href);
    const label = document.createElement('span');
    label.className = 'panel__next-label';
    label.textContent = 'Next project';
    const title = document.createElement('span');
    title.className = 'panel__next-title';
    title.textContent = String(end.next.title);
    title.append(arrowIcon());
    next.append(label, title);
    nav.append(next);
  }
  if (end.back && safeUrl(end.back.href)) {
    const back = document.createElement('a');
    back.className = 'panel__back';
    back.href = safeUrl(end.back.href);
    back.textContent = String(end.back.label || 'Back');
    nav.append(back);
  }
  if (nav.childElementCount) parent.append(nav);
}

function appendParagraphs(parent, value) {
  for (const text of asList(value)) {
    const p = document.createElement('p');
    p.textContent = text;
    parent.append(p);
  }
}

function appendBullets(parent, value) {
  const items = asList(value);
  if (!items.length) return;
  const ul = document.createElement('ul');
  ul.className = 'panel__bullets';
  for (const text of items) {
    const li = document.createElement('li');
    li.textContent = text;
    ul.append(li);
  }
  parent.append(ul);
}

// Contact rows, each { label, text, href, external, copy } or { label, missing }: a label over a link
// (a new tab when external, plus a Copy button when copy is set), or over a reminder for a missing value
function appendContacts(parent, rows) {
  const list = (Array.isArray(rows) ? rows : []).filter((row) => row && row.label);
  if (!list.length) return;
  const ul = document.createElement('ul');
  ul.className = 'panel__contacts';
  for (const row of list) {
    const li = document.createElement('li');
    const label = document.createElement('span');
    label.className = 'panel__contact-label';
    label.textContent = String(row.label);
    const value = document.createElement('div');
    value.className = 'panel__contact-value';
    const href = row.missing ? '' : safeUrl(row.href);
    if (href) {
      const a = document.createElement('a');
      a.href = href;
      if (row.external) {
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
      }
      const text = document.createElement('span');
      text.textContent = String(row.text || href);
      a.append(text);
      if (row.external) a.append(externalIcon());
      value.append(a);
      if (row.copy && navigator.clipboard?.writeText) value.append(...copyButton(String(row.copy)));
    } else {
      const note = document.createElement('span');
      note.className = 'panel__missing';
      note.textContent = String(row.missing || row.text || '');
      value.append(note);
    }
    li.append(label, value);
    ul.append(li);
  }
  parent.append(ul);
}

// Entries: links, each a title over a line of text (the nav's list of projects). The current one is
// marked, and choosing it only closes the panel (onCurrent); the ones already read get a "Read" label
function appendEntries(parent, entries, onCurrent) {
  const list = (Array.isArray(entries) ? entries : []).filter((entry) => entry && entry.title && safeUrl(entry.href));
  if (!list.length) return;
  const ul = document.createElement('ul');
  ul.className = 'panel__entries';
  for (const entry of list) {
    const li = document.createElement('li');
    const a = document.createElement('a');
    a.href = safeUrl(entry.href);
    const title = document.createElement('span');
    title.className = 'panel__entry-title';
    title.textContent = String(entry.title);
    if (entry.read && !entry.current) {
      const read = document.createElement('span');
      read.className = 'panel__entry-read';
      read.textContent = 'Read';
      title.append(' ', read);
    }
    a.append(title);
    if (entry.text) {
      const text = document.createElement('span');
      text.className = 'panel__entry-text';
      text.textContent = String(entry.text);
      a.append(text);
    }
    if (entry.current) {
      a.setAttribute('aria-current', 'page');
      a.addEventListener('click', (event) => {
        event.preventDefault();
        onCurrent();
      });
    }
    li.append(a);
    ul.append(li);
  }
  parent.append(ul);
}

// A Copy button, and a hidden status line so screen readers hear the result too
function copyButton(text) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'panel__copy';
  button.textContent = 'Copy';
  button.setAttribute('aria-label', `Copy ${text}`);
  const status = document.createElement('span');
  status.className = 'panel__status';
  status.setAttribute('role', 'status');
  let timer = 0;
  const show = (message) => {
    button.textContent = message;
    status.textContent = message;
    clearTimeout(timer);
    timer = setTimeout(() => {
      button.textContent = 'Copy';
      status.textContent = '';
    }, 1800);
  };
  button.addEventListener('click', () => {
    navigator.clipboard.writeText(text).then(
      () => show('Copied'),
      () => show('Couldn’t copy')
    );
  });
  return [button, status];
}

// A titled block after the rest, e.g. About's "How this site was built"
function appendNote(parent, note) {
  if (!note || typeof note !== 'object') return;
  const section = document.createElement('section');
  section.className = 'panel__note';
  if (note.title) {
    const heading = document.createElement('h3');
    heading.className = 'panel__note-title';
    heading.textContent = String(note.title);
    section.append(heading);
  }
  appendParagraphs(section, note.body);
  appendBullets(section, note.bullets);
  if (section.childElementCount) parent.append(section);
}

export function createPanel({ onClose = () => {} } = {}) {
  const el = document.createElement('aside');
  el.id = 'panel';
  el.className = 'panel';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'false');
  el.setAttribute('aria-labelledby', 'panel-title');
  el.setAttribute('aria-hidden', 'true');
  el.inert = true;

  const handle = document.createElement('div');
  handle.className = 'panel__handle';
  handle.setAttribute('aria-hidden', 'true');

  const head = document.createElement('div');
  head.className = 'panel__head';

  const eyebrow = document.createElement('p');
  eyebrow.className = 'panel__eyebrow';

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.id = 'panel-close';
  closeBtn.className = 'panel__close';
  closeBtn.setAttribute('aria-label', 'Close');
  closeBtn.append(icon(['M6 6l12 12', 'M18 6 6 18'], 18));
  head.append(eyebrow, closeBtn);

  const body = document.createElement('div');
  body.className = 'panel__body';

  const title = document.createElement('h2');
  title.id = 'panel-title';
  title.className = 'panel__title';

  const content = document.createElement('div');
  content.className = 'panel__content';

  body.append(title, content);
  el.append(handle, head, body);

  let open = false;
  let lastFocus = null;
  // Chapters mode: the chapter elements, and who hears which one is being read
  let chapterEls = [];
  let onChapter = null;
  let reading = -1; // the chapter at the reading line now
  let reported = -1; // the last chapter onChapter heard of (or was opened or scrolled to)
  let dwellTimer = 0;
  let quietUntil = 0;
  let scrollFrame = 0;

  closeBtn.addEventListener('click', () => close());
  body.addEventListener('scroll', () => {
    if (!chapterEls.length || scrollFrame) return;
    scrollFrame = requestAnimationFrame(() => {
      scrollFrame = 0;
      trackReading();
    });
  }, { passive: true });

  // data: { eyebrow, title, lead, image, body, bullets, contacts, entries, links, note, chapters, end },
  // where chapters = [{ title, body, bullets, links, image }, ...] opens scrolled to chapters[start] and
  // tells onChapter(index) which one is being read as the reader scrolls
  function render({
    eyebrow: e = '',
    title: t = '',
    lead = '',
    body: paragraphs = [],
    bullets = [],
    contacts = [],
    entries = [],
    links = [],
    note = null,
    image = null,
    chapters = null,
    start = 0,
    onChapter: chapterListener = null,
    end = null,
  } = {}) {
    eyebrow.textContent = e == null ? '' : String(e);
    title.textContent = t == null ? '' : String(t);
    content.replaceChildren();

    if (lead) {
      const p = document.createElement('p');
      p.className = 'panel__lead';
      p.textContent = String(lead);
      content.append(p);
    }
    if (image) appendImage(content, image, title.textContent);

    appendParagraphs(content, paragraphs);
    appendBullets(content, bullets);
    appendContacts(content, contacts);
    appendEntries(content, entries, close);
    appendLinks(content, links);
    appendNote(content, note);

    stopTracking();
    chapterEls = appendChapters(content, chapters);
    onChapter = typeof chapterListener === 'function' ? chapterListener : null;
    appendEnd(content, end);
    body.scrollTop = 0;
    if (chapterEls.length) {
      const index = Math.min(Math.max(0, Math.floor(Number(start) || 0)), chapterEls.length - 1);
      reading = index;
      reported = index;
      quietUntil = performance.now() + QUIET_MS;
      body.scrollTop = scrollTarget(index);
    }
  }

  // Scrolls to chapter `index` (smoothly, unless reduced motion), unless it's the one being read already.
  // Returns false outside chapters mode.
  function showChapter(index) {
    if (!open || !chapterEls[index]) return false;
    reported = index;
    if (index === reading) return true;
    clearTimeout(dwellTimer);
    quietUntil = performance.now() + QUIET_MS;
    const smooth = !(typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches);
    body.scrollTo({ top: scrollTarget(index), behavior: smooth ? 'smooth' : 'auto' });
    return true;
  }

  function scrollTarget(index) {
    return index === 0 ? 0 : Math.max(0, chapterEls[index].offsetTop - CHAPTER_GAP);
  }

  // The chapter being read: the last one whose top has passed the reading line, or the last one of all
  // once the panel is scrolled to the end
  function readingIndex() {
    if (body.scrollTop + body.clientHeight >= body.scrollHeight - 2) return chapterEls.length - 1;
    const line = body.scrollTop + body.clientHeight * READING_LINE;
    let index = 0;
    chapterEls.forEach((chapter, i) => {
      if (chapter.offsetTop <= line) index = i;
    });
    return index;
  }

  // A chapter that stays the one being read for DWELL_MS is passed to onChapter, unless the panel
  // started the scroll itself (QUIET_MS)
  function trackReading() {
    const index = readingIndex();
    if (index === reading) return;
    reading = index;
    clearTimeout(dwellTimer);
    if (performance.now() < quietUntil) return;
    dwellTimer = setTimeout(() => {
      if (!open || reading === reported) return;
      reported = reading;
      onChapter?.(reading);
    }, DWELL_MS);
  }

  function stopTracking() {
    clearTimeout(dwellTimer);
    cancelAnimationFrame(scrollFrame);
    scrollFrame = 0;
    chapterEls = [];
    onChapter = null;
    reading = -1;
    reported = -1;
  }

  function openPanel(data = {}) {
    render(data);
    if (open) return;
    open = true;
    lastFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    el.inert = false;
    el.setAttribute('aria-hidden', 'false');
    el.classList.add('is-open');
    requestAnimationFrame(() => closeBtn.focus({ preventScroll: true }));
  }

  function close() {
    if (!open) return;
    open = false;
    clearTimeout(dwellTimer);
    el.classList.remove('is-open');
    el.setAttribute('aria-hidden', 'true');
    // The page reacts first (a raised About or Contact piece drops), so the focus coming back can show its piece
    onClose();
    const restore = lastFocus;
    lastFocus = null;
    if (el.contains(document.activeElement)) {
      if (restore && document.contains(restore) && restore !== document.body) restore.focus({ preventScroll: true });
      else document.activeElement.blur();
    }
    el.inert = true;
  }

  return { el, open: openPanel, close, isOpen: () => open, showChapter };
}
