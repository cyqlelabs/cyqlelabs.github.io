// The welcome wheel: day on one side, night on the other. It turns by hand, with the scroll, or when a side is chosen.
const FULL = 90, LEAN = 4; // degrees of a side that fills the screen, and of one that the pointer is over
const PICKED = 32; // letting go beyond this many degrees chooses the side

const $ = (q, from = document) => from.querySelector(q);
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

/** Starts the wheel. Positive degrees give more day. */
export function startWheel(still) {
  const wheel = $('#wheel'), dial = $('.dial', wheel), root = document.documentElement;
  const games = $('[data-turn=night]', wheel);
  const tall = matchMedia('(orientation: portrait) and (max-width: 1100px), (max-width: 760px) and (min-height: 501px)');
  let turn = root.classList.contains('opening') ? FULL : 0, lean = 0, hand = null, chosen = null;
  let running = false, last = 0;

  /** On a wide screen the night turns away as the visitor scrolls down into the factory. */
  const scrolled = () => tall.matches ? 0 : FULL * clamp(scrollY / (wheel.offsetHeight * 0.55), 0, 1);
  const goal = () => hand ?? (chosen === 'day' ? FULL : chosen === 'night' ? -FULL : scrolled() || lean);

  function paint() {
    wheel.style.setProperty('--turn', `${turn.toFixed(2)}deg`);
    wheel.style.setProperty('--open', (1 - Math.abs(turn) / FULL).toFixed(3));
  }

  function frame(now) {
    const dt = last ? Math.min(0.15, (now - last) / 1000) : 0.016, to = goal();
    last = now;
    turn = still() ? to : turn + (to - turn) * (1 - Math.exp(-dt * (hand === null ? pace : 22)));
    if (Math.abs(to - turn) < 0.05) { turn = to; pace = 6; }
    paint();
    running = turn !== to;
    if (chosen === 'night' && turn < 2 - FULL) { running = false; location.href = games.href; }
    if (running) requestAnimationFrame(frame);
  }
  let pace = 2.6; // the first turn, from daylight to the split, is slow
  function wake() {
    if (running) return;
    running = true; last = 0;
    requestAnimationFrame(frame);
  }

  function choose(side) {
    chosen = side; pace = 6;
    wake();
    if (side === 'day') setTimeout(() => {
      if (location.hash === '#software') $('#software').scrollIntoView(); else location.hash = 'software';
    }, still() ? 0 : 420);
  }

  /** The angle of a point as seen from the dial, in the wheel's own degrees. */
  function angle(e) {
    const box = wheel.getBoundingClientRect();
    const x = e.clientX - box.left - box.width * (tall.matches ? 1 : 0.5), y = e.clientY - box.top - box.height * (tall.matches ? 0.5 : 1);
    const up = Math.atan2(x, -y) * 180 / Math.PI, a = tall.matches ? -90 - up : up;
    return a < -180 ? a + 360 : a;
  }

  dial.addEventListener('pointerdown', e => { dial.setPointerCapture(e.pointerId); hand = turn; wheel.classList.add('held'); });
  dial.addEventListener('pointermove', e => { if (hand !== null) { hand = clamp(angle(e), -FULL, FULL); wake(); } });
  const drop = pick => {
    if (hand === null) return;
    const at = hand;
    hand = null; wheel.classList.remove('held');
    if (pick && Math.abs(at) > PICKED) choose(at > 0 ? 'day' : 'night'); else wake();
  };
  dial.addEventListener('pointerup', () => drop(true));
  dial.addEventListener('pointercancel', () => drop(false));

  const to = side => { lean = side === 'day' ? LEAN : side === 'night' ? -LEAN : 0; wake(); };
  const sideOf = target => target.closest?.('[data-side]')?.dataset.side;
  wheel.addEventListener('pointerover', e => { if (e.pointerType === 'mouse') to(sideOf(e.target)); });
  wheel.addEventListener('pointerleave', () => to(null));
  wheel.addEventListener('focusin', e => to(sideOf(e.target)));
  wheel.addEventListener('focusout', () => to(null));

  wheel.addEventListener('click', e => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || !sideOf(e.target) || String(getSelection())) return;
    e.preventDefault();
    choose(sideOf(e.target));
  });

  addEventListener('scroll', () => { if (scrollY > wheel.offsetHeight * 0.5) chosen = null; wake(); }, { passive: true });
  addEventListener('resize', wake);
  addEventListener('pageshow', e => { if (e.persisted) { chosen = null; turn = 0; wake(); } });
  tall.addEventListener('change', wake);

  paint();
  root.classList.remove('opening');
  wake();
}
