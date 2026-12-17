// Top nav: wordmark (click = home), breadcrumb inside a project, Home button on the right.
const SVG_NS = 'http://www.w3.org/2000/svg';

function icon(paths, size = 16) {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('width', String(size));
  svg.setAttribute('height', String(size));
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '1.7');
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

export function createNav({ name = '', onHome = () => {} } = {}) {
  const el = document.createElement('header');
  el.className = 'nav';

  const left = document.createElement('div');
  left.className = 'nav__left';

  const wordmark = document.createElement('a');
  wordmark.className = 'nav__wordmark';
  wordmark.href = '#/';
  wordmark.textContent = name;
  wordmark.setAttribute('aria-label', `${name}, home`);
  wordmark.addEventListener('click', (event) => {
    event.preventDefault();
    onHome();
  });

  const trail = document.createElement('nav');
  trail.className = 'nav__trail';
  trail.setAttribute('aria-label', 'Breadcrumb');
  trail.hidden = true;

  const trailHome = document.createElement('a');
  trailHome.href = '#/';
  trailHome.textContent = 'Home';
  trailHome.addEventListener('click', (event) => {
    event.preventDefault();
    onHome();
  });

  const sep = document.createElement('span');
  sep.className = 'nav__sep';
  sep.textContent = '/';
  sep.setAttribute('aria-hidden', 'true');

  const current = document.createElement('span');
  current.className = 'nav__current';
  current.setAttribute('aria-current', 'page');

  trail.append(trailHome, sep, current);
  left.append(wordmark, trail);

  const home = document.createElement('button');
  home.type = 'button';
  home.id = 'nav-home';
  home.className = 'nav__home';
  const homeLabel = document.createElement('span');
  homeLabel.textContent = 'Home';
  home.append(icon(['M3.5 10.5 12 3.5l8.5 7', 'M5.5 9v11h4.5v-6h4v6h4.5V9']), homeLabel);
  home.addEventListener('click', () => onHome());

  el.append(left, home);

  function setTrail(title) {
    const text = title == null ? '' : String(title).trim();
    current.textContent = text;
    trail.hidden = text === '';
    el.classList.toggle('nav--deep', text !== '');
  }

  return { el, setTrail };
}
