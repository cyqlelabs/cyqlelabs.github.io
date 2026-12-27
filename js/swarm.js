// A small live scene in Prismfall's own shapes and colours: the ship steers to a target and fires on its own.
// It draws to any 2D canvas, so the hero lens can use it as a picture and the Prismfall panel as a background.

const CYAN = 0x3ff2ff, PINK = 0xff4fd8, GREEN = 0x6bff9e, AMBER = 0xffb341, RED = 0xff5470;
const KINDS = [
  { color: CYAN, r: 17, speed: 92, hp: 1, weight: 10 },
  { color: PINK, r: 16, speed: 128, hp: 1, weight: 4 },
  { color: GREEN, r: 23, speed: 66, hp: 2, weight: 3 },
  { color: AMBER, r: 19, speed: 64, hp: 2, weight: 2 },
  { color: RED, r: 33, speed: 52, hp: 5, weight: 1 },
];
const BAG = KINDS.flatMap((k, i) => Array(k.weight).fill(i));
const css = (n, a = 1) => `rgba(${n >> 16 & 255},${n >> 8 & 255},${n & 255},${a})`;
const rand = (a, b) => a + Math.random() * (b - a);

function sprite(size, draw) {
  const c = document.createElement('canvas');
  c.width = c.height = size * 2;
  const g = c.getContext('2d');
  g.scale(2, 2);
  g.translate(size / 2, size / 2);
  g.lineJoin = g.lineCap = 'round';
  draw(g);
  return c;
}

function outline(g, points) {
  g.beginPath();
  points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.closePath();
}

const ngon = (n, r, turn = 0) => Array.from({ length: n }, (_, i) => {
  const a = turn + i / n * Math.PI * 2;
  return [Math.cos(a) * r, Math.sin(a) * r];
});

function neon(g, color, width, fill = 0.2) {
  g.fillStyle = css(color, fill);
  g.fill();
  g.shadowColor = css(color);
  g.shadowBlur = width * 10;
  g.strokeStyle = css(color);
  g.lineWidth = width;
  g.stroke();
  g.stroke();
  g.shadowBlur = 0;
  g.strokeStyle = 'rgba(255,255,255,.7)';
  g.lineWidth = width * 0.4;
  g.stroke();
}

function art() {
  const foes = KINDS.map(({ color, r }, i) => sprite(r * 4, g => {
    const w = Math.max(2.2, r * 0.13);
    if (i === 0) { outline(g, ngon(4, r)); neon(g, color, w); outline(g, ngon(4, r * 0.4)); neon(g, color, w * 0.7, 0.6); }
    if (i === 1) { outline(g, [[r, 0], [-r * 0.8, -r * 0.85], [-r * 0.35, 0], [-r * 0.8, r * 0.85]]); neon(g, color, w); }
    if (i === 2) { outline(g, ngon(6, r, Math.PI / 6)); neon(g, color, w); outline(g, [[0, -r * 0.7], [0, r * 0.7]]); neon(g, color, w * 0.7, 0); }
    if (i === 3) { g.beginPath(); g.arc(0, 0, r * 0.85, 0, 7); neon(g, color, w, 0.12); g.beginPath(); g.arc(0, 0, r * 0.3, 0, 7); neon(g, color, w, 0.9); }
    if (i === 4) { outline(g, ngon(8, r, Math.PI / 8)); neon(g, color, w * 1.3); outline(g, ngon(4, r * 0.55, Math.PI / 4)); neon(g, color, w, 0.4); }
  }));
  const ship = sprite(110, g => {
    const r = 26;
    outline(g, [[r, 0], [-r * 0.75, -r * 0.8], [-r * 0.45, 0], [-r * 0.75, r * 0.8]]); neon(g, CYAN, 2.8, 0.25);
    outline(g, [[r * 0.55, 0], [-r * 0.3, -r * 0.35], [-r * 0.15, 0], [-r * 0.3, r * 0.35]]); neon(g, PINK, 1.9, 0.8);
  });
  const bolt = sprite(50, g => { outline(g, [[11, 0], [-11, -2.4], [-11, 2.4]]); neon(g, CYAN, 1.8, 1); });
  const spark = KINDS.map(k => sprite(24, g => {
    const f = g.createRadialGradient(0, 0, 0, 0, 0, 12);
    f.addColorStop(0, '#fff'); f.addColorStop(0.3, css(k.color)); f.addColorStop(1, css(k.color, 0));
    g.fillStyle = f; g.fillRect(-12, -12, 24, 24);
  }));
  const hex = document.createElement('canvas');
  const s = 64, hw = Math.sqrt(3) * s;
  hex.width = Math.round(hw * 1); hex.height = s * 3;
  const g = hex.getContext('2d');
  g.strokeStyle = 'rgba(155,77,255,.34)'; g.lineWidth = 2;
  for (const [x, y] of [[0, 0], [hw, 0], [hw / 2, s * 1.5], [0, s * 3], [hw, s * 3]]) {
    outline(g, ngon(6, s, Math.PI / 6).map(([a, b]) => [a + x, b + y])); g.stroke();
  }
  return { foes, ship, bolt, spark, hex };
}

