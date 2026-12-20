// Minimal event emitter.
export class Emitter {
  constructor() {
    this._listeners = new Map();
  }

  on(evt, fn) {
    if (typeof fn !== 'function') return () => {};
    if (!this._listeners.has(evt)) this._listeners.set(evt, new Set());
    this._listeners.get(evt).add(fn);
    return () => this.off(evt, fn);
  }

  off(evt, fn) {
    const set = this._listeners.get(evt);
    if (!set) return;
    set.delete(fn);
    if (!set.size) this._listeners.delete(evt);
  }

  emit(evt, ...args) {
    const set = this._listeners.get(evt);
    if (!set) return;
    for (const fn of Array.from(set)) {
      try {
        fn(...args);
      } catch (err) {
        console.error('[emitter] listener failed: %s', String(evt), err);
      }
    }
  }
}
