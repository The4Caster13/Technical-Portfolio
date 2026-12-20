// Labels over the About and Contact pieces at home, so they read as pages rather than projects. They
// only label: clicks and the pointer pass through to the piece under them, and screen readers skip
// them (the nav and the keyboard list name both pages).
const SVG_NS = 'http://www.w3.org/2000/svg';
const ICONS = {
  person: ['M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8z', 'M4.5 20c.8-3.6 3.8-5.5 7.5-5.5s6.7 1.9 7.5 5.5'],
  mail: ['M3.5 6.5h17v11h-17z', 'm4 7 8 6.2L20 7'],
};

function icon(name) {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('width', '14');
  svg.setAttribute('height', '14');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '1.8');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('focusable', 'false');
  for (const d of ICONS[name] || []) {
    const path = document.createElementNS(SVG_NS, 'path');
    path.setAttribute('d', d);
    svg.append(path);
  }
  return svg;
}

// entries: [{ label, icon: 'person' | 'mail' }, ...]
export function createPageChips(entries) {
  const el = document.createElement('div');
  el.className = 'page-chips';
  el.setAttribute('aria-hidden', 'true');

  const chips = entries.map((entry) => {
    const chip = document.createElement('span');
    chip.className = 'page-chip';
    const text = document.createElement('span');
    text.textContent = entry.label;
    chip.append(icon(entry.icon), text);
    el.append(chip);
    return { chip, at: '', w: 0, h: 0 };
  });

  // points[i]: where chip i's centre goes (viewport px), or null to leave it out; top: the highest a chip
  // may sit (below the nav). Runs every frame, so it measures each chip once and writes only changes.
  function place(points, top = 0) {
    chips.forEach((entry, i) => {
      const point = points[i];
      if (entry.chip.hidden !== !point) entry.chip.hidden = !point;
      if (!point) return;
      if (!entry.w) {
        entry.w = entry.chip.offsetWidth;
        entry.h = entry.chip.offsetHeight;
      }
      const { w, h } = entry;
      const x = Math.round(Math.min(Math.max(point.x - w / 2, 8), window.innerWidth - w - 8));
      const y = Math.round(Math.max(point.y - h / 2, top));
      const at = `translate3d(${x}px, ${y}px, 0)`;
      if (at !== entry.at) {
        entry.at = at;
        entry.chip.style.transform = at;
      }
    });
  }

  function setVisible(on) {
    el.classList.toggle('is-visible', !!on);
  }

  return { el, place, setVisible };
}
