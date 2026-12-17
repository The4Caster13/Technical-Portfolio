// "Open project" / "Open section" pill that sits just under the raised piece.
const SVG_NS = 'http://www.w3.org/2000/svg';
const GAP = 14; // px between the piece and the button
const MARGIN = 12; // px kept clear of the viewport edges
const TOP_MIN = 72; // px, keeps the button below the nav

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

export function createOpenButton({ onClick = () => {} } = {}) {
  const el = document.createElement('div');
  el.className = 'open-wrap';

  const btn = document.createElement('button');
  btn.type = 'button';
  btn.id = 'open-button';
  btn.className = 'open-btn';
  btn.tabIndex = -1;
  btn.setAttribute('aria-hidden', 'true');

  const label = document.createElement('span');
  label.className = 'open-btn__label';
  btn.append(label, arrowIcon());
  el.append(btn);

  let visible = false;
  let width = 0;
  let height = 0;

  btn.addEventListener('click', (event) => {
    event.preventDefault();
    event.stopPropagation();
    if (visible) onClick();
  });

  function measure() {
    width = btn.offsetWidth;
    height = btn.offsetHeight;
  }

  function show(text = 'Open') {
    label.textContent = String(text);
    measure();
    visible = true;
    btn.classList.add('is-visible');
    btn.tabIndex = 0;
    btn.removeAttribute('aria-hidden');
  }

  function hide() {
    visible = false;
    if (document.activeElement === btn) btn.blur();
    btn.classList.remove('is-visible');
    btn.tabIndex = -1;
    btn.setAttribute('aria-hidden', 'true');
  }

  // (x, y) = point in CSS px where the button's top-centre should sit (minus the gap)
  function setPosition(x, y) {
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    if (!width || !height) measure();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const left = clamp(x - width / 2, MARGIN, Math.max(MARGIN, vw - width - MARGIN));
    const top = clamp(y + GAP, TOP_MIN, Math.max(TOP_MIN, vh - height - MARGIN));
    el.style.transform = `translate3d(${Math.round(left)}px, ${Math.round(top)}px, 0)`;
  }

  return { el, show, hide, setPosition };
}
