import { splitTitle, startHero } from './hero.js';
import { Swarm } from './swarm.js';
import { t } from './words.js';

const $ = (q, from = document) => from.querySelector(q);
const $$ = (q, from = document) => [...from.querySelectorAll(q)];
const root = document.documentElement;
root.classList.add('js');

// ---- Motion: off when the system asks for less, or when the visitor pauses it -------------------
const less = matchMedia('(prefers-reduced-motion: reduce)');
let paused = less.matches;
const still = () => paused;
const seen = new Set();
const motionButton = $('.motion');

const sight = new IntersectionObserver(entries => {
  for (const { target, isIntersecting } of entries) {
    if (isIntersecting) seen.add(target); else seen.delete(target);
    if (target.tagName === 'VIDEO') roll(target);
  }
}, { rootMargin: '80px' });

/** Plays a clip only while it is on screen, wanted and motion is on; its file loads at that moment. */
function roll(video) {
  if (seen.has(video) && !paused && !video.dataset.idle) {
    if (!video.src && video.dataset.src) video.src = video.dataset.src;
    if (video.src) video.play().catch(() => {});
  } else video.pause();
}

function setMotion(off) {
  paused = off;
  root.dataset.motion = off ? 'off' : 'on';
  $('span', motionButton).textContent = off ? t('Play motion') : t('Pause motion');
  $$('video').forEach(roll);
}
motionButton.addEventListener('click', () => setMotion(!paused));
less.addEventListener('change', () => setMotion(less.matches));

// ---- The hero lens ------------------------------------------------------------------------------
const lensCanvas = $('#lens'), worldButtons = $$('[data-world]');
let hero = null;
const title = $('h1');
title.style.setProperty('--line', title.textContent.length);
title.style.setProperty('--word', Math.max(...splitTitle(title.textContent).map(l => l.length)));
startHero(lensCanvas, {
  still, title: title.textContent,
  onWorld: outer => worldButtons.forEach(b => b.setAttribute('aria-pressed', String(Number(b.dataset.world) === outer))),
}).then(h => {
  hero = h;
  $('#hero').classList.add('live');
  worldButtons.forEach(b => b.addEventListener('click', () => hero?.enter(Number(b.dataset.world))));
  sight.observe(lensCanvas);
}).catch(error => {
  console.warn('The hero shows its still picture:', error.message);
});
lensCanvas.addEventListener('webglcontextlost', () => { hero = null; $('#hero').classList.remove('live'); });

// ---- Prismfall's live background ----------------------------------------------------------------
const swarmCanvas = $('#swarm'), arcade = $('#prismfall'), score = $('.score b');
const swarm = new Swarm(swarmCanvas, { crowd: 60 });
const fitSwarm = () => {
  const { width, height } = arcade.getBoundingClientRect(), k = Math.min(1, 1500 / Math.max(width, height));
  swarm.resize(Math.round(width * k), Math.round(height * k), k * (width < 700 ? 0.62 : 0.9));
  const a = arcade.getBoundingClientRect(), s = $('.score').getBoundingClientRect();
  swarm.home = { x: (s.left - a.left + s.width / 2) / width, y: (s.top - a.top + s.height * 0.45) / height, w: s.width * 0.7 / width, h: s.height * 0.6 / height };
  swarm.draw();
};
new ResizeObserver(fitSwarm).observe(arcade);
sight.observe(swarmCanvas);
let steering = 0;
arcade.addEventListener('pointermove', e => {
  const r = swarmCanvas.getBoundingClientRect();
  swarm.target = { x: (e.clientX - r.left) / r.width * swarm.w, y: (e.clientY - r.top) / r.height * swarm.h };
  steering = 3;
});

