// photography.html: one photo series at a time, as a looping carousel. The series comes from the
// address (#smiskis, #night, ...), so each chapter of the Photography project links straight to its own.
// Keys: Left and Right arrows. Touch: swipe. Only the photo shown and its neighbours are loaded.
import { photoSeries } from '../content/galleries.js';

const FOLDER = 'images/projects/photography/';
const $ = (id) => document.getElementById(id);
const slidesEl = $('slides');

let series = null;
let slides = [];
let index = 0;

// Tabs: one link per series
for (const s of photoSeries) {
  const a = document.createElement('a');
  a.href = `#${s.id}`;
  a.textContent = s.title;
  a.dataset.series = s.id;
  $('tabs').append(a);
}

function pickSeries() {
  const id = decodeURIComponent(location.hash.slice(1));
  return photoSeries.find((s) => s.id === id) || photoSeries[0];
}

function render() {
  series = pickSeries();
  for (const a of $('tabs').children) {
    if (a.dataset.series === series.id) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  }
  document.title = `${series.title} — Photography — Matthew Chen`;
  $('series-meta').textContent = `${series.location} • ${series.year}`;
  $('series-title').textContent = series.title;
  $('series-text').textContent = series.description;
  $('series-year').textContent = series.year;
  $('series-place').textContent = series.location;
  $('carousel').setAttribute('aria-label', `${series.title} photos`);

  slides = series.photos.map((photo, i) => {
    const slide = document.createElement('figure');
    slide.className = 'carousel__slide';
    slide.setAttribute('role', 'group');
    slide.setAttribute('aria-roledescription', 'slide');
    slide.setAttribute('aria-label', `${i + 1} of ${series.photos.length}`);
    return slide;
  });
  slidesEl.replaceChildren(...slides);
  show(0);
}

// Sets the photo's src the first time it's needed; a photo that fails to load says so
function load(i) {
  const slide = slides[i];
  if (!slide || slide.firstChild) return;
  const photo = series.photos[i];
  const img = document.createElement('img');
  img.alt = photo.caption || `${series.title}, photo ${i + 1}`;
  img.width = photo.w;
  img.height = photo.h;
  img.decoding = 'async';
  img.addEventListener('error', () => {
    const note = document.createElement('p');
    note.className = 'g-note';
    note.textContent = 'This photo couldn’t load. Try refreshing the page.';
    img.replaceWith(note);
  });
  img.src = FOLDER + photo.file;
  slide.append(img);
}

function show(i) {
  const n = slides.length;
  index = ((i % n) + n) % n;
  slides.forEach((slide, k) => {
    const on = k === index;
    slide.classList.toggle('is-active', on);
    slide.setAttribute('aria-hidden', String(!on));
  });
  load(index);
  load((index + 1) % n);
  load((index - 1 + n) % n);

  const photo = series.photos[index];
  document.body.style.setProperty('--tint', darken(photo.color));
  $('caption').textContent = photo.caption;
  $('count').textContent = `${index + 1} / ${n}`;
}

// The photo's average colour, dimmed so light text stays readable on it
function darken(hex) {
  const v = parseInt(String(hex).slice(1), 16);
  if (Number.isNaN(v)) return '';
  const k = 0.42;
  return `rgb(${Math.round(((v >> 16) & 255) * k)} ${Math.round(((v >> 8) & 255) * k)} ${Math.round((v & 255) * k)})`;
}

$('prev').addEventListener('click', () => show(index - 1));
$('next').addEventListener('click', () => show(index + 1));

document.addEventListener('keydown', (event) => {
  if (event.altKey || event.ctrlKey || event.metaKey) return;
  if (event.key === 'ArrowLeft') show(index - 1);
  else if (event.key === 'ArrowRight') show(index + 1);
});

let startX = null;
$('carousel').addEventListener('pointerdown', (event) => {
  if (event.pointerType !== 'mouse') startX = event.clientX;
});
$('carousel').addEventListener('pointerup', (event) => {
  if (startX === null) return;
  const dx = event.clientX - startX;
  startX = null;
  if (Math.abs(dx) > 40) show(index + (dx < 0 ? 1 : -1));
});
$('carousel').addEventListener('pointercancel', () => {
  startX = null;
});

window.addEventListener('hashchange', render);
render();
