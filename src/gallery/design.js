// design.html: every design project with all its drawings, plans, renders and videos.
// Each project is a section with its id (#bayside-mansion, ...), so the Design project's chapters link
// straight to it.
import { designProjects } from '../content/galleries.js';

const FOLDER = 'images/projects/design/';
const tabs = document.getElementById('tabs');
const list = document.getElementById('projects');

const el = (tag, className, text) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
};

const failed = (media) => el('p', 'g-note', `${media.label} couldn’t load. Try refreshing the page.`);

function figure(media) {
  const fig = el('figure', 'd-media');
  let node;
  if (media.type === 'video') {
    node = el('video');
    node.controls = true;
    node.preload = 'metadata';
    node.playsInline = true;
    node.setAttribute('aria-label', media.label);
    node.src = FOLDER + media.file;
  } else {
    node = el('img');
    node.alt = media.label;
    node.width = media.w;
    node.height = media.h;
    node.loading = 'lazy';
    node.decoding = 'async';
    node.src = FOLDER + media.file;
  }
  node.addEventListener('error', () => node.replaceWith(failed(media)));
  fig.append(node, el('figcaption', '', media.label));
  return fig;
}

for (const project of designProjects) {
  const link = el('a', '', project.title);
  link.href = `#${project.id}`;
  tabs.append(link);

  const section = el('section', 'd-project');
  section.id = project.id;
  section.setAttribute('aria-labelledby', `${project.id}-title`);
  const title = el('h2', 'd-project__title', project.title);
  title.id = `${project.id}-title`;
  const grid = el('div', 'd-grid');
  grid.append(...project.media.map(figure));
  section.append(
    el('p', 'g-eyebrow', `${project.location} • ${project.year}`),
    title,
    el('p', 'd-project__text', project.description),
    grid,
  );
  list.append(section);
}

// The sections didn't exist when the page first looked for #id: jump there now
if (location.hash) document.getElementById(decodeURIComponent(location.hash.slice(1)))?.scrollIntoView({ behavior: 'instant' });