let shared;

export class Swarm {
  /** @param {HTMLCanvasElement} canvas @param {{crowd?: number}} [options] */
  constructor(canvas, { crowd = 46 } = {}) {
    shared ??= art();
    this.canvas = canvas;
    this.g = canvas.getContext('2d');
    this.crowd = crowd;
    this.kills = 0;
    this.time = 0;
    this.cool = 0;
    this.shake = 0;
    this.foes = []; this.bolts = []; this.bits = []; this.rings = [];
    this.ship = { x: 0, y: 0, a: -0.6, vx: 0, vy: 0 };
    this.target = null;
    /** Where the ship flies by itself, in 0..1 of the canvas: a centre and how far it strays. */
    this.home = { x: 0.5, y: 0.5, w: 0.54, h: 0.5 };
    this.stars = Array.from({ length: 90 }, () => [Math.random(), Math.random(), rand(0.5, 1.8), rand(0.15, 0.7)]);
    this.resize(canvas.width || 960, canvas.height || 540, 1);
    this.ship.x = this.w / 2; this.ship.y = this.h / 2;
    for (let i = 0; i < crowd * 0.7; i++) this.spawn(true);
  }

  /** Pixel size of the canvas, and how many of its pixels make one unit of the scene. */
  resize(width, height, scale) {
    this.canvas.width = width; this.canvas.height = height;
    this.scale = scale;
    this.w = width / scale; this.h = height / scale;
    const g = this.g.createRadialGradient(width * 0.5, height * 0.45, 0, width * 0.5, height * 0.45, Math.max(width, height) * 0.75);
    g.addColorStop(0, '#34126b'); g.addColorStop(0.55, '#1d0b3a'); g.addColorStop(1, '#0a0420');
    this.back = g;
  }

  spawn(inside) {
    const kind = BAG[Math.floor(Math.random() * BAG.length)];
    const { x, y, w, h } = this.home;
    const a = Math.random() * Math.PI * 2, far = Math.max(420, Math.hypot(this.w * w, this.h * h) * 0.75);
    const d = inside ? rand(180, far) : far;
    this.foes.push({ kind, hp: KINDS[kind].hp, x: this.w * x + Math.cos(a) * d, y: this.h * y + Math.sin(a) * d, age: 0, turn: rand(0, 6), spin: rand(-1.4, 1.4), hit: 0 });
  }

