// Top nav: wordmark (click = home) and, inside a project, a breadcrumb on the left; the main links
// (Home, About, Projects, Contact) in a pill in the middle; on the right, how many projects have been
// read (home only) and a Résumé link, once there is one.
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

export function createNav({
  name = '',
  resume = '',
  onHome = () => {},
  onAbout = () => {},
  onProjects = () => {},
  onContact = () => {},
  onProgress = () => {},
} = {}) {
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

  // The main links. Home is a link; the others open the side panel, so they're buttons
  const links = document.createElement('nav');
  links.className = 'nav__links';
  links.setAttribute('aria-label', 'Main');

  const home = document.createElement('a');
  home.className = 'nav__link';
  home.href = '#/';
  home.textContent = 'Home';
  home.addEventListener('click', (event) => {
    event.preventDefault();
    onHome();
  });

  const button = (label, onClick) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'nav__link';
    b.textContent = label;
    b.addEventListener('click', () => onClick());
    return b;
  };
  const projects = button('Projects', onProjects);
  links.append(home, button('About', onAbout), projects, button('Contact', onContact));

  const right = document.createElement('div');
  right.className = 'nav__right';

  // "3 / 15 read": opens the list of projects, or the closing card once all are read (onProgress)
  const counter = document.createElement('button');
  counter.type = 'button';
  counter.className = 'nav__progress';
  counter.hidden = true;
  counter.addEventListener('click', () => onProgress());
  counter.addEventListener('animationend', () => counter.classList.remove('is-ticking'));
  right.append(counter);
  el.append(left, links, right);

  // The résumé PDF in a new tab, only once config.contact.resume names one
  const pdf = String(resume || '').trim();
  if (pdf) {
    const link = document.createElement('a');
    link.className = 'nav__resume';
    link.href = pdf;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    const label = document.createElement('span');
    label.textContent = 'Résumé';
    link.append(label, icon(['M7 17 17 7', 'M8 7h9v9'], 13));
    right.append(link);
  }

  // The filled link: Projects inside a project (the current section; the breadcrumb names the page),
  // Home everywhere else
  const setCurrent = (link) => {
    for (const a of links.children) a.removeAttribute('aria-current');
    link.setAttribute('aria-current', link === home ? 'page' : 'true');
  };
  setCurrent(home);

  // title: the project's name inside a project (Projects becomes the current link), or null at home
  function setTrail(title) {
    const text = title == null ? '' : String(title).trim();
    current.textContent = text;
    trail.hidden = text === '';
    el.classList.toggle('nav--deep', text !== '');
    setCurrent(text === '' ? home : projects);
  }

  // The counter, shown when visible and there are projects; it ticks when the count goes up
  let shownRead = null;
  function setProgress({ read = 0, total = 0, visible = true } = {}) {
    counter.hidden = !visible || !(total > 0);
    if (counter.hidden) return;
    counter.textContent = `${read} / ${total} read`;
    counter.setAttribute('aria-label', `${read} of ${total} projects read`);
    counter.classList.toggle('is-complete', read >= total);
    if (shownRead !== null && read > shownRead) counter.classList.add('is-ticking');
    shownRead = read;
  }

  return { el, setTrail, setProgress };
}
