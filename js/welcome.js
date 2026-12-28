import { seen, sight, still } from './motion.js?v=2';
import { Swarm } from './swarm.js?v=2';
import { startCall, startTakeover } from './toys.js?v=2';
import { startWheel } from './wheel.js?v=2';
import { startWrite } from './write.js?v=2';

document.documentElement.classList.add('js');

// The games page opens in the language that this link asked for.
document.querySelectorAll('a[href^="/games/"]').forEach(a => { a.search = location.search; });

document.querySelectorAll('video').forEach(v => sight.observe(v));
const night = document.querySelector('#arcade'), swarm = new Swarm(night, { crowd: 26 });
swarm.resize(480, 480, 0.8);
swarm.draw();
sight.observe(night);
let last = 0;
requestAnimationFrame(function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
  last = now;
  if (seen.has(night) && !still() && !document.hidden) { swarm.step(dt); swarm.draw(); }
  requestAnimationFrame(frame);
});

startWheel(still);
startTakeover();
startCall(still);
startWrite(still);
