// The card beside a raised home piece: the project's area and year, name, one-liner and tags, and the
// button that opens it. It follows the piece while the camera moves.
const SVG_NS = 'http://www.w3.org/2000/svg';
const GAP = 14; // px between the piece and the card
const MARGIN = 12; // px kept clear of the viewport edges

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

function arrowIcon() {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('width', '16');
  svg.setAttribute('height', '16');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '1.9');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  for (const d of ['M5 12h14', 'M13 6l6 6-6 6']) {
    const path = document.createElementNS(SVG_NS, 'path');
    path.setAttribute('d', d);
    svg.append(path);
  }
  return svg;
}

export function createInfoCard({ onOpen = () => {} } = {}) {
  const el = document.createElement('div');
  el.className = 'info-wrap';

  const card = document.createElement('section');
  card.className = 'info-card';
  card.setAttribute('aria-labelledby', 'info-card-title');
  card.setAttribute('aria-hidden', 'true');

  const meta = document.createElement('p');
  meta.className = 'info-card__meta';
  const dot = document.createElement('span');
  dot.className = 'info-card__dot';
  dot.setAttribute('aria-hidden', 'true');
  const metaText = document.createElement('span');
  meta.append(dot, metaText);

  const title = document.createElement('h2');
  title.id = 'info-card-title';
  title.className = 'info-card__title';

  const text = document.createElement('p');
  text.className = 'info-card__text';

  const tags = document.createElement('ul');
  tags.className = 'info-card__tags';
  tags.setAttribute('aria-label', 'Tags');

  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'info-card__open';
  button.tabIndex = -1;
  const label = document.createElement('span');
  button.append(label, arrowIcon());

  card.append(meta, title, text, tags, button);
  el.append(card);

  let visible = false;
  let width = 0;
  let height = 0;
  let side = 'below';
  let topMin = MARGIN;

  button.addEventListener('click', (event) => {
    event.preventDefault();
    event.stopPropagation();
    if (visible) onOpen();
  });

  // content: { color, meta, title, text, tags, action }. settled: the piece's box once it has risen
  // (viewport px), which picks the card's side: under the piece where there's room, else beside it.
  // top: the highest the card may go (below the nav).
  function show(content = {}, { settled = null, top = MARGIN } = {}) {
    dot.style.backgroundColor = content.color || '';
    dot.hidden = !content.color;
    metaText.textContent = content.meta || '';
    meta.hidden = !content.meta && !content.color;
    title.textContent = content.title || '';
    text.textContent = content.text || '';
    text.hidden = !content.text;
    tags.replaceChildren(
      ...(Array.isArray(content.tags) ? content.tags : []).map((tag) => {
        const li = document.createElement('li');
        li.textContent = String(tag);
        return li;
      })
    );
    tags.hidden = !tags.childElementCount;
    label.textContent = content.action || 'Open';
    button.setAttribute('aria-label', `${label.textContent}: ${title.textContent}`);

    width = card.offsetWidth;
    height = card.offsetHeight;
    topMin = top;
    side = settled ? chooseSide(settled) : 'below';
    visible = true;
    card.classList.add('is-visible');
    card.removeAttribute('aria-hidden');
    button.tabIndex = 0;
  }

  function hide() {
    if (!visible) return;
    visible = false;
    if (card.contains(document.activeElement)) document.activeElement.blur();
    card.classList.remove('is-visible');
    card.setAttribute('aria-hidden', 'true');
    button.tabIndex = -1;
  }

  function chooseSide(box) {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    if (box.bottom + GAP + height <= vh - MARGIN) return 'below';
    if (box.right + GAP + width <= vw - MARGIN) return 'right';
    if (box.left - GAP - width >= MARGIN) return 'left';
    return 'below';
  }

  // box: the piece's box on screen now (viewport px)
  function follow(box) {
    if (!visible || !box) return;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    let left;
    let top;
    if (side === 'below') {
      left = (box.left + box.right) / 2 - width / 2;
      top = box.bottom + GAP;
    } else {
      left = side === 'right' ? box.right + GAP : box.left - GAP - width;
      top = (box.top + box.bottom) / 2 - height / 2;
    }
    left = clamp(left, MARGIN, Math.max(MARGIN, vw - width - MARGIN));
    top = clamp(top, topMin, Math.max(topMin, vh - height - MARGIN));
    el.style.transform = `translate3d(${Math.round(left)}px, ${Math.round(top)}px, 0)`;
  }

  return { el, show, hide, follow, isVisible: () => visible };
}
