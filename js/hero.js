// The hero: one game's world fills the screen and a glass lens shows the next one. The headline is part of each world,
// set in that game's own typeface, so it changes as the lens passes over it. Tapping the lens steps through.
import { glass } from './glass.js?v=5';
import { plain } from './plain.js?v=5';
import { Swarm } from './swarm.js?v=5';

const FACES = [
  { font: '900 100px Londrina', fill: '#ffe2a0', shade: 'rgba(30,14,10,.75)' },
  { font: '700 100px OldStandard', fill: '#2a1408', shade: 'rgba(255,240,205,.75)' },
  { font: '900 100px Orbitron', fill: '#ffffff', shade: 'rgba(63,242,255,.95)' },
];

const picture = name => new Promise((done, fail) => {
  const i = new Image();
  i.onload = () => done(i); i.onerror = () => fail(new Error(`cannot load ${name}`));
  i.src = `/assets/${name}.webp`;
});

/** Part of a picture (x, y, width, height in 0..1) that covers the screen, kept around a focus point. */
function cover(w, h, iw, ih, fx, fy) {
  const scale = Math.max(w / iw, h / ih), sw = w / (iw * scale), sh = h / (ih * scale);
  return [(1 - sw) * fx, (1 - sh) * fy, sw, sh];
}

/** The headline on a tall screen: its first word, then the rest. */
export const splitTitle = title => { const [first, ...rest] = title.split(' '); return [first, rest.join(' ')]; };