  burst(x, y, kind, n) {
    for (let i = 0; i < n && this.bits.length < 420; i++) {
      const a = Math.random() * 6.28, v = rand(40, 330);
      this.bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1, fade: rand(1.3, 2.8), kind, size: rand(5, 15) });
    }
    this.rings.push({ x, y, r: 6, life: 1, color: KINDS[kind].color });
  }

  step(dt) {
    this.time += dt;
    this.steer(dt);
    this.fire(dt);
    this.foes.forEach(f => this.chase(f, dt));
    this.foes = this.foes.filter(f => f.hp > 0);
    this.bolts = this.bolts.filter(b => b.life > 0);
    if (this.foes.length < this.crowd && Math.random() < dt * 22) this.spawn(false);
    this.fadeOut(dt);
  }

  steer(dt) {
    const { ship, home, time } = this;
    const goal = this.target ?? { x: this.w * (home.x + Math.cos(time * 0.9) * home.w / 2), y: this.h * (home.y + Math.sin(time * 1.35) * home.h / 2) };
    const ease = 1 - Math.exp(-dt * 5), mx = (goal.x - ship.x) * ease, my = (goal.y - ship.y) * ease;
    ship.vx = mx / dt; ship.vy = my / dt;
    ship.x += mx; ship.y += my;
    if (Math.hypot(ship.vx, ship.vy) <= 24) return;
    const want = Math.atan2(ship.vy, ship.vx);
    ship.a += Math.atan2(Math.sin(want - ship.a), Math.cos(want - ship.a)) * (1 - Math.exp(-dt * 9));
    if (Math.random() < 0.7) this.bits.push({ x: ship.x - Math.cos(ship.a) * 20, y: ship.y - Math.sin(ship.a) * 20, vx: -ship.vx * 0.15 + rand(-20, 20), vy: -ship.vy * 0.15 + rand(-20, 20), life: 1, fade: 2.6, kind: 0, size: rand(5, 11) });
  }

  /** The nearest foe in range and in view. */
  nearest() {
    const { ship } = this, inView = f => f.x > -10 && f.y > -10 && f.x < this.w + 10 && f.y < this.h + 10;
    let best = null, near = 560 ** 2;
    for (const f of this.foes) {
      const d = (f.x - ship.x) ** 2 + (f.y - ship.y) ** 2;
      if (d < near && inView(f)) { near = d; best = f; }
    }
    return best;
  }

  fire(dt) {
    const { ship, bolts } = this;
    this.cool -= dt;
    if (this.cool <= 0) {
      this.cool = 0.13;
      const foe = this.nearest(), a = foe && Math.atan2(foe.y - ship.y, foe.x - ship.x);
      if (foe) for (const off of [-0.09, 0.09]) bolts.push({ x: ship.x + Math.cos(a) * 22, y: ship.y + Math.sin(a) * 22, a: a + off, life: 1.1 });
    }
    for (const b of bolts) { b.x += Math.cos(b.a) * 760 * dt; b.y += Math.sin(b.a) * 760 * dt; b.life -= dt; }
  }

  /** Moves one foe at the ship, and takes the bolts that reach it. */
  chase(f, dt) {
    const { ship } = this, k = KINDS[f.kind], big = f.kind === 4;
    const a = Math.atan2(ship.y - f.y, ship.x - f.x), d = Math.hypot(ship.x - f.x, ship.y - f.y);
    f.x += Math.cos(a) * k.speed * dt; f.y += Math.sin(a) * k.speed * dt;
    f.turn = f.kind === 1 ? a : f.turn + f.spin * dt;
    f.hit = Math.max(0, f.hit - dt * 6);
    f.age += dt;
    if (d < k.r + 18) { f.hp = 0; this.shake = 1; }
    for (const b of this.bolts) {
      if (b.life > 0 && (b.x - f.x) ** 2 + (b.y - f.y) ** 2 < (k.r + 6) ** 2) { b.life = 0; f.hp--; f.hit = 1; }
    }
    if (f.hp > 0) return;
    this.kills++;
    this.burst(f.x, f.y, f.kind, big ? 34 : 14);
    if (big) this.shake = 1;
  }

  fadeOut(dt) {
    for (const b of this.bits) { b.x += b.vx * dt; b.y += b.vy * dt; b.vx *= 1 - 2.4 * dt; b.vy *= 1 - 2.4 * dt; b.life -= b.fade * dt; }
    this.bits = this.bits.filter(b => b.life > 0);
    for (const r of this.rings) { r.r += 190 * dt; r.life -= 2.6 * dt; }
    this.rings = this.rings.filter(r => r.life > 0);
    this.shake = Math.max(0, this.shake - dt * 4);
  }

  draw() {
    const { g, ship, scale } = this;
    const put = (img, x, y, turn, zoom = 1) => {
      const c = Math.cos(turn) * scale * zoom, s = Math.sin(turn) * scale * zoom;
      g.setTransform(c, s, -s, c, x * scale, y * scale);
      g.drawImage(img, -img.width / 4, -img.height / 4, img.width / 2, img.height / 2);
    };
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalCompositeOperation = 'source-over';
    g.globalAlpha = 1;
    g.fillStyle = this.back;
    g.fillRect(0, 0, this.canvas.width, this.canvas.height);
    const jx = this.shake * rand(-5, 5), jy = this.shake * rand(-5, 5);
    const dx = (this.w / 2 - ship.x) * 0.12, dy = (this.h / 2 - ship.y) * 0.12;

    const { hex } = shared;
    this.tile ??= g.createPattern(hex, 'repeat');
    g.setTransform(scale, 0, 0, scale, (dx + jx) * scale, (dy + jy) * scale);
    g.fillStyle = this.tile;
    g.fillRect(-200, -200, this.w + 400, this.h + 400);
    g.fillStyle = '#fff';
    for (const [x, y, r, a] of this.stars) {
      g.globalAlpha = a;
      g.fillRect(((x * this.w + dx * r) % this.w + this.w) % this.w, ((y * this.h + dy * r) % this.h + this.h) % this.h, r, r);
    }

    g.globalCompositeOperation = 'lighter';
    for (const r of this.rings) {
      g.globalAlpha = r.life * 0.6;
      g.strokeStyle = css(r.color); g.lineWidth = 2.5 * r.life + 0.4;
      g.setTransform(scale, 0, 0, scale, jx * scale, jy * scale);
      g.beginPath(); g.arc(r.x, r.y, r.r, 0, 7); g.stroke();
    }
    for (const b of this.bits) { g.globalAlpha = b.life; put(shared.spark[b.kind], b.x + jx, b.y + jy, 0, b.size / 12); }
    g.globalAlpha = 1;
    for (const f of this.foes) { g.globalAlpha = Math.min(1, f.age * 2); put(shared.foes[f.kind], f.x + jx, f.y + jy, f.turn, 1 + f.hit * 0.18); }
    g.globalAlpha = 1;
    for (const b of this.bolts) put(shared.bolt, b.x + jx, b.y + jy, b.a);
    put(shared.ship, ship.x + jx, ship.y + jy, ship.a);
    g.setTransform(1, 0, 0, 1, 0, 0);
  }
}
