// Tiny tween engine. Durations are in milliseconds; update() takes seconds.

export const lerp = (a, b, t) => a + (b - a) * t;

export const ease = {
  linear: (t) => t,
  inCubic: (t) => t * t * t,
  outCubic: (t) => 1 - Math.pow(1 - t, 3),
  inOutCubic: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  outBack: (t) => {
    const c1 = 1.70158;
    const c3 = c1 + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
  },
};

export class Tweener {
  constructor() {
    this._tweens = new Set();
  }

  // Returns a handle with cancel(). A cancelled tween never calls onComplete.
  add({ duration = 300, ease: easing = ease.linear, onUpdate, onComplete } = {}) {
    const tween = {
      elapsed: 0,
      duration: Math.max(0, Number(duration) || 0),
      easing: typeof easing === 'function' ? easing : ease.linear,
      onUpdate,
      onComplete,
      done: false,
    };
    this._tweens.add(tween);
    return {
      cancel: () => {
        tween.done = true;
        this._tweens.delete(tween);
      },
    };
  }

  update(dt) {
    if (!this._tweens.size) return;
    const ms = Math.max(0, Number(dt) || 0) * 1000;
    // Iterate over a snapshot: tweens added by callbacks start on the next update.
    for (const tween of Array.from(this._tweens)) {
      if (tween.done) continue;
      tween.elapsed += ms;
      const raw = tween.duration === 0 ? 1 : Math.min(1, tween.elapsed / tween.duration);
      if (tween.onUpdate) tween.onUpdate(tween.easing(raw), raw);
      if (raw >= 1 && !tween.done) {
        tween.done = true;
        this._tweens.delete(tween);
        if (tween.onComplete) tween.onComplete();
      }
    }
  }

  clear() {
    for (const tween of this._tweens) tween.done = true;
    this._tweens.clear();
  }

  get size() {
    return this._tweens.size;
  }
}
