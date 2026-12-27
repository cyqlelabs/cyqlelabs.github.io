// The hero drawn on a plain 2D canvas, for browsers without WebGL: the same worlds and lens, without depth and bending.

const ZOOM = 1.22, SLACK = 0.03; // how much the lens enlarges, and how much of a picture is kept aside for its drift

/** The desk picture is tall. On a wide screen it lies on its side. */
function onItsSide(picture) {
  const c = document.createElement('canvas'), g = c.getContext('2d');
  c.width = picture.naturalHeight; c.height = picture.naturalWidth;
  g.translate(0, c.height); g.rotate(-Math.PI / 2); g.drawImage(picture, 0, 0);
  return c;
}

function gradient(paint, stops) {
  stops.forEach(([at, color]) => paint.addColorStop(at, color));
  return paint;
}

export async function plain(canvas, image) {
  const g = canvas.getContext('2d', { alpha: false });
  const [isles, desk] = await Promise.all(['lantern/world', 'veritas/world'].map(image));
  const lying = onItsSide(desk);
  const scenes = [0, 1].map(() => document.createElement('canvas'));
  const sheets = [0, 1, 2].map(() => document.createElement('canvas'));
  const embers = Array.from({ length: 26 }, () => ({ x: Math.random(), y: Math.random(), pace: 0.02 + Math.random() * 0.04, sway: Math.random() * 6 }));
  let w = 0, h = 0, foot, head;

  function glow(clock) {
    g.globalCompositeOperation = 'lighter';
    for (const e of embers) {
      const y = 1 - (e.y + clock * e.pace) % 1;
      g.fillStyle = `rgba(255,170,80,${(0.35 + 0.35 * Math.sin(clock * 2 + e.sway * 7)) * Math.min(1, y * 3)})`;
      g.beginPath(); g.arc((e.x + Math.sin(clock * 0.8 + e.sway) * 0.012) * w, y * h * 0.9, h * 0.0024, 0, 7); g.fill();
    }
    g.globalCompositeOperation = 'source-over';
  }

  function world(which, { clock, lens, tilt, night }) {
    if (which === 2) g.drawImage(night, 0, 0, w, h);
    else g.drawImage(scenes[which], (tilt.x - 0.5) * SLACK * w, (tilt.y - 0.5) * SLACK * h);
    if (which === 0) glow(clock);
    if (which === 1) {
      g.fillStyle = gradient(g.createRadialGradient(lens.x, lens.y, 0, lens.x, lens.y, Math.max(w, h) * 0.8), [[0, 'rgba(20,10,4,0)'], [0.35, 'rgba(20,10,4,.12)'], [1, 'rgba(20,10,4,.6)']]);
      g.fillRect(0, 0, w, h);
    }
    g.drawImage(sheets[which], 0, 0);
  }

  function pane(state) {
    const { x, y, r } = state.lens;
    g.save();
    g.beginPath(); g.arc(x, y, r, 0, 7); g.clip();
    g.translate(x, y); g.scale(ZOOM, ZOOM); g.translate(-x, -y);
    world(state.inner, state);
    g.restore();
    g.fillStyle = gradient(g.createRadialGradient(x, y, r * 0.78, x, y, r), [[0, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,.42)']]);
    g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
    g.strokeStyle = 'rgba(255,250,235,.2)'; g.lineWidth = r * 0.07; g.lineCap = 'round';
    g.beginPath(); g.arc(x, y, r * 0.86, Math.PI * 1.08, Math.PI * 1.42); g.stroke();
  }

  function rim({ x, y, r }) {
    const wide = Math.max(7, Math.min(w, h) * 0.013);
    g.fillStyle = gradient(g.createRadialGradient(x, y, r, x, y, r * 1.35), [[0, 'rgba(0,0,0,.5)'], [1, 'rgba(0,0,0,0)']]);
    g.beginPath(); g.arc(x, y, r * 1.35, 0, 7); g.arc(x, y, r, 0, 7, true); g.fill();
    g.strokeStyle = gradient(g.createConicGradient(-Math.PI, x, y), [[0, '#a8762f'], [0.17, '#ffdc86'], [0.34, '#8a5a22'], [0.55, '#6b3f17'], [0.76, '#dba850'], [0.9, '#7a4b1c'], [1, '#a8762f']]);
    g.lineWidth = wide;
    g.beginPath(); g.arc(x, y, r + wide / 2 - 1, 0, 7); g.stroke();
  }

  return {
    size(width, height, fits) {
      w = width; h = height;
      [isles, w > h ? lying : desk].forEach((picture, i) => {
        const [x, y, sw, sh] = fits[i], pw = picture.width, ph = picture.height, c = scenes[i];
        c.width = Math.ceil(w * (1 + SLACK)); c.height = Math.ceil(h * (1 + SLACK));
        c.getContext('2d').drawImage(picture, x * pw, y * ph, sw * pw, sh * ph, 0, 0, c.width, c.height);
      });
      foot = gradient(g.createLinearGradient(0, h / 2, 0, h), [[0, 'rgba(8,35,41,0)'], [0.5, 'rgba(8,35,41,.47)'], [1, 'rgba(8,35,41,.93)']]);
      head = gradient(g.createLinearGradient(0, 0, 0, h * 0.16), [[0, 'rgba(0,0,0,.38)'], [1, 'rgba(0,0,0,0)']]);
    },
    words(which, sheet) {
      const c = sheets[which];
      c.width = sheet.width; c.height = sheet.height;
      c.getContext('2d').drawImage(sheet, 0, 0);
    },
    draw(state) {
      world(state.outer, state);
      g.fillStyle = foot; g.fillRect(0, h / 2, w, h / 2);
      g.fillStyle = head; g.fillRect(0, 0, w, h * 0.16);
      if (state.lens.r > 1) { pane(state); rim(state.lens); }
    },
  };
}
