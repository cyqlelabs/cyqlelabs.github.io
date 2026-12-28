// Motion: off when the system asks for less, or when the visitor pauses it. Clips play only while they are on screen.
import { t } from './words.js';

const root = document.documentElement, button = document.querySelector('.motion');
const less = matchMedia('(prefers-reduced-motion: reduce)');
let paused = less.matches;
export const still = () => paused;
export const seen = new Set();

export const sight = new IntersectionObserver(entries => {
  for (const { target, isIntersecting } of entries) {
    if (isIntersecting) seen.add(target); else seen.delete(target);
    if (target.tagName === 'VIDEO') roll(target);
  }
}, { rootMargin: '80px' });

/** Plays a clip only while it is on screen, wanted and motion is on; its file loads at that moment. */
export function roll(video) {
  if (seen.has(video) && !paused && !video.dataset.idle) {
    if (!video.src && video.dataset.src) video.src = video.dataset.src;
    if (video.src) video.play().catch(() => {});
  } else video.pause();
}

export function setMotion(off) {
  paused = off;
  root.dataset.motion = off ? 'off' : 'on';
  button.querySelector('span').textContent = off ? t('Play motion') : t('Pause motion');
  document.querySelectorAll('video').forEach(roll);
}
button.addEventListener('click', () => setMotion(!paused));
less.addEventListener('change', () => setMotion(less.matches));
