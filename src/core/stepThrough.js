// Steps through the pieces on its own while nobody is using the page. After start() it waits firstMs,
// then shows each piece in turn for stepMs, then shows -1 (the home text) for restMs before the next
// round. poke() pauses it: any input calls it, and the steps carry on from the next piece once idleMs
// pass with none. While canRun() is false it waits, checking again every idleMs.
// Times are milliseconds, given as numbers or as functions that return one.
//   count():   pieces to step through, 0 .. count() - 1
//   show(i):   show piece i, or the home text with -1
export function createStepThrough({ count, canRun, show, firstMs = 4000, idleMs = 4000, stepMs = 3500, restMs = 4000 }) {
  let timer = 0;
  let running = false; // between start() and stop()
  let next = 0; // the piece to show next; count() or more for the home text

  const ms = (value) => Math.max(0, Number(typeof value === 'function' ? value() : value) || 0);

  function wait(delay) {
    clearTimeout(timer);
    timer = setTimeout(tick, delay);
  }

  function tick() {
    timer = 0;
    if (!running) return;
    if (!canRun()) {
      wait(ms(idleMs));
      return;
    }
    const total = Math.max(0, Math.floor(Number(count())) || 0);
    if (next >= total) {
      next = 0;
      show(-1);
      wait(ms(restMs));
      return;
    }
    show(next);
    next += 1;
    wait(ms(stepMs));
  }

  function start(delay = firstMs) {
    running = true;
    next = 0;
    wait(ms(delay));
  }

  function stop() {
    running = false;
    clearTimeout(timer);
    timer = 0;
  }

  function poke() {
    if (running) wait(ms(idleMs));
  }

  return { start, stop, poke };
}
