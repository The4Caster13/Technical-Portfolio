// Full-screen colour layer used to hide the swap between puzzle levels.
export function createFader(color) {
  const el = document.createElement('div');
  el.className = 'fader';
  el.setAttribute('aria-hidden', 'true');
  if (color) el.style.background = color;
  el.style.opacity = '1';
  el.style.pointerEvents = 'auto';

  const label = document.createElement('span');
  label.className = 'fader__label';
  label.textContent = 'Cutting the puzzle';
  el.append(label);

  let current = 1;

  function to(opacity, ms = 400) {
    const target = Math.min(1, Math.max(0, Number(opacity) || 0));
    const reduce = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    const duration = Math.max(0, Math.round(reduce ? ms * 0.3 : ms));
    // Block clicks while the layer is (becoming) visible, let them through while it fades away.
    el.style.pointerEvents = target > 0.01 ? 'auto' : 'none';

    return new Promise((resolve) => {
      if (duration === 0 || Math.abs(current - target) < 0.001) {
        el.style.transition = 'none';
        el.style.opacity = String(target);
        current = target;
        resolve();
        return;
      }
      el.style.transition = `opacity ${duration}ms cubic-bezier(0.4, 0, 0.2, 1)`;
      void el.offsetWidth; // make sure the transition starts from the current value
      el.style.opacity = String(target);
      current = target;

      let finished = false;
      const finish = () => {
        if (finished) return;
        finished = true;
        el.removeEventListener('transitionend', onEnd);
        clearTimeout(timer);
        resolve();
      };
      const onEnd = (event) => {
        if (event.target === el && event.propertyName === 'opacity') finish();
      };
      el.addEventListener('transitionend', onEnd);
      const timer = setTimeout(finish, duration + 80);
    });
  }

  return { el, to };
}