let last = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
  last = now;
  if (!paused && !document.hidden) {
    if (hero && seen.has(lensCanvas)) hero.paint(dt);
    if (seen.has(swarmCanvas)) {
      steering -= dt;
      if (steering <= 0) swarm.target = null;
      swarm.step(dt); swarm.draw();
      score.textContent = swarm.kills;
    }
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// ---- Clips --------------------------------------------------------------------------------------
const clips = $$('video');
clips.forEach(v => sight.observe(v));

// Veritas: a pile of prints. The front one goes to the back.
const pile = $('[data-prints]');
function order() {
  $$('figure', pile).forEach((f, i) => {
    f.style.setProperty('--at', i);
    f.toggleAttribute('inert', i > 0);
    const v = $('video', f);
    if (i) v.dataset.idle = ''; else delete v.dataset.idle;
    roll(v);
  });
}
$('.next-print').addEventListener('click', () => {
  const front = $('figure', pile);
  front.classList.add('away');
  setTimeout(() => {
    pile.insertBefore(front, $('.next-print'));
    order();
    requestAnimationFrame(() => front.classList.remove('away'));
  }, paused ? 0 : 320);
});
order();

// The Lantern Isles: the same place with its lamps lit or out.
const isles = $('#lantern'), lamp = $('.lamp'), bands = ['day', 'night'];
function show(place) {
  for (const band of bands) {
    const v = $(`.stage video.${band}`);
    v.poster = `/assets/clips/${place}-${band}.webp`;
    v.dataset.src = `/assets/clips/${place}-${band}.mp4`;
    v.removeAttribute('src');
    v.load();
    roll(v);
  }
  $$('[data-place]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.place === place)));
}
function light(on) {
  isles.dataset.band = on ? 'night' : 'day';
  lamp.setAttribute('aria-pressed', String(on));
  $('span', lamp).textContent = on ? t('Put out the lamps') : t('Light the lamps');
  for (const band of bands) {
    const v = $(`.stage video.${band}`), shown = (band === 'night') === on;
    if (shown) delete v.dataset.idle; else v.dataset.idle = '';
    v.setAttribute('aria-hidden', String(!shown));
    roll(v);
  }
}
$$('[data-place]').forEach(b => b.addEventListener('click', () => show(b.dataset.place)));
lamp.addEventListener('click', () => light(isles.dataset.band === 'day'));
light(true);
show('lighthouse');

// ---- Solve a stop -------------------------------------------------------------------------------
const tabs = $$('.tabs [role=tab]');
function pickTab(tab) {
  for (const t of tabs) {
    const on = t === tab;
    t.setAttribute('aria-selected', String(on));
    t.tabIndex = on ? 0 : -1;
    $(`#${t.getAttribute('aria-controls')}`).hidden = !on;
  }
}
tabs.forEach((t, i) => {
  t.addEventListener('click', () => pickTab(t));
  t.addEventListener('keydown', e => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    const other = tabs[(i + 1) % tabs.length];
    pickTab(other); other.focus();
  });
});
for (const box of $$('.case')) {
  const verdict = $('.verdict', box), reveal = $('.reveal', box);
  $$('[data-pick]', box).forEach(b => b.addEventListener('click', () => {
    if (b.dataset.pick !== box.dataset.answer) {
      b.disabled = true;
      b.classList.add('wrong');
      verdict.textContent = b.dataset.why;
      return;
    }
    $$('[data-pick]', box).forEach(x => { x.disabled = true; });
    b.classList.add('right');
    box.classList.add('solved');
    reveal.hidden = false;
    const link = document.createElement('a');
    link.href = box.id === 'case-veritas' ? '#veritas' : '#lantern';
    link.textContent = box.id === 'case-veritas' ? t('See Veritas Dispatch') : t('See The Lantern Isles');
    verdict.replaceChildren(t('Correct. A full case has three stops, and witnesses who lie.'), ' ', link);
  }));
}

// ---- Screenshots --------------------------------------------------------------------------------
const viewer = $('#viewer');
let album = [], page = 0;
function turn(to) {
  page = (to + album.length) % album.length;
  const thumb = $('img', album[page]), full = $('img', viewer);
  full.src = album[page].href;
  full.alt = thumb.alt;
  $('p', viewer).textContent = thumb.alt;
}
for (const strip of $$('.shots')) {
  const list = $('ul', strip), links = $$('a', list);
  const by = d => list.scrollBy({ left: d * list.clientWidth * 0.8, behavior: paused ? 'auto' : 'smooth' });
  $('.prev', strip).addEventListener('click', () => by(-1));
  $('.next', strip).addEventListener('click', () => by(1));
  const ends = () => {
    $('.prev', strip).disabled = list.scrollLeft < 8;
    $('.next', strip).disabled = list.scrollLeft + list.clientWidth > list.scrollWidth - 8;
  };
  list.addEventListener('scroll', ends, { passive: true });
  new ResizeObserver(ends).observe(list);
  links.forEach((a, i) => a.addEventListener('click', e => {
    if (e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    album = links; turn(i); viewer.showModal();
  }));
}
$('.prev', viewer).addEventListener('click', () => turn(page - 1));
$('.next', viewer).addEventListener('click', () => turn(page + 1));
$('.close', viewer).addEventListener('click', () => viewer.close());
viewer.addEventListener('click', e => { if (e.target === viewer) viewer.close(); });
viewer.addEventListener('close', () => { $('a', album[page].parentElement).focus(); });
viewer.addEventListener('keydown', e => {
  if (e.key === 'ArrowLeft') turn(page - 1);
  if (e.key === 'ArrowRight') turn(page + 1);
});

// ---- The red thread that ties the series together: it grows with the scroll ----------------------
const series = $('.series'), thread = $('.thread'), line = $('.thread path');
let length = 0;
function string() {
  const base = series.getBoundingClientRect();
  const pins = $$('.pin', series).map(p => { const r = p.getBoundingClientRect(); return [r.left - base.left + r.width / 2, r.top - base.top + r.height / 2]; });
  thread.setAttribute('viewBox', `0 0 ${base.width} ${base.height}`);
  const edge = Math.max(7, pins[0][0] * 0.35), bow = (pins[0][0] - edge) * 0.52;
  let d = `M ${pins[0]}`;
  for (let i = 1; i < pins.length; i++) {
    const [x0, y0] = pins[i - 1], [x1, y1] = pins[i];
    d += ` C ${edge} ${y0 + 2.4 * bow}, ${edge} ${y0 + 4 * bow}, ${edge} ${y0 + 8 * bow} L ${edge} ${y1 - 6 * bow} C ${edge} ${y1 - 3 * bow}, ${x1 - bow} ${y1 - bow}, ${x1} ${y1}`;
  }
  line.setAttribute('d', d);
  length = line.getTotalLength();
  line.style.strokeDasharray = length;
  pull();
}
function pull() {
  const { top, height } = series.getBoundingClientRect();
  const done = Math.min(1, Math.max(0, (innerHeight * 0.62 - top) / height));
  line.style.strokeDashoffset = paused ? 0 : length * (1 - Math.min(1, done * 1.25));
}
new ResizeObserver(string).observe(series);
addEventListener('scroll', pull, { passive: true });

// ---- Becoming a tester --------------------------------------------------------------------------
const form = $('#join'), status = $('#join-status'), mail = 'cyqlelabs@gmail.com';
$$('[data-join]').forEach(a => a.addEventListener('click', () => {
  $$('[data-game]', form).forEach(box => { box.checked = box.dataset.game === a.dataset.join; });
}));
function request() {
  const games = $$('[data-game]:checked', form).map(b => b.value);
  if (!games.length) {
    status.textContent = t('Choose at least one game.');
    $('[data-game]', form).focus();
    return null;
  }
  if (!form.reportValidity()) return null;
  const list = lang => new Intl.ListFormat(lang).format(games);
  return {
    subject: `Tester request: ${list('en')}`, // in English for every language, so that the inbox can sort them
    body: `${t('Please add me as a tester of {games}.', { games: list(root.lang) })}\n\n${t('My Google Play account: {account}', { account: form.account.value.trim() })}\n`,
  };
}
form.addEventListener('submit', e => {
  e.preventDefault();
  const r = request();
  if (!r) return;
  location.href = `mailto:${mail}?subject=${encodeURIComponent(r.subject)}&body=${encodeURIComponent(r.body)}`;
  status.textContent = t('Now press Send in your mail app. If nothing opened, copy the request and mail it to {mail}.', { mail });
});
$('#copy').addEventListener('click', async () => {
  const r = request();
  if (!r) return;
  try {
    await navigator.clipboard.writeText(`To: ${mail}\nSubject: ${r.subject}\n\n${r.body}`);
    status.textContent = t('Copied. Paste it into an email to {mail}.', { mail });
  } catch {
    status.textContent = t('Your browser blocked the copy. Write to {mail} with your Google Play account and the name of the game.', { mail });
  }
});

setMotion(paused);
