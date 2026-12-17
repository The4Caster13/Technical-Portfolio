// Section panel: right-side sheet on desktop, bottom sheet on phones.
const SVG_NS = 'http://www.w3.org/2000/svg';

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

  closeBtn.addEventListener('click', () => close());

  function render({ eyebrow: e = '', title: t = '', body: paragraphs = [], bullets = [], links = [], image = null } = {}) {
    eyebrow.textContent = e == null ? '' : String(e);
    title.textContent = t == null ? '' : String(t);
    content.replaceChildren();

    if (image) {
      const img = document.createElement('img');
      img.className = 'panel__image';
      img.alt = title.textContent;
      img.decoding = 'async';
      img.addEventListener('error', () => img.remove(), { once: true });
      img.src = String(image);
      content.append(img);
    }

    for (const text of asList(paragraphs)) {
      const p = document.createElement('p');
      p.textContent = text;
      content.append(p);
    }

    const items = asList(bullets);
    if (items.length) {
      const ul = document.createElement('ul');
      ul.className = 'panel__bullets';
      for (const text of items) {
        const li = document.createElement('li');
        li.textContent = text;
        ul.append(li);
      }
      content.append(ul);
    }

    const goodLinks = (Array.isArray(links) ? links : []).filter((link) => link && safeUrl(link.url));
    if (goodLinks.length) {
      const ul = document.createElement('ul');
      ul.className = 'panel__links';
      for (const link of goodLinks) {
        const li = document.createElement('li');
        const a = document.createElement('a');
        a.href = safeUrl(link.url);
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        const label = document.createElement('span');
        label.textContent = link.label ? String(link.label) : a.href;
        a.append(label, icon(['M7 17 17 7', 'M8 7h9v9'], 14));
        li.append(a);
        ul.append(li);
      }
      content.append(ul);
    }

    body.scrollTop = 0;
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
    el.classList.remove('is-open');
    el.setAttribute('aria-hidden', 'true');
    const restore = lastFocus;
    lastFocus = null;
    if (el.contains(document.activeElement)) {
      if (restore && document.contains(restore) && restore !== document.body) restore.focus({ preventScroll: true });
      else document.activeElement.blur();
    }
    el.inert = true;
    onClose();
  }

  return { el, open: openPanel, close, isOpen: () => open };
}
