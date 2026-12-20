// The card shown once every project has been read: a thank-you, a quiet line of contact links, and
// Start over, which forgets what this browser remembers so the cut comes back.
const SVG_NS = 'http://www.w3.org/2000/svg';

function closeIcon() {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('width', '18');
  svg.setAttribute('height', '18');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '1.8');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  for (const d of ['M6 6l12 12', 'M18 6 6 18']) {
    const path = document.createElementNS(SVG_NS, 'path');
    path.setAttribute('d', d);
    svg.append(path);
  }
  return svg;
}

export function createClosingCard({ onRestart = () => {}, onClose = () => {} } = {}) {
  const el = document.createElement('div');
  el.className = 'closing';
  el.setAttribute('aria-hidden', 'true');
  el.inert = true;

  const card = document.createElement('section');
  card.className = 'closing__card';
  card.setAttribute('role', 'dialog');
  card.setAttribute('aria-modal', 'false');
  card.setAttribute('aria-labelledby', 'closing-title');
  card.tabIndex = -1;

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'closing__close';
  closeBtn.setAttribute('aria-label', 'Close');
  closeBtn.append(closeIcon());

  const eyebrow = document.createElement('p');
  eyebrow.className = 'closing__eyebrow';

  const title = document.createElement('h2');
  title.id = 'closing-title';
  title.className = 'closing__title';
  title.textContent = 'That’s the whole picture.';

  const text = document.createElement('p');
  text.className = 'closing__text';
  text.textContent = 'Thanks for looking.';

  const contacts = document.createElement('p');
  contacts.className = 'closing__contacts';

  const restart = document.createElement('button');
  restart.type = 'button';
  restart.className = 'closing__restart';
  restart.textContent = 'Start over';

  card.append(closeBtn, eyebrow, title, text, contacts, restart);
  el.append(card);

  let open = false;
  let lastFocus = null;

  closeBtn.addEventListener('click', () => close());
  restart.addEventListener('click', () => onRestart());

  // links: [{ label, href, external } | { label, onClick }], shown in one line with dots between
  function openCard({ eyebrow: e = '', links = [] } = {}) {
    eyebrow.textContent = String(e);
    contacts.replaceChildren();
    for (const link of Array.isArray(links) ? links : []) {
      if (!link || !link.label) continue;
      if (link.href && /^\s*(?:javascript|data):/i.test(String(link.href))) continue;
      if (contacts.childElementCount) {
        const dot = document.createElement('span');
        dot.className = 'closing__dot';
        dot.setAttribute('aria-hidden', 'true');
        dot.textContent = '·';
        contacts.append(dot);
      }
      let node;
      if (link.href) {
        node = document.createElement('a');
        node.href = String(link.href);
        if (link.external) {
          node.target = '_blank';
          node.rel = 'noopener noreferrer';
        }
      } else {
        node = document.createElement('button');
        node.type = 'button';
        node.addEventListener('click', () => link.onClick?.());
      }
      node.className = 'closing__link';
      node.textContent = String(link.label);
      contacts.append(node);
    }
    contacts.hidden = !contacts.childElementCount;
    if (open) return;
    open = true;
    lastFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    el.inert = false;
    el.removeAttribute('aria-hidden');
    el.classList.add('is-open');
    requestAnimationFrame(() => {
      if (open) card.focus({ preventScroll: true });
    });
  }

  function close() {
    if (!open) return;
    open = false;
    el.classList.remove('is-open');
    el.setAttribute('aria-hidden', 'true');
    onClose();
    const restore = lastFocus;
    lastFocus = null;
    if (el.contains(document.activeElement)) {
      if (restore && document.contains(restore) && restore !== document.body) restore.focus({ preventScroll: true });
      else document.activeElement.blur();
    }
    el.inert = true;
  }

  return { el, open: openCard, close, isOpen: () => open };
}