/** Starts the hero. Resolves to its controls, or rejects when the browser cannot draw it. */
export async function startHero(canvas, { still, title, onWorld }) {
  const painter = await glass(canvas, picture) ?? await plain(canvas, picture);
  await Promise.all(FACES.map(f => document.fonts.load(f.font, title)));

  const night = new Swarm(document.createElement('canvas'), { crowd: 40 });
  const sheet = document.createElement('canvas');
  const box = { w: 0, h: 0, dpr: 1 };
  const lens = { x: 0, y: 0, r: 0, tx: 0, ty: 0, held: 0 };
  const tilt = { x: 0, y: 0 };
  let outer = 0, inner = 1, through = null;
  let sharpness = 1, slow = 0; // slow counts late frames: too many, and the hero draws fewer pixels

  const rest = () => Math.min(box.w * 0.3, box.h * 0.24, 330 * box.dpr);

  /** The headline of one world, drawn to the same box in every typeface so that the words line up. */
  function words(face) {
    const g = sheet.getContext('2d');
    sheet.width = box.w; sheet.height = box.h;
    const tall = box.h > box.w, lines = tall ? splitTitle(title) : [title];
    const wide = box.w * (tall ? 0.86 : 0.88), top = box.h * (tall ? 0.255 : 0.42);
    const most = tall ? box.h * 0.15 : Math.min(box.h * 0.44, top - 66 * box.dpr); // below the bar
    g.textBaseline = 'alphabetic'; g.fillStyle = face.fill; g.shadowColor = face.shade;
    let y = top;
    for (const line of lines) {
      g.font = face.font;
      const m = g.measureText(line);
      const k = Math.min(wide / m.width, most / (m.actualBoundingBoxAscent + 1) );
      const sx = wide / m.width;
      g.save();
      g.translate(box.w / 2, y);
      g.scale(Math.min(sx, k * 1.25), k);
      g.shadowBlur = 0.035 * box.w; g.textAlign = 'center';
      g.fillText(line, 0, 0); g.shadowBlur = 0.008 * box.w; g.fillText(line, 0, 0);
      g.restore();
      y += box.h * 0.175;
    }
    return sheet;
  }

  function resize() {
    const r = canvas.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, r.width > 1500 ? 1.25 : 1.5) * sharpness;
    const w = Math.round(r.width * dpr), h = Math.round(r.height * dpr);
    if (w === box.w && h === box.h) return;
    const first = !box.w, kx = w / (box.w || w), ky = h / (box.h || h), zoom = dpr / (box.dpr || dpr);
    Object.assign(box, { w, h, dpr });
    canvas.width = w; canvas.height = h;
    const flat = w > h;
    painter.size(w, h, [cover(w, h, 16, 9, 0.44, 0.35), flat ? cover(w, h, 16, 9, 0.5, 0.4) : cover(w, h, 9, 16, 0.5, 0.3), [0, 0, 1, 1]]);
    const k = Math.min(1, 960 / Math.max(w, h));
    night.resize(Math.round(w * k), Math.round(h * k), Math.max(w, h) * k / (flat ? 1150 : 1000));
    FACES.forEach((f, i) => painter.words(i, words(f)));
    if (first) { lens.x = lens.tx = w * (flat ? 0.7 : 0.62); lens.y = lens.ty = h * (flat ? 0.4 : 0.36); }
    lens.x *= kx; lens.tx *= kx; lens.y *= ky; lens.ty *= ky; lens.r *= zoom;
    if (through) through.from *= zoom;
    if (still()) lens.r = rest();
  }

  const reach = () => Math.hypot(Math.max(lens.x, box.w - lens.x), Math.max(lens.y, box.h - lens.y)) + 40;

  /** Steps into a world: the lens shows it, then grows until it is all there is. */
  function enter(world) {
    if (through || world === outer) return;
    inner = world;
    if (still()) { settle(); paint(0); return; }
    through = { from: Math.max(lens.r, 1), at: 0 };
  }
  function settle() {
    outer = inner; inner = (outer + 1) % 3; through = null;
    lens.r = still() ? rest() : 0;
    onWorld(outer, inner);
  }

  const point = e => { const r = canvas.getBoundingClientRect(); return [(e.clientX - r.left) * box.dpr, (e.clientY - r.top) * box.dpr]; };
  const over = (x, y) => Math.hypot(x - lens.x, y - lens.y) < lens.r;
  let down = null;
  const follow = (x, y) => { lens.tx = x; lens.ty = Math.min(y, box.h * 0.72); lens.held = 6; if (still()) { lens.x = lens.tx; lens.y = lens.ty; paint(0); } };
  canvas.addEventListener('pointerdown', e => { down = point(e); });
  canvas.addEventListener('pointermove', e => {
    const [x, y] = point(e);
    if (e.pointerType === 'mouse' || down) follow(x, y);
    canvas.style.cursor = over(x, y) ? 'zoom-in' : '';
  });
  canvas.addEventListener('pointerup', e => {
    const [x, y] = point(e);
    if (down && Math.hypot(x - down[0], y - down[1]) < 12 * box.dpr) { if (over(x, y)) enter(inner); else follow(x, y); }
    down = null;
  });
  canvas.addEventListener('pointercancel', () => { down = null; });

  /** Draws fewer pixels after a run of late frames. A steady 30 a second, as in battery saving, is not late. */
  function keepUp(dt) {
    slow = Math.max(0, slow + (dt > 0.04 ? 1 : -1));
    if (slow > 24 && sharpness > 0.4) { sharpness *= 0.7; slow = 0; resize(); }
  }

  /** The lens follows the pointer, or drifts by itself when nobody has moved it for a while. */
  function glide(dt) {
    lens.held -= dt;
    const flat = box.w > box.h;
    if (lens.held <= 0 && !through) {
      lens.tx = box.w * (0.5 + Math.cos(clock * 0.33) * (flat ? 0.3 : 0.2));
      lens.ty = box.h * ((flat ? 0.38 : 0.34) + Math.sin(clock * 0.51) * (flat ? 0.1 : 0.12));
    }
    const e = 1 - Math.exp(-dt * (lens.held > 0 ? 9 : 1.6)), lean = 1 - Math.exp(-dt * 3);
    lens.x += (lens.tx - lens.x) * e; lens.y += (lens.ty - lens.y) * e;
    tilt.x += (lens.x / box.w - 0.5 - tilt.x) * lean; tilt.y += (lens.y / box.h - 0.4 - tilt.y) * lean;
  }

  /** The lens grows over the whole screen while stepping through, and otherwise settles to its size. */
  function open(dt) {
    if (!through) { lens.r += (rest() - lens.r) * (1 - Math.exp(-dt * 3.4)); return; }
    through.at = Math.min(1, through.at + dt / 0.95);
    const k = through.at ** 3 * (through.at * (6 * through.at - 15) + 10);
    lens.r = through.from + (reach() - through.from) * k;
    if (through.at === 1) settle();
  }

  /** Seen through the lens, the ship flies in the glass. Around the lens, it keeps to the wider side. */
  function fly(dt) {
    const side = outer === 2 ? (lens.x > box.w / 2 ? -1.55 : 1.55) * lens.r : 0;
    const sway = Math.sin(clock * 1.3) * lens.r * 0.3;
    night.target = { x: (lens.x + side + sway) / box.w * night.w, y: (lens.y + lens.r * 0.38 + Math.cos(clock * 1.7) * lens.r * 0.2) / box.h * night.h };
    if (dt) night.step(dt);
    night.draw();
  }

  let clock = 0;
  /** Draws one frame. With no time passed, nothing moves. */
  function paint(dt) {
    clock += dt;
    if (dt) { keepUp(dt); glide(dt); open(dt); }
    if (outer === 2 || inner === 2) fly(dt);
    painter.draw({ clock, lens, tilt, outer, inner, night: night.canvas });
  }

  for (let i = 0; i < 90; i++) night.step(1 / 60);
  resize();
  new ResizeObserver(() => { resize(); paint(0); }).observe(canvas);
  paint(0);
  onWorld(outer, inner);
  return { paint, enter };
}
