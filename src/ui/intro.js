// Intro text centred over the photo. Hidden while a piece is raised.
export function createIntro() {
  const el = document.createElement('section');
  el.id = 'intro';
  el.className = 'intro';

  const eyebrow = document.createElement('p');
  eyebrow.className = 'intro__eyebrow';

  const title = document.createElement('h1');
  title.className = 'intro__title';

  const subtitle = document.createElement('p');
  subtitle.className = 'intro__subtitle';

  const hint = document.createElement('p');
  hint.className = 'intro__hint';

  el.append(eyebrow, title, subtitle, hint);

  function fill(node, value) {
    const text = value == null ? '' : String(value);
    node.textContent = text;
    node.hidden = text.trim() === '';
  }

  function set({ eyebrow: e, title: t, subtitle: s, hint: h } = {}) {
    fill(eyebrow, e);
    fill(title, t);
    fill(subtitle, s);
    fill(hint, h);
  }

  function show() {
    el.classList.remove('intro--hidden');
    el.removeAttribute('aria-hidden');
  }

  function hide() {
    el.classList.add('intro--hidden');
    el.setAttribute('aria-hidden', 'true');
  }

  return { el, set, show, hide };
}
