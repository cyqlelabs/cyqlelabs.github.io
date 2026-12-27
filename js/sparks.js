// What flies out of the lamplighter's lantern when a request arrives: embers, postage stamps and neon shapes, one kind per game.

const FLAME = { x: 0.25, y: 0.73 }; // where the flame is in the lamplighter's picture
const NEON = ['#3ff2ff', '#ff4fd8', '#6bff9e', '#ffb341'], PAPER = ['#f3e4c3', '#e8bf7a', '#d23b25', '#9fb8a6'];
const rand = (a, b) => a + Math.random() * (b - a);
const any = list => list[Math.floor(Math.random() * list.length)];

const KINDS = {
  lantern: {
    make: () => ({ size: rand(3, 9), lift: rand(-150, -40), drag: 1.5, life: rand(2, 4.4), sway: rand(20, 60) }),
    draw(g, s) {
      g.globalCompositeOperation = 'lighter';
      const glow = g.createRadialGradient(0, 0, 0, 0, 0, s.size * 2.6);
      glow.addColorStop(0, '#fff3c4'); glow.addColorStop(0.25, '#ffb84d'); glow.addColorStop(1, 'rgba(255,110,20,0)');
      g.fillStyle = glow; g.fillRect(-s.size * 3, -s.size * 3, s.size * 6, s.size * 6);
    },
  },
  veritas: {
    make: () => ({ size: rand(11, 19), lift: rand(190, 330), drag: 1.7, life: rand(2.6, 4.2), sway: rand(30, 90), color: any(PAPER) }),
    draw(g, s) {
      const w = s.size, h = s.size * 1.25;
      g.scale(Math.cos(s.age * s.spin * 1.3), 1); // it flutters
      g.fillStyle = '#fff8e6'; g.fillRect(-w / 2, -h / 2, w, h);
      g.fillStyle = s.color; g.fillRect(-w / 2 + 2, -h / 2 + 2, w - 4, h - 4);
      g.strokeStyle = 'rgba(35,21,9,.6)'; g.lineWidth = 1.2;
      g.beginPath(); g.arc(w * 0.18, -h * 0.16, w * 0.34, 0, 7); g.stroke();
    },
  },
  prismfall: {
    make: () => ({ size: rand(7, 15), lift: rand(-20, 60), drag: 2.1, life: rand(1.4, 3), sway: 0, color: any(NEON), sides: any([3, 4, 6]) }),
    draw(g, s) {
      g.globalCompositeOperation = 'lighter';
      g.beginPath();
      for (let i = 0; i < s.sides; i++) { const a = i / s.sides * Math.PI * 2; g.lineTo(Math.cos(a) * s.size, Math.sin(a) * s.size); }
      g.closePath();
      g.strokeStyle = s.color;
      g.globalAlpha *= 0.35; g.lineWidth = 7; g.stroke();
      g.globalAlpha /= 0.35; g.lineWidth = 2; g.stroke();
    },
  },
};

function move(s, dt) {
  s.age += dt;
  const slow = Math.exp(-s.drag * dt);
  s.vx *= slow; s.vy = s.vy * slow + s.lift * (1 - slow) * 1.4;
  s.x += (s.vx + Math.sin(s.age * 3 + s.spin) * s.sway) * dt; s.y += s.vy * dt;
}

/** Puts the glow of a section on the lantern in the lamplighter's picture, and returns that place. */
export function light(section, picture) {
  const area = section.getBoundingClientRect(), from = picture.getBoundingClientRect();
  const x = from.left - area.left + from.width * FLAME.x, y = from.top - area.top + from.height * FLAME.y;
  section.style.setProperty('--flame-x', `${x}px`); section.style.setProperty('--flame-y', `${y}px`);
  return { x, y };
}

/** Throws sparks over a section of the page, and cleans up after itself. */
export function burst(section, { x, y }, games) {
  const canvas = document.createElement('canvas'), g = canvas.getContext('2d');
  const area = section.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 1.5);
  canvas.className = 'sparks'; canvas.width = area.width * dpr; canvas.height = area.height * dpr;
  section.append(canvas);

  let sparks = Array.from({ length: 150 }, (_, i) => {
    const kind = games[i % games.length], a = rand(-Math.PI, 0) + rand(-0.35, 0.35), speed = rand(160, 1250);
    return { ...KINDS[kind].make(), kind, x, y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, spin: rand(-5, 5), age: -rand(0, 0.28) };
  });
  let last = performance.now();
  requestAnimationFrame(function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, canvas.width, canvas.height);
    for (const s of sparks) {
      if (s.age < 0) { s.age += dt; continue; }
      move(s, dt);
      g.save();
      g.setTransform(dpr, 0, 0, dpr, s.x * dpr, s.y * dpr); g.rotate(s.age * s.spin);
      g.globalAlpha = Math.max(0, Math.min(1, (s.life - s.age) * 1.6));
      KINDS[s.kind].draw(g, s);
      g.restore();
    }
    sparks = sparks.filter(s => s.age < s.life);
    if (sparks.length) requestAnimationFrame(frame); else canvas.remove();
  });
}
